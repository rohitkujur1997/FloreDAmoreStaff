import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance } from '@/src/constants/appearance';
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { DocumentSnapshot } from "firebase/firestore";

import {
    Pressable,
    StyleSheet,
    Text,
    View, ScrollView, ActivityIndicator, RefreshControl, Alert,
} from "react-native";

import {
    SafeAreaView,
} from "react-native-safe-area-context";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
    PERMISSIONS,
} from "@/src/constants/permissions";
import { useRole } from "@/src/features/members/useRole";
import { getOrdersPage, type OrderListKind } from "@/src/features/orders/order.service";
import { formatOrderStatus } from "@/src/features/orders/order.utils";
import { cafeDayBounds } from "@/src/utils/cafe-day";
import type { CafeOrder } from "@/src/features/orders/order.types";

const historyRanges = [
  { value: "today", label: "Today" },
  { value: "all", label: "All time" },
] as const;

type HistoryRange = (typeof historyRanges)[number]["value"];

function OrdersContent() {
  const { businessId, hasPermission } = useRole();
  const canCreateOrder = hasPermission(PERMISSIONS.CREATE_ORDER) && hasPermission(PERMISSIONS.UPDATE_ORDER);
  const [kind, setKind] = useState<OrderListKind>("active");
  const [range, setRange] = useState<HistoryRange>("today");

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <WorkspaceHeader title="Orders" />
      {canCreateOrder && (
        <Pressable
          accessibilityRole="button"
          style={styles.newOrder}
          onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]/add-items", params: { orderId: "new" } })}
        >
          <Text style={styles.tabSelectedText}>New order</Text>
        </Pressable>
      )}
      <View style={styles.tabs}>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: kind === "active" }} style={[styles.tab, kind === "active" && styles.tabSelected]} onPress={() => setKind("active")}><Text style={kind === "active" ? styles.tabSelectedText : styles.tabText}>Active</Text></Pressable>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: kind === "history" }} style={[styles.tab, kind === "history" && styles.tabSelected]} onPress={() => setKind("history")}><Text style={kind === "history" ? styles.tabSelectedText : styles.tabText}>History</Text></Pressable>
      </View>
      {kind === "history" && (
        <View style={styles.filters}>
          {historyRanges.map(({ value, label }) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: range === value }}
              onPress={() => setRange(value)}
              style={[styles.filter, range === value && styles.filterSelected]}
            >
              <Text style={range === value ? styles.filterSelectedText : styles.filterText}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {businessId && <OrderList key={`${businessId}/${kind}/${range}`} businessId={businessId} kind={kind} range={range} />}
    </SafeAreaView>
  );
}

