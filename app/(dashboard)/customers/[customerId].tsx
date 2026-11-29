import { appearance } from '@/src/constants/appearance';
import { useCallback, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import PermissionGuard from "@/src/components/PermissionGuard";
import { StaffPage, StaffRow, ui } from "@/src/components/StaffPage";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useRole } from "@/src/features/members/useRole";
import { getCustomerAnalytics } from "@/src/features/customers/customer-analytics.service";

const money = (amount: number) => `₹${amount.toFixed(2)}`;

function CustomerAnalyticsContent() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const { businessId } = useRole();
  const [data, setData] = useState<Awaited<ReturnType<typeof getCustomerAnalytics>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [visibleBills, setVisibleBills] = useState(20);

  useFocusEffect(useCallback(() => {
    let current = true;
    setData(null);
    setError(null);
    setLoading(true);
    setVisibleBills(20);
    if (!businessId || !customerId) { setLoading(false); setError("Customer unavailable."); return; }
    getCustomerAnalytics(businessId, customerId).then(result => {
      if (current) setData(result);
    }).catch(error => {
      if (current) setError(error instanceof Error ? error.message : "Unable to load customer analytics.");
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [businessId, customerId, retry]));

  return <StaffPage title="Customer analytics" back>
    {loading && <ActivityIndicator color={appearance.gold} />}
    {error && <><Text style={ui.muted}>{error}</Text><Pressable onPress={() => setRetry(value => value + 1)}><Text style={ui.link}>Retry</Text></Pressable></>}
    {data && <>
      <View style={ui.card}>
        <Text style={ui.cardTitle}>{data.customer ? [data.customer.firstName, data.customer.lastName].filter(Boolean).join(" ") || "Registered customer" : "Customer unavailable"}</Text>
        {data.customer?.email ? <Text selectable style={ui.cardText}>{data.customer.email}</Text> : null}
        {data.customer?.phone ? <Text selectable style={ui.cardText}>{data.customer.phone}</Text> : null}
        {data.customer && <Text style={ui.cardText}>Account: {data.customer.status}</Text>}
      </View>
      <Text style={ui.section}>Paid bill summary</Text>
      <Text style={ui.muted}>Based on bills linked to this customer in the current business. Unpaid and cancelled bills are excluded from spending.</Text>
      {[
        ["Paid bills", String(data.summary.paidBills)],
        ["Total spent", money(data.summary.totalSpent)],
        ["Average bill", money(data.summary.averageBill)],
        ["Discounts received", money(data.summary.totalDiscount)],
        ["Bills with coupons", String(data.summary.couponBills)],
        ["Pending bills", String(data.summary.pendingBills)],
        ["First paid visit", data.summary.firstVisit?.toLocaleDateString("en-IN") ?? "—"],
        ["Last paid visit", data.summary.lastVisit?.toLocaleDateString("en-IN") ?? "—"],
      ].map(([label, value]) => <View key={label} style={[ui.row, { marginTop: 8, justifyContent: "space-between" }]}><Text style={ui.muted}>{label}</Text><Text style={ui.rowTitle}>{value}</Text></View>)}
      <Text style={ui.section}>Linked bills</Text>
      {!data.bills.length && <Text style={ui.muted}>No bills linked to this customer yet.</Text>}
      {data.bills.slice(0, visibleBills).map(bill => <StaffRow key={bill.id} title={`Bill #${bill.orderNumber} · ${money(bill.grandTotal)}`} description={`${bill.status} · ${(bill.paidAt ?? bill.createdAt)?.toDate().toLocaleDateString("en-IN") ?? "Date unavailable"}${bill.coupon?.displayCode ? ` · Coupon ${bill.coupon.displayCode}` : ""}`} onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: bill.id } })} />)}
      {data.bills.length > visibleBills && <Pressable onPress={() => setVisibleBills(value => value + 20)}><Text style={ui.link}>Show more bills</Text></Pressable>}
      <Pressable onPress={() => setRetry(value => value + 1)} style={{ paddingVertical: 16 }}><Text style={ui.link}>Refresh analytics</Text></Pressable>
    </>}
  </StaffPage>;
}

export default function CustomerAnalyticsScreen() {
  return <PermissionGuard permission={PERMISSIONS.VIEW_CUSTOMER_ANALYTICS}><CustomerAnalyticsContent /></PermissionGuard>;
}
