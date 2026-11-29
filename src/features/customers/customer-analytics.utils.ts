import type { CafeOrder } from "@/src/features/orders/order.types";

export function summarizeCustomerBills(orders: CafeOrder[]) {
  const paid = orders.filter(order => order.status === "paid");
  const cents = (amount: number) => Number.isFinite(amount) ? Math.round(amount * 100) : 0;
  const totalCents = paid.reduce((total, order) => total + cents(order.grandTotal), 0);
  const times = paid.flatMap(order => order.paidAt ? [order.paidAt.toMillis()] : []);
  return {
    paidBills: paid.length,
    pendingBills: orders.filter(order => !["paid", "cancelled"].includes(order.status)).length,
    totalSpent: totalCents / 100,
    averageBill: paid.length ? Math.round(totalCents / paid.length) / 100 : 0,
    totalDiscount: paid.reduce((total, order) => total + cents(order.discountTotal), 0) / 100,
    couponBills: paid.filter(order => order.coupon).length,
    firstVisit: times.length ? new Date(Math.min(...times)) : null,
    lastVisit: times.length ? new Date(Math.max(...times)) : null,
  };
}