function OrderList({ businessId, kind, range }: { businessId: string; kind: OrderListKind; range: HistoryRange }) {
  const today = kind === "history" && range === "today";
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const dates = useRef<{ from?: Date; to?: Date }>({});
  const request = useRef(0);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const load = useCallback(async (showLoader = true) => {
    const version = ++request.current;
    setLoadingMore(false);
    try {
      if (showLoader) setLoading(true);
      const to = new Date();
      const bounds = today ? {
        from: cafeDayBounds(to).start,
        to,
      } : {};
      const page = await getOrdersPage({ businessId, kind, ...bounds });
      if (version !== request.current) return;
      dates.current = bounds;
      setOrders(page.orders);
      setCursor(page.cursor);
      setHasMore(page.hasMore);
      setUsingFallback(page.isUsingFallback);
    } catch (error) {
      if (version === request.current) Alert.alert("Unable to load orders", error instanceof Error ? error.message : "Please try again.");
    } finally {
      if (version === request.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [businessId, kind, today]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { request.current += 1; };
  }, [load]));
  const loadMore = useCallback(async () => {
    if (!cursor || !hasMore || loadingMore || refreshing) return;
    const version = ++request.current;
    try {
      setLoadingMore(true);
      const page = await getOrdersPage({ businessId, kind, after: cursor, ...dates.current });
      if (version !== request.current) return;
      setOrders(current => [...current, ...page.orders]);
      setCursor(page.cursor);
      setHasMore(page.hasMore);
      setUsingFallback(page.isUsingFallback);
    } catch (error) {
      if (version === request.current) Alert.alert("Unable to load more orders", error instanceof Error ? error.message : "Please try again.");
    } finally {
      if (version === request.current) setLoadingMore(false);
    }
  }, [businessId, cursor, hasMore, kind, loadingMore, refreshing]);
  return (
    <>
      {usingFallback ? <Text style={styles.indexNotice}>History is temporarily loading a small fallback page while its index finishes building.</Text> : null}
      {loading ? <View style={styles.center}><ActivityIndicator color={appearance.gold} /></View> : <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(false); }} tintColor={appearance.gold} />} contentContainerStyle={styles.list}>
        {orders.length === 0 ? <View style={styles.card}><Text style={styles.cardTitle}>{today ? "No orders today" : kind === "history" ? "No past orders" : "No active orders"}</Text><Text style={styles.cardText}>{today ? "Choose All time to see older orders." : kind === "history" ? "Paid and cancelled orders are kept here." : "Orders will appear here when they’re created."}</Text></View> : orders.map(order => <Pressable key={order.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: order.id } })} style={styles.card}>
          <View style={styles.row}><Text style={styles.cardTitle}>Order #{order.orderNumber}</Text><Text style={styles.status}>{formatOrderStatus(order.status)}</Text></View><Text style={styles.cardText}>{order.tableName ? `${order.tableName} · ` : ""}{order.items.reduce((total, item) => total + item.quantity, 0)} items</Text><Text style={styles.cardText}>{formatOrderTime(order)}</Text><Text style={styles.total}>₹{order.grandTotal.toFixed(2)}</Text>
        </Pressable>)}
        {hasMore ? <Pressable onPress={() => void loadMore()} disabled={loadingMore || refreshing} style={styles.loadMore}><Text style={styles.tabSelectedText}>{loadingMore ? "Loading…" : "Load more orders"}</Text></Pressable> : null}
      </ScrollView>}
    </>
  );
}

export default function OrdersScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_ORDERS
      }
    >
      <OrdersContent />
    </PermissionGuard>
  );
}

const styles =
  StyleSheet.create({
    screen: {
      flex: 1,

      backgroundColor:
        appearance.background,

      paddingHorizontal: 20,
    },

    card: {
      padding: 16,

      borderRadius: 14,

      backgroundColor:
        appearance.surface,

      borderWidth: 1,

      borderColor:
        appearance.border,
    },

    tabs: { flexDirection: "row", gap: 8 },
    filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
    indexNotice: { color: appearance.muted, fontSize: 12, lineHeight: 17, marginTop: 10 },
    filter: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 999, backgroundColor: appearance.surface },
    filterSelected: { backgroundColor: appearance.border },
    filterText: { color: appearance.muted, fontSize: 12, fontWeight: "700" },
    filterSelectedText: { color: appearance.cream, fontSize: 12, fontWeight: "800" },
    tab: { flex: 1, alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: appearance.surface },
    tabSelected: { backgroundColor: appearance.gold },
    tabText: { color: appearance.muted, fontWeight: "700" },
    tabSelectedText: { color: appearance.background, fontWeight: "800" },
    list: { gap: 10, paddingTop: 12, paddingBottom: 20 },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
    status: { color: appearance.gold, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
    total: { color: appearance.gold, fontSize: 17, fontWeight: "800", marginTop: 12 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    newOrder: { padding: 14, alignItems: "center", borderRadius: 12, backgroundColor: appearance.gold, marginBottom: 12 },
    loadMore: { padding: 14, alignItems: "center", borderRadius: 12, backgroundColor: appearance.gold },

    cardTitle: {
      color:
        appearance.cream,

      fontSize: 20,

      fontWeight:
        "700",
    },

    cardText: {
      marginTop: 8,

      color:
        appearance.muted,

      fontSize: 14,
    },
  });

function formatOrderTime(order: CafeOrder): string {
  const date = order.paidAt ?? order.createdAt;
  return date ? date.toDate().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "Time unavailable";
}
