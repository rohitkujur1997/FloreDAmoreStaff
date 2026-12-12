import { runPosTransaction } from "@/src/features/offline/pos-store";
import { couponMatchesBranch, SHARED_CATALOG_ID } from "@/src/constants/business";
import {
    collection,
    doc,
    serverTimestamp,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import type {
    PaymentMethod,
} from "./billing.types";


/*
 * =====================================================
 * START BILLING
 * =====================================================
 */

export async function startBilling({
  businessId,
  orderId,
  tableId,
}: {
  businessId: string;
  orderId: string;
  tableId: string | null;
}): Promise<void> {
  const orderReference =
    doc(
      db,
      "businesses",
      businessId,
      "orders",
      orderId
    );

  await runPosTransaction(
    orderReference,
    async (
      transaction
    ) => {
      const orderSnapshot =
        await transaction.get(
          orderReference
        );

      if (
        !orderSnapshot.exists()
      ) {
        throw new Error(
          "Order not found."
        );
      }

      const order =
        orderSnapshot.data()!;

      if (order.businessId !== businessId) throw new Error("Order belongs to another business.");
      // A repeated tap may arrive after the first call completed.
      if (order.status === "billing") return;
      if (!Array.isArray(order.items) || order.items.length === 0) throw new Error("Add items before checkout.");
      if (order.tableId !== tableId) throw new Error("The order table changed. Reload the order and try again.");

      if (["billing", "paid", "cancelled"].includes(order.status)) {
        throw new Error(
          "This order cannot enter billing."
        );
      }

      let tableReference:
        ReturnType<typeof doc> |
        null =
          null;

      if (
        tableId
      ) {
        tableReference =
          doc(
            db,
            "businesses",
            businessId,
            "tables",
            tableId
          );

        const tableSnapshot =
          await transaction.get(
            tableReference
          );

        if (
          !tableSnapshot.exists()
        ) {
          throw new Error(
            "Table not found."
          );
        }

        const table =
          tableSnapshot.data()!;

        if (
          table.activeOrderId !==
          orderId
        ) {
          throw new Error(
            "Table is not linked to this order."
          );
        }

        if (
          table.status !==
          "occupied"
        ) {
          throw new Error(
            "Table is not occupied."
          );
        }
      }

      transaction.update(
        orderReference,
        {
          status:
            "billing",

          updatedAt:
            serverTimestamp(),
        }
      );

      if (
        tableReference
      ) {
        transaction.update(
          tableReference,
          {
            status:
              "billing",

            updatedAt:
              serverTimestamp(),
          }
        );
      }
    }
  );
}


/*
 * =====================================================
 * COMPLETE PAYMENT
 * =====================================================
 */

export async function completePayment({
  businessId,
  orderId,
  userId,
  method,
  expectedTotal,
}: {
  businessId: string;
  orderId: string;
  userId: string;
  method: PaymentMethod;
  expectedTotal?: number;
}): Promise<string> {
  const orderReference =
    doc(
      db,
      "businesses",
      businessId,
      "orders",
      orderId
    );

  const paymentReference =
    doc(
      collection(
        db,
        "businesses",
        businessId,
        "payments"
      )
    );

  await runPosTransaction(
    orderReference,
    async (
      transaction, offline
    ) => {
      /*
       * =================================================
       * READ ORDER
       * =================================================
       */

      const orderSnapshot =
        await transaction.get(
          orderReference
        );

      if (
        !orderSnapshot.exists()
      ) {
        throw new Error(
          "Order not found."
        );
      }

      const order =
        orderSnapshot.data()!;

      if (order.status === "paid" && order.paymentId === paymentReference.id) return;
      if (offline && order.coupon) {
        throw new Error("Connect to verify the coupon, or remove it and confirm the new total.");
      }

      if (
        order.status !==
        "billing"
      ) {
        throw new Error(
          "Order is not ready for payment."
        );
      }

      if (
        typeof order.grandTotal !==
          "number" ||
        order.grandTotal < 0
      ) {
        throw new Error(
          "Invalid order total."
        );
      }


      if (expectedTotal !== undefined && order.grandTotal !== expectedTotal) {
        throw new Error("The total changed. Review the updated checkout before taking payment.");
      }

      /*
       * =================================================
       * TABLE
       * =================================================
       */

      let tableReference:
        ReturnType<typeof doc> |
        null =
          null;

      if (
        order.type ===
          "dine_in" &&
        order.tableId
      ) {
        tableReference =
          doc(
            db,
            "businesses",
            businessId,
            "tables",
            order.tableId
          );

        const tableSnapshot =
          await transaction.get(
            tableReference
          );

        if (
          !tableSnapshot.exists()
        ) {
          throw new Error(
            "Table not found."
          );
        }

        const table =
          tableSnapshot.data()!;

        if (
          table.activeOrderId !==
          orderId
        ) {
          throw new Error(
            "Table is not linked to this order."
          );
        }

        if (
          table.status !==
          "billing"
        ) {
          throw new Error(
            "Table is not in billing state."
          );
        }
      }


      /*
       * =================================================
       * COUPON
       * =================================================
       */

      let couponReference:
        ReturnType<typeof doc> |
        null =
          null;

      let redemptionReference:
        ReturnType<typeof doc> |
        null =
          null;

      let couponData:
        Record<
          string,
          unknown
        > |
        null =
          null;

      if (
        order.coupon
      ) {
        const couponToken =
          order.coupon.token as string;

        if (
          !couponToken
        ) {
          throw new Error(
            "Applied coupon has no token."
          );
        }

        couponReference =
          doc(
            db,
            "coupons",
            couponToken
          );

        redemptionReference =
          doc(
            db,
            "businesses",
            businessId,
            "redemptions",
            couponToken
          );

        const couponSnapshot =
          await transaction.get(
            couponReference
          );

        const redemptionSnapshot =
          await transaction.get(
            redemptionReference
          );

        if (
          !couponSnapshot.exists()
        ) {
          throw new Error(
            "Coupon not found."
          );
        }

        if (
          redemptionSnapshot.exists()
        ) {
          throw new Error(
            "Coupon has already been redeemed."
          );
        }

        const coupon =
          couponSnapshot.data()!;

        couponData =
          coupon;

        if (
          !couponMatchesBranch(coupon.businessId, businessId)
        ) {
          throw new Error(
            "Coupon belongs to another business."
          );
        }

        if (
          coupon.status !==
          "active"
        ) {
          throw new Error(
            "Coupon is no longer active."
          );
        }

        if (
          typeof coupon.redemptionCount !==
            "number" ||
          typeof coupon.maximumRedemptions !==
            "number"
        ) {
          throw new Error(
            "Invalid coupon redemption information."
          );
        }

        if (
          coupon.redemptionCount >=
          coupon.maximumRedemptions
        ) {
          throw new Error(
            "Coupon has already reached its redemption limit."
          );
        }

        if (
          coupon.campaignId !==
          order.coupon.campaignId
        ) {
          throw new Error(
            "Coupon campaign mismatch."
          );
        }
      }


      /*
       * =================================================
       * CREATE PAYMENT
       * =================================================
       */

      transaction.set(
        paymentReference,
        {
          id:
            paymentReference.id,

          businessId,

          orderId,

          orderNumber:
            order.orderNumber,

          amount:
            order.grandTotal,

          method,

          receivedBy:
            userId,

          createdAt:
            serverTimestamp(),
        }
      );


      /*
       * =================================================
       * REDEEM COUPON
       * =================================================
       */

      if (
        couponReference &&
        redemptionReference &&
        couponData
      ) {
        const redemptionCount =
          couponData.redemptionCount as number;

        transaction.update(
          couponReference,
          {
            redemptionCount:
              redemptionCount + 1,

            status:
              "redeemed",

            redeemedBusinessId: businessId,

            redeemedBy:
              userId,

            redeemedAt:
              serverTimestamp(),

            updatedAt:
              serverTimestamp(),
          }
        );

        transaction.set(
          redemptionReference,
          {
            couponToken:
              order.coupon.token,

            businessId,

            campaignId:
              order.coupon.campaignId,

            orderId,

            orderNumber:
              order.orderNumber,

            discountAmount:
              order.discountTotal,

            finalAmount:
              order.grandTotal,

            redeemedBy:
              userId,

            redeemedAt:
              serverTimestamp(),

            createdAt:
              serverTimestamp(),
          }
        );
      }


      // One receipt per customer, including when a coupon and customer link overlap.
      const couponCustomerId = typeof couponData?.customerId === "string" ? couponData.customerId : null;
      const linkedCustomerId = typeof order.customerId === "string" ? order.customerId : null;
      const recipients = new Set([couponCustomerId, linkedCustomerId].filter((id): id is string => !!id));
      for (const customerId of recipients) {
        const receiptId = customerId === couponCustomerId
          ? order.coupon.token
          : `order_${businessId}_${orderId}`;
        transaction.set(doc(db, "customerOrders", receiptId), {
          businessId,
          customerId,
          sourceOrderId: orderId,
          orderNumber: String(order.orderNumber),
          items: order.items.map((item: { name: string; quantity: number; unitPrice: number; lineTotal: number }) => ({
            name: item.name, quantity: item.quantity, unitPrice: item.unitPrice, totalPrice: item.lineTotal,
          })),
          subtotal: order.subtotal,
          discountAmount: order.discountTotal,
          taxAmount: order.taxTotal,
          totalAmount: order.grandTotal,
          ...(couponData ? {
            couponId: order.coupon.token,
            couponCode: couponData.displayCode,
            offerLabel: couponData.offerLabel,
          } : {}),
          status: "completed",
          source: "counter",
          createdAt: serverTimestamp(),
        });
      }

      /*
       * =================================================
       * MARK ORDER PAID
       * =================================================
       */

      transaction.update(
        orderReference,
        {
          status:
            "paid",

          paymentId:
            paymentReference.id,

          paymentMethod:
            method,

          paidAt:
            serverTimestamp(),

          updatedAt:
            serverTimestamp(),
        }
      );


      /*
       * =================================================
       * RELEASE TABLE
       * =================================================
       */

      if (
        tableReference
      ) {
        transaction.update(
          tableReference,
          {
            status:
              "available",

            activeOrderId:
              null,

            updatedAt:
              serverTimestamp(),
          }
        );
      }
    }
  );

  return paymentReference.id;
}
