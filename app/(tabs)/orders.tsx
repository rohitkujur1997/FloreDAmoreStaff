import { OrderRow } from "@/src/features/orders/OrderRow";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import {
  appearance,
  controls,
  layout,
  radius,
  space,
  textStyles,
  fontSize,
} from "@/src/constants/appearance";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import type { DocumentSnapshot } from "firebase/firestore";

import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";

import { SafeAreaView } from "react-native-screens/experimental";

import PermissionGuard from "@/src/components/PermissionGuard";

import { PERMISSIONS } from "@/src/constants/permissions";
import { useRole } from "@/src/features/members/useRole";
import { getOrdersPage, type OrderListKind } from "@/src/features/orders/order.service";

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
    <SafeAreaView edges={{ top: true, left: true, right: true, bottom: true }} style={styles.screen}>
      <WorkspaceHeader
        root
        title="Orders"
        action={
          canCreateOrder && (
            <Pressable
              accessibilityRole="button"
              style={styles.newOrder}
              onPress={() =>
                router.push({ pathname: "/(pos)/orders/[orderId]/add-items", params: { orderId: "new" } })
              }
            >
              <Text style={styles.tabSelectedText}>New order</Text>
            </Pressable>
          )
        }
      />
      <View style={styles.tabs}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: kind === "active" }}
          style={[styles.tab, kind === "active" && styles.tabSelected]}
          onPress={() => setKind("active")}
        >
          <Text style={kind === "active" ? styles.activeLabel : styles.tabText}>Active</Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: kind === "history" }}
          style={[styles.tab, kind === "history" && styles.tabSelected]}
          onPress={() => setKind("history")}
        >
          <Text style={kind === "history" ? styles.activeLabel : styles.tabText}>History</Text>
        </Pressable>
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
      {businessId && (
        <OrderList key={`${businessId}/${kind}/${range}`} businessId={businessId} kind={kind} range={range} />
      )}
    </SafeAreaView>
  );
}

function OrderList({
  businessId,
  kind,
  range,
}: {
  businessId: string;
  kind: OrderListKind;
  range: HistoryRange;
}) {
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
  const load = useCallback(
    async (showLoader = true) => {
      const version = ++request.current;
      setLoadingMore(false);
      try {
        if (showLoader) setLoading(true);
        const to = new Date();
        const bounds = today
          ? {
              from: cafeDayBounds(to).start,
              to,
            }
          : {};
        const page = await getOrdersPage({ businessId, kind, ...bounds });
        if (version !== request.current) return;
        dates.current = bounds;
        setOrders(page.orders);
        setCursor(page.cursor);
        setHasMore(page.hasMore);
        setUsingFallback(page.isUsingFallback);
      } catch (error) {
        if (version === request.current)
          Alert.alert("Unable to load orders", error instanceof Error ? error.message : "Please try again.");
      } finally {
        if (version === request.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [businessId, kind, today],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        request.current += 1;
      };
    }, [load]),
  );
  const loadMore = useCallback(async () => {
    if (!cursor || !hasMore || loadingMore || refreshing) return;
    const version = ++request.current;
    try {
      setLoadingMore(true);
      const page = await getOrdersPage({ businessId, kind, after: cursor, ...dates.current });
      if (version !== request.current) return;
      setOrders((current) => [...current, ...page.orders]);
      setCursor(page.cursor);
      setHasMore(page.hasMore);
      setUsingFallback(page.isUsingFallback);
    } catch (error) {
      if (version === request.current)
        Alert.alert(
          "Unable to load more orders",
          error instanceof Error ? error.message : "Please try again.",
        );
    } finally {
      if (version === request.current) setLoadingMore(false);
    }
  }, [businessId, cursor, hasMore, kind, loadingMore, refreshing]);
  return (
    <>
      {usingFallback ? (
        <Text style={styles.indexNotice}>Showing a shorter page while order history updates.</Text>
      ) : null}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={appearance.accent} />
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load(false);
              }}
              tintColor={appearance.accent}
            />
          }
          contentContainerStyle={styles.list}
        >
          {orders.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {today ? "No orders today" : kind === "history" ? "No past orders" : "No active orders"}
              </Text>
              <Text style={styles.cardText}>
                {today
                  ? "Choose All time to see older orders."
                  : kind === "history"
                    ? "Paid and cancelled orders are kept here."
                    : "New orders stay here until payment or cancellation."}
              </Text>
            </View>
          ) : (
            orders.map((order) => <OrderRow key={order.id} order={order} />)
          )}
          {hasMore ? (
            <Pressable
              onPress={() => void loadMore()}
              disabled={loadingMore || refreshing}
              style={styles.loadMore}
            >
              <Text style={styles.tabSelectedText}>{loadingMore ? "Loading…" : "Load more orders"}</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </>
  );
}

export default function OrdersScreen() {
  return (
    <PermissionGuard permission={PERMISSIONS.VIEW_ORDERS}>
      <OrdersContent />
    </PermissionGuard>
  );
}

const styles = StyleSheet.create({
  screen: { ...controls.page, paddingHorizontal: space.gutter },
  tabs: {
    flexDirection: "row",
    backgroundColor: appearance.surface,
    padding: space.xs,
    borderRadius: radius.control,
  },
  filters: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
  indexNotice: { ...textStyles.detail, marginTop: space.sm },
  filter: { minHeight: layout.target, justifyContent: "center", paddingHorizontal: space.md },
  filterSelected: { borderBottomWidth: 2, borderColor: appearance.accent },
  filterText: textStyles.detail,
  filterSelectedText: { ...textStyles.detail, color: appearance.accent, fontWeight: "600" },
  tab: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: layout.target,
    borderRadius: radius.small,
  },
  tabSelected: { backgroundColor: appearance.surfaceRaised },
  tabText: { ...textStyles.detail, fontWeight: "600" },
  activeLabel: { ...textStyles.detail, fontWeight: "600", color: appearance.text },
  tabSelectedText: { ...controls.primaryText, fontSize: fontSize.detail },
  list: { paddingTop: space.sm, paddingBottom: space.section },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  newOrder: { ...controls.primary, minHeight: layout.target, maxWidth: "48%" },
  loadMore: { ...controls.primary, marginTop: space.lg },
  card: { paddingVertical: space.xl, gap: space.sm },
  cardTitle: textStyles.section,
  cardText: textStyles.detail,
});
