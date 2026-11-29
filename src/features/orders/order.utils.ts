import type { CafeOrder, OrderItem } from "./order.types";

export function calculateLineTotal(
  unitPrice: number,
  quantity: number
): number {
  return (
    Math.round(
      unitPrice *
        quantity *
        100
    ) / 100
  );
}

export function calculateOrderSubtotal(
  items: OrderItem[]
): number {
  return (
    Math.round(
      items.reduce(
        (
          total,
          item
        ) =>
          total +
          item.lineTotal,
        0
      ) * 100
    ) / 100
  );
}

export function calculateOrderGrandTotal({
  subtotal,
  discountTotal,
  taxTotal,
}: {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
}): number {
  return Math.max(
    0,
    Math.round(
      (
        subtotal -
        discountTotal +
        taxTotal
      ) *
        100
    ) / 100
  );
}
export function formatOrderStatus(status: CafeOrder["status"]): string {
  switch (status) {
    case "open":
    case "kot_sent":
    case "preparing":
    case "ready":
    case "served":
      return "Open";
    case "billing":
      return "Payment pending";
    case "paid":
      return "Paid";
    case "cancelled":
      return "Cancelled";
  }
}


export function canEditOrderCustomer(status: CafeOrder["status"]): boolean {
  return ["open", "kot_sent", "preparing", "ready", "served", "billing"].includes(status);
}
