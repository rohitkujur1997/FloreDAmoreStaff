import { getRandomBytes } from "expo-crypto";
import { cachedRead, OfflineCacheMiss } from "@/src/features/offline/local-data";
import { cachePosDocuments, isOrderPending, mergePosRows, readPosDocument, runPosTransaction } from "@/src/features/offline/pos-store";
import { addedOrderTax, undiscountedOrderTax } from "../billing/receipt-tax";
import {
    collection,
    doc,
    getDocsFromServer,
    limit,
    orderBy,
    query,
    serverTimestamp,
    startAfter,
    where,
    type DocumentSnapshot,
} from "firebase/firestore";

import {
    auth, db,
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

  // Use a separate numeric range for offline receipts so their number stays
  // stable when they sync alongside the branch's regular sequential receipts.
  const bytes = getRandomBytes(7);
  const offlineNumber = 4_000_000_000_000_000 + bytes.reduce(
    (number, byte, index) => number * 256 + (index === 0 ? byte & 7 : byte), 0,
  );
  await runPosTransaction(orderRef, async (transaction, offline) => {
    const existing = offline ? null : (await transaction.get(orderRef)).data();
    if (existing) return;
    let orderNumber = offlineNumber;
    if (!offline) {
      const counter = await transaction.get(counterRef);
      orderNumber = Number(counter.data()?.value ?? 0) + 1;
      transaction.set(counterRef, {
        value: orderNumber,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }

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

export function isOrderWaitingForSync(businessId: string, orderId: string) {
  return isOrderPending(doc(db, "businesses", businessId, "orders", orderId));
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

  const data = await readPosDocument(orderRef);
  return data ? { ...data, id: orderRef.id } as CafeOrder : null;
}

export async function getBusinessOrders(businessId: string): Promise<CafeOrder[]> {
  const uid = auth.currentUser?.uid;
  const reference = collection(db, "businesses", businessId, "orders");
  const orders = await cachedRead(`orders/${businessId}/recent`, async () => {
    const snapshot = await getDocsFromServer(query(reference, orderBy("createdAt", "desc"), limit(150)));
    if (uid) await cachePosDocuments(uid, snapshot.docs);
    return snapshot.docs.map(entry => ({ ...entry.data(), id: entry.id }) as CafeOrder);
  }).catch(error => {
    if (error instanceof OfflineCacheMiss) return [];
    throw error;
  });
  return sortOrders(await mergePosRows(reference.path, orders));
}

function sortOrders(orders: CafeOrder[]) {
  return orders.sort((first, second) => (second.createdAt?.toMillis?.() ?? 0) - (first.createdAt?.toMillis?.() ?? 0));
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

  const uid = auth.currentUser?.uid;
  const reference = collection(db, "businesses", businessId, "orders");
  let cursor: DocumentSnapshot | null = null;
  let hasMore = false;
  let isUsingFallback = false;
  let fromServer = false;

  const orders = await cachedRead(`orders/${businessId}/${kind}/${from?.getTime() ?? ""}/${after?.id ?? ""}`, async () => {
    let snapshot;

    try {
      snapshot = await getDocsFromServer(query(
        reference,
        ...constraints
      ));
    } catch (error) {
      const message = error instanceof Error ? error.message : "";

      if (!message.includes("index")) throw error;

      isUsingFallback = true;
      snapshot = await getDocsFromServer(query(
        collection(db, "businesses", businessId, "orders"),
        ...(from ? [where("createdAt", ">=", from)] : []),
        ...(to ? [where("createdAt", "<=", to)] : []),
        orderBy("createdAt", "desc"),
        ...(after ? [startAfter(after)] : []),
        limit(pageSize + 1),
      ));
    }

    const page = snapshot.docs.slice(0, pageSize);
    const documents = isUsingFallback
      ? page.filter((document) => statuses.includes(document.data().status))
      : page;

    if (uid) await cachePosDocuments(uid, documents);
    cursor = page.at(-1) ?? null;
    hasMore = snapshot.docs.length > pageSize;
    fromServer = true;
    return documents.map(entry => ({ ...entry.data(), id: entry.id }) as CafeOrder);
  }).catch(async error => {
    if (!(error instanceof Error) || !error.message.includes("hasn't been saved")) throw error;
    return after ? [] : getBusinessOrders(businessId);
  });

  const visible = after ? orders : await mergePosRows(reference.path, orders, !fromServer);
  return {
    orders: sortOrders(visible.filter(order => {
      const time = order.createdAt?.toMillis?.() ?? 0;
      return statuses.includes(order.status) && (!from || time >= from.getTime()) && (!to || time <= to.getTime());
    })),
    cursor,
    hasMore,
    isUsingFallback,
  };
}

export async function getCheckoutOrders(businessId: string): Promise<CafeOrder[]> {
  const uid = auth.currentUser?.uid;
  const reference = collection(db, "businesses", businessId, "orders");
  const orders = await cachedRead(`orders/${businessId}/checkout`, async () => {
    const snapshot = await getDocsFromServer(query(reference, where("status", "==", "billing"), limit(50)));
    if (uid) await cachePosDocuments(uid, snapshot.docs);
    return snapshot.docs.map(entry => ({ ...entry.data(), id: entry.id }) as CafeOrder);
  }).catch(error => {
    if (error instanceof OfflineCacheMiss) return getBusinessOrders(businessId);
    throw error;
  });
  return (await mergePosRows(reference.path, orders))
    .filter(order => order.status === "billing")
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
}) {
  const reference = doc(db, "businesses", businessId, "orders", orderId);

  return runPosTransaction(reference, async transaction => {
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
    )) return null;

    const additions = updatedItems.flatMap(item => {
      const quantity = item.quantity - (previousByDish.get(item.menuItemId)?.quantity ?? 0);
      return quantity > 0 ? [{ name: item.name, quantity, notes: item.notes }] : [];
    });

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
    return { orderNumber: order.orderNumber, tableName: order.tableName, items: additions };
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

  await runPosTransaction(orderReference, async transaction => {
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
