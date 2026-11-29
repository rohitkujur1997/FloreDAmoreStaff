import { receiptTaxDetails } from "./receipt-tax";
import type {
    CafeOrder,
} from "@/src/features/orders/order.types";

import type {
    PaymentMethod,
} from "./billing.types";

import type {
    PrintableBill,
    PrintableBillBusiness,
} from "./bill.types";

import {
    roundMoney,
} from "@/src/features/coupons/coupon-discount.utils";


export function buildPrintableBill({
  order,
  business,
  customer,
  branchName,
}: {
  order: CafeOrder;
  branchName?: string;
  customer?: import("@/src/features/customers/customer.types").BillCustomer | null;

  business:
    PrintableBillBusiness;
}): PrintableBill {
  if (
    order.status !==
    "paid"
  ) {
    throw new Error(
      "Only paid orders can be printed."
    );
  }

  if (
    !order.paymentMethod
  ) {
    throw new Error(
      "Payment method is missing."
    );
  }

  if (
    !order.paidAt
  ) {
    throw new Error(
      "Payment time is missing."
    );
  }


  if (![order.subtotal, order.discountTotal, order.taxTotal, order.grandTotal].every(value => Number.isFinite(value) && value >= 0)
    || order.discountTotal > order.subtotal || order.taxTotal > order.grandTotal
    || order.items.some(item => !Number.isSafeInteger(item.quantity) || item.quantity <= 0
      || !Number.isFinite(item.unitPrice) || item.unitPrice < 0 || !Number.isFinite(item.lineTotal) || item.lineTotal < 0)) {
    throw new Error("This receipt has invalid amounts. Reload the order before printing.");
  }
  if (Number.isNaN(order.paidAt.toDate().getTime())) throw new Error("Payment date is invalid.");

  const { taxableAmount, taxTotal, taxSummary, taxNote } = receiptTaxDetails(
    order.items, order.subtotal, order.discountTotal, order.taxTotal, order.grandTotal,
  );

  return {
    business,
    branchName,
    customer: order.customerId && customer?.id === order.customerId
      ? Object.fromEntries((order.customerDisplayFields ?? ["firstName", "lastName", "email"]).map(field => [field, customer[field]]))
      : null,

    orderId:
      order.id,

    orderNumber:
      order.orderNumber,

    /*
     * For now invoice number follows
     * the POS order number.
     *
     * Later we should add a dedicated
     * invoice counter.
     */

    invoiceNumber:
      order.orderNumber,

    orderType:
      order.type,

    tableName:
      order.tableName,

    placeOfSupply:
      business.state,

    items:
      order.items.map(
        (
          item
        ) => ({
          name:
            item.name,

          quantity:
            item.quantity,

          unitPrice:
            item.unitPrice,

          lineTotal:
            item.lineTotal,
        })
      ),

    subtotal:
      roundMoney(
        order.subtotal
      ),

    discountTotal:
      roundMoney(
        order.discountTotal
      ),

    taxableAmount,

    taxTotal,

    grandTotal:
      roundMoney(
        order.grandTotal
      ),

    taxSummary,
    taxNote,

    couponCode:
      order.coupon
        ?.displayCode ??
      null,

    paymentMethod:
      order.paymentMethod as PaymentMethod,

    paidAt:
      order.paidAt.toDate(),
  };
}
