import { collection, getCountFromServer, getDocsFromServer, query, where } from "firebase/firestore";
import { db } from "@/src/config/firebase";
import { shouldUseLocalData } from "@/src/features/offline/connectivity";
import { cachedRead, OfflineCacheMiss } from "@/src/features/offline/local-data";
import { mergePosRows } from "@/src/features/offline/pos-store";
import { cafeDayBounds } from "@/src/utils/cafe-day";
import { getBusinessOrders } from "./order.service";

export async function getTodayTotals(branchId: string, access: { orders: boolean; sales: boolean }) {
  const { start, end } = cafeDayBounds();
  const dateRange = [where("createdAt", ">=", start), where("createdAt", "<", end)];
  const inRange = (time: number) => time >= start.getTime() && time < end.getTime();
  const payments = collection(db, "businesses", branchId, "payments");

  const [orders, sales] = await Promise.allSettled([
    access.orders
      ? cachedRead(`day-count/${branchId}/${start.getTime()}`, async () =>
        (await getCountFromServer(query(collection(db, "businesses", branchId, "orders"), ...dateRange))).data().count)
      : null,
    access.sales
      ? cachedRead(`day-payments/${branchId}/${start.getTime()}`, async () => {
        const snapshot = await getDocsFromServer(query(payments, ...dateRange));
        return snapshot.docs.map(entry => ({
          id: entry.id,
          amount: entry.get("amount"),
          createdAt: entry.get("createdAt"),
        }));
      }).catch(error => {
        if (error instanceof OfflineCacheMiss) return [];
        throw error;
      }).then(rows => mergePosRows(payments.path, rows))
      : null,
  ]);

  const local = shouldUseLocalData();
  const orderCount = access.orders && local
    ? await getBusinessOrders(branchId).then(rows => rows.filter(order => inRange(order.createdAt?.toMillis() ?? 0)).length).catch(() => undefined)
    : orders.status === "fulfilled" ? orders.value ?? undefined : undefined;
  const salesInPaise = sales.status === "fulfilled" ? sales.value?.reduce((total, payment) => {
    if (payment.createdAt && !inRange(payment.createdAt.toMillis())) return total;
    const amount = payment.amount;
    return typeof amount === "number" && Number.isFinite(amount) ? total + Math.round(amount * 100) : total;
  }, 0) : undefined;

  return {
    orders: orderCount,
    sales: salesInPaise === undefined ? undefined : salesInPaise / 100,
    failed: (access.orders && orderCount === undefined) || sales.status === "rejected",
    local,
  };
}
