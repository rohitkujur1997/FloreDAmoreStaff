import { useReducedMotion } from "react-native-reanimated";
import { appearance, radius, fontSize } from "@/src/constants/appearance";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useAuth } from "@/src/features/auth/useAuth";
import { useRole } from "@/src/features/members/useRole";
import { getFreshMenuCategories, getFreshMenuItems } from "@/src/features/menu/menu-cache.service";
import { getBusinessOrders, getCheckoutOrders, getOrdersPage } from "@/src/features/orders/order.service";
import { getCafeTables } from "@/src/features/tables/table.service";
import { shouldUseLocalData, watchConnectivity } from "./connectivity";
import { useOffline } from "./useOffline";
import { pendingOrders, syncPosChanges, watchPending } from "./pos-store";

export function OfflineStatus() {
  const reduced = useReducedMotion();
  const { user } = useAuth();
  const { businessId, hasPermission, refreshMember } = useRole();
  const uid = user?.uid;
  const canViewOrders = hasPermission(PERMISSIONS.VIEW_ORDERS);
  const canViewMenu = hasPermission(PERMISSIONS.VIEW_MENU);
  const offline = useOffline();
  const wasOffline = useRef(offline);
  const warmed = useRef<string | null>(null);
  const [working, setWorking] = useState(false);
  const running = useRef(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState<{ uid?: string; orders: Awaited<ReturnType<typeof pendingOrders>> }>({ orders: [] });

  const loadPending = useCallback(async () => {
    if (uid) setSaved({ uid, orders: await pendingOrders(uid) });
  }, [uid]);

  const sync = useCallback(async (retry = false) => {
    if (!uid || running.current || AppState.currentState !== "active") return;
    running.current = true;
    setWorking(true);
    try {
      await syncPosChanges(uid, retry);
      await loadPending();
      setError(false);
    } catch {
      setError(true);
    } finally {
      setWorking(false);
      running.current = false;
    }
  }, [uid, loadPending]);

  useEffect(() => {
    const update = () => {
      if (!shouldUseLocalData()) void sync();
    };
    const stopNetwork = watchConnectivity(update);
    const stopQueue = watchPending(() => { void loadPending().catch(() => setError(true)); });
    const state = AppState.addEventListener("change", value => { if (value === "active") update(); });
    const interval = setInterval(update, 10_000);
    void loadPending().catch(() => setError(true));
    update();
    return () => {
      clearInterval(interval);
      state.remove();
      stopNetwork();
      stopQueue();
    };
  }, [loadPending, sync]);

  useEffect(() => {
    if (wasOffline.current && !offline && uid) void refreshMember();
    wasOffline.current = offline;
    if (offline) warmed.current = null;
  }, [offline, uid, refreshMember]);

  useEffect(() => {
    if (!uid || !businessId || offline) return;
    const key = `${uid}/${businessId}`;
    if (warmed.current === key) return;
    warmed.current = key;
    void Promise.allSettled([
      ...(canViewMenu ? [getFreshMenuCategories(businessId), getFreshMenuItems(businessId)] : []),
      ...(canViewOrders ? [
        getBusinessOrders(businessId), getCafeTables(businessId),
        getCheckoutOrders(businessId), getOrdersPage({ businessId, kind: "active" }),
      ] : []),
    ]);
  }, [uid, businessId, offline, canViewMenu, canViewOrders]);

  if (!uid) return offline ? (
    <SafeAreaView edges={["bottom", "left", "right"]} style={styles.banner}>
      <View style={styles.status}>
        <Text accessibilityLiveRegion="polite" style={styles.detail}>You’re offline. Reconnect to sign in.</Text>
      </View>
    </SafeAreaView>
  ) : null;

  const orders = saved.uid === uid ? saved.orders : [];
  const attention = orders.some(order => order.problem) || error;
  if (!offline && !orders.length && !attention && !visible) return null;

  const title = offline ? "Working offline" : attention ? "Sync needs attention" : working ? "Syncing orders…" : "Orders waiting to sync";
  const detail = orders.length
    ? `${orders.length} ${orders.length === 1 ? "order saved" : "orders saved"} on this device`
    : "Use your saved menu to create and print bills";
  return <>
    {(offline || orders.length > 0 || attention) && <SafeAreaView edges={["bottom", "left", "right"]} style={styles.banner}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}. View sync details`} onPress={() => setVisible(true)} style={styles.status}>
        <View style={styles.copy}>
          <Text style={styles.title} accessibilityLiveRegion="polite">{title}</Text>
          <Text style={styles.detail}>{detail}</Text>
        </View>
        <Text style={styles.action}>Details ›</Text>
      </Pressable>
    </SafeAreaView>}
    <Modal visible={visible} animationType={reduced ? "fade" : "slide"} onRequestClose={() => setVisible(false)}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.status}>
          <Text accessibilityRole="header" style={styles.heading}>Register sync</Text>
          <Pressable accessibilityRole="button" onPress={() => setVisible(false)} hitSlop={12}><Text style={styles.action}>Done</Text></Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <Text style={styles.detail}>{offline
            ? "Create orders and print bills using the menu saved on this device. Sync resumes when you reconnect and open the app."
            : "Saved changes sync automatically. If an order needs attention, review it with your manager before taking payment again."}</Text>
          {error && <Text style={styles.detail}>The register couldn’t access its local sync queue. Try again.</Text>}
          {!orders.length && !error && <Text style={styles.title}>No orders waiting to sync</Text>}
          {orders.map(order => (
            <View key={`${order.businessId}/${order.id}`} style={styles.order}>
              <Text style={styles.title}>{order.number ? `Order #${order.number}` : `Order ${order.id}`}</Text>
              <Text style={styles.detail}>{order.problem ?? "Saved on this device · Waiting to sync"}</Text>
              {order.businessId === businessId && <Pressable accessibilityRole="button" onPress={() => {
                setVisible(false);
                router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: order.id } });
              }}><Text style={styles.action}>View order</Text></Pressable>}
            </View>
          ))}
        </ScrollView>
        {!offline && (orders.length > 0 || error) && <Pressable accessibilityRole="button" disabled={working} style={styles.retry} onPress={() => void sync(true)}>
          <Text style={styles.title}>{working ? "Syncing…" : "Retry sync"}</Text>
        </Pressable>}
      </SafeAreaView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  banner: { backgroundColor: appearance.surface, borderTopColor: appearance.border, borderTopWidth: 1 },
  status: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, paddingHorizontal: 16, paddingVertical: 9 },
  copy: { flex: 1, gap: 2 },
  title: { color: appearance.text, fontSize: fontSize.detail, fontWeight: "700" },
  detail: { color: appearance.muted, fontSize: fontSize.detail, lineHeight: 20 },
  action: { color: appearance.accent, fontWeight: "700", paddingVertical: 5 },
  sheet: { flex: 1, backgroundColor: appearance.background },
  heading: { color: appearance.text, fontSize: fontSize.section, fontWeight: "700" },
  list: { padding: 16, gap: 16 },
  order: { backgroundColor: appearance.surface, padding: 14, borderRadius: radius.control, gap: 6 },
  retry: { alignItems: "center", margin: 16, padding: 14, backgroundColor: appearance.surfaceRaised, borderRadius: radius.control },
});
