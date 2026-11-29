import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance } from '@/src/constants/appearance';
import {
  useCallback,
  useState,
} from "react";

import {
    router,
    useFocusEffect,
} from "expo-router";

import {
    Pressable,
    StyleSheet,
    Text,
    View, ScrollView, ActivityIndicator, RefreshControl,
} from "react-native";

import {
    SafeAreaView,
} from "react-native-safe-area-context";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
    PERMISSIONS,
} from "@/src/constants/permissions";
import { useRole } from "@/src/features/members/useRole";
import { getCheckoutOrders } from "@/src/features/orders/order.service";
import type { CafeOrder } from "@/src/features/orders/order.types";

function BillingContent() {
  const { businessId } = useRole();
  const [orders, setOrders] = useState<CafeOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    if (!businessId) return;
    try { setOrders(await getCheckoutOrders(businessId)); }
    finally { setLoading(false); setRefreshing(false); }
  }, [businessId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={styles.screen}
    >
      <WorkspaceHeader title="Checkout" subtitle="Orders awaiting payment" />
      {loading ? <View style={styles.center}><ActivityIndicator color={appearance.gold} /></View> : <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={appearance.gold} />} contentContainerStyle={styles.list}>
        {orders.length === 0 ? <View style={styles.card}><Text style={styles.cardTitle}>Nothing to check out</Text><Text style={styles.cardText}>Orders appear here when they’re ready for payment.</Text></View> : orders.map(order => <Pressable key={order.id} onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: order.id } })} style={styles.card}>
          <Text style={styles.cardTitle}>Order #{order.orderNumber}{order.tableName ? ` · ${order.tableName}` : ""}</Text><Text style={styles.cardText}>{order.items.reduce((total, item) => total + item.quantity, 0)} items · Payment pending</Text><Text style={styles.total}>₹{order.grandTotal.toFixed(2)}</Text>
        </Pressable>)}
      </ScrollView>}
    </SafeAreaView>
  );
}

export default function BillingScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_BILLS
      }
    >
      <BillingContent />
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

    list: { gap: 10, paddingTop: 6, paddingBottom: 20 },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    total: { color: appearance.gold, fontSize: 17, fontWeight: "800", marginTop: 12 },

    card: {
      padding: 16,

      borderRadius: 14,

      backgroundColor:
        appearance.surface,

      borderWidth: 1,

      borderColor:
        appearance.border,
    },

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

      lineHeight: 21,
    },
  });
