import { addedOrderTax, undiscountedOrderTax } from "../billing/receipt-tax";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    orderBy,
    query,
    runTransaction,
    serverTimestamp,
    startAfter,
    where,
    type DocumentSnapshot,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import type {
    CafeOrder,
} from "./order.types";

import {
    calculateLineTotal,
    calculateOrderGrandTotal,
    calculateOrderSubtotal,
} from "./order.utils";

import type {
    OrderItem,
} from "./order.types";

export async function createOrder({
  businessId,
  userId,
}: {
  businessId: string;
  userId: string;
}): Promise<string> {
  const orderRef = doc(collection(db, "businesses", businessId, "orders"));
  const counterRef = doc(db, "businesses", businessId, "counters", "orders");

  await runTransaction(db, async (transaction) => {
    const counter = await transaction.get(counterRef);
    const orderNumber = Number(counter.data()?.value ?? 0) + 1;

    transaction.set(counterRef, {
      value: orderNumber,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    transaction.set(orderRef, {
      id: orderRef.id,
      businessId,
      orderNumber,
      // Firestore uses this order type for orders without a table.
      type: "takeaway",
      tableId: null,
      tableName: null,
      status: "open",
      items: [],
      subtotal: 0,
      discountTotal: 0,
      taxTotal: 0,
      grandTotal: 0,
      coupon: null,
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      paidAt: null,
    });
  });

  return orderRef.id;
}

export async function getOrder(
  businessId: string,
  orderId: string
): Promise<CafeOrder | null> {
  const orderRef =
    doc(
      db,
      "businesses",
      businessId,
      "orders",
      orderId
    );

  const snapshot =
    await getDoc(
      orderRef
    );

  if (
    !snapshot.exists()
  ) {
    return null;
  }

  return {
    id:
      snapshot.id,

    ...snapshot.data(),
  } as CafeOrder;
}

export async function getBusinessOrders(
  businessId: string
): Promise<CafeOrder[]> {
  const snapshot = await getDocs(
    collection(db, "businesses", businessId, "orders")
  );

  return snapshot.docs
    .map((orderDocument) => ({
      id: orderDocument.id,
      ...orderDocument.data(),
    }) as CafeOrder)
    .sort((first, second) => {
      const firstTime = first.createdAt?.toMillis?.() ?? 0;
      const secondTime = second.createdAt?.toMillis?.() ?? 0;
      return secondTime - firstTime;
    });
}

export type OrderListKind = "active" | "history";

export interface OrderPage {
  orders: CafeOrder[];
  cursor: DocumentSnapshot | null;
  hasMore: boolean;
  isUsingFallback: boolean;
}

export async function getOrdersPage({
  businessId,
  kind,
  after,
  from,
  to,
  pageSize = 25,
}: {
  businessId: string;
  kind: OrderListKind;
  after?: DocumentSnapshot | null;
  from?: Date;
  to?: Date;
  pageSize?: number;
}): Promise<OrderPage> {
  const statuses = kind === "history"
    ? ["paid", "cancelled"]
    : ["open", "kot_sent", "preparing", "ready", "served", "billing"];

  const constraints = [
    where("status", "in", statuses),
    ...(from ? [where("createdAt", ">=", from)] : []),
    ...(to ? [where("createdAt", "<=", to)] : []),
    orderBy("createdAt", "desc"),
    ...(after ? [startAfter(after)] : []),
    limit(pageSize + 1),
  ];

  let snapshot;
  let isUsingFallback = false;

  try {
    snapshot = await getDocs(query(
      collection(db, "businesses", businessId, "orders"),
      ...constraints
    ));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (!message.includes("index")) throw error;

    isUsingFallback = true;
    snapshot = await getDocs(query(
      collection(db, "businesses", businessId, "orders"),
      ...(from ? [where("createdAt", ">=", from)] : []),
      ...(to ? [where("createdAt", "<=", to)] : []),
      orderBy("createdAt", "desc"),
      ...(after ? [startAfter(after)] : []),
      limit(pageSize + 1),
    ));
  }

  const matchingDocuments = isUsingFallback
    ? snapshot.docs.filter((document) => statuses.includes(document.data().status))
    : snapshot.docs;
  const documents = matchingDocuments.slice(0, pageSize);

  return {
    orders: documents.map((orderDocument) => ({
      id: orderDocument.id,
      ...orderDocument.data(),
    }) as CafeOrder),
    cursor: snapshot.docs.at(-1) ?? null,
    hasMore: snapshot.docs.length > pageSize,
    isUsingFallback,
  };
}

export async function getCheckoutOrders(
  businessId: string
): Promise<CafeOrder[]> {
  const snapshot = await getDocs(query(
    collection(db, "businesses", businessId, "orders"),
    where("status", "==", "billing"),
    limit(50),
  ));

  return snapshot.docs
    .map((document) => ({ id: document.id, ...document.data() }) as CafeOrder)
    .sort((first, second) => (first.updatedAt?.toMillis?.() ?? 0) - (second.updatedAt?.toMillis?.() ?? 0));
}

export async function saveOrderItems({
  businessId,
  orderId,
  items,
  expectedStatus,
  expectedUpdatedAt,
}: {
  businessId: string;
  orderId: string;
  items: OrderItem[];
  expectedStatus?: CafeOrder["status"];
  expectedUpdatedAt?: CafeOrder["updatedAt"];
}): Promise<void> {
  const reference = doc(db, "businesses", businessId, "orders", orderId);

  await runTransaction(db, async transaction => {
    const order = (await transaction.get(reference)).data() as CafeOrder | undefined;
    if (!order || order.businessId !== businessId) throw new Error("Order not found.");
    if (["paid", "cancelled"].includes(order.status)) throw new Error("This order can no longer be edited.");
    if (expectedStatus && order.status !== expectedStatus) throw new Error("The order status changed. Reopen the order before editing.");
    if (expectedUpdatedAt && !order.updatedAt?.isEqual(expectedUpdatedAt)) {
      throw new Error("The order changed while you were editing. Reopen it to see the latest items.");
    }
    if (order.status === "billing" && items.length === 0) {
      throw new Error("Keep at least one item in checkout, or cancel checkout to empty the order.");
    }

    const priorItems = Array.isArray(order.items) ? order.items : [];
    const previousByDish = new Map(priorItems.map(item => [item.menuItemId, item]));
    const updatedItems = items.map(item => {
      if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
        throw new Error("Every order item must have a positive whole quantity.");
      }

      // An existing line retains its recorded name, price, notes, and tax settings.
      const previous = previousByDish.get(item.menuItemId);
      return previous ? {
        ...previous,
        quantity: item.quantity,
        lineTotal: calculateLineTotal(previous.unitPrice, item.quantity),
      } : item;
    });
    if (updatedItems.length === priorItems.length && updatedItems.every(item =>
      previousByDish.get(item.menuItemId)?.quantity === item.quantity
    )) return;

    const subtotal = calculateOrderSubtotal(updatedItems);
    const legacyAddedTax = updatedItems.length > 0
      ? Math.max(0, undiscountedOrderTax(order) - addedOrderTax(priorItems))
      : 0;
    const taxTotal = calculateLineTotal(addedOrderTax(updatedItems) + legacyAddedTax, 1);
    const grandTotal = calculateOrderGrandTotal({ subtotal, discountTotal: 0, taxTotal });
    transaction.update(reference, {
      items: updatedItems,
      subtotal,
      discountTotal: 0,
      taxTotal,
      grandTotal,
      coupon: null,
      updatedAt: serverTimestamp(),
    });
  });
}

type OrderTransition = { businessId: string; orderId: string };

export async function cancelCheckout(args: OrderTransition): Promise<void> {
  await exitCheckoutOrCancelOrder(args, "open");
}

export async function cancelOrder(args: OrderTransition): Promise<void> {
  await exitCheckoutOrCancelOrder(args, "cancelled");
}

async function exitCheckoutOrCancelOrder(
  { businessId, orderId }: OrderTransition,
  status: "open" | "cancelled",
): Promise<void> {
  const orderReference = doc(db, "businesses", businessId, "orders", orderId);

  await runTransaction(db, async transaction => {
    const order = (await transaction.get(orderReference)).data() as CafeOrder | undefined;
    if (!order || order.businessId !== businessId) throw new Error("Order not found.");
    if (status === "open" && order.status !== "billing") throw new Error("This order is no longer in checkout.");
    if (["paid", "cancelled"].includes(order.status)) throw new Error("This order can no longer be cancelled.");

    const tableReference = typeof order.tableId === "string"
      ? doc(db, "businesses", businessId, "tables", order.tableId)
      : null;
    if (tableReference) {
      const table = (await transaction.get(tableReference)).data();
      const expectedTableStatus = order.status === "billing" ? "billing" : "occupied";
      if (!table || table.activeOrderId !== orderId || table.status !== expectedTableStatus) {
        throw new Error("The table is no longer linked to this order.");
      }
    }

    const taxTotal = status === "open" && order.coupon ? undiscountedOrderTax(order) : null;
    transaction.update(orderReference, {
      status,
      updatedAt: serverTimestamp(),
      ...(taxTotal !== null ? {
        coupon: null,
        discountTotal: 0,
        taxTotal,
        grandTotal: calculateOrderGrandTotal({ subtotal: order.subtotal, discountTotal: 0, taxTotal }),
      } : {}),
    });

    if (tableReference) {
      transaction.update(tableReference, {
        status: status === "open" ? "occupied" : "available",
        activeOrderId: status === "open" ? orderId : null,
        updatedAt: serverTimestamp(),
      });
    }
  });
}
