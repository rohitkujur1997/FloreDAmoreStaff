import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import PermissionGuard from "@/src/components/PermissionGuard";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance, controls, space, textStyles } from "@/src/constants/appearance";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useRole } from "@/src/features/members/useRole";
import { getCheckoutOrders } from "@/src/features/orders/order.service";
import type { CafeOrder } from "@/src/features/orders/order.types";
import { OrderRow } from "@/src/features/orders/OrderRow";

function BillingContent() {
  const { businessId } = useRole();
  const [orders, setOrders] = useState<CafeOrder[]>();
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  useFocusEffect(
    useCallback(() => {
      if (!businessId) return;
      let active = true;
      setLoading(true);
      setFailed(false);
      void getCheckoutOrders(businessId)
        .then((rows) => {
          if (active) setOrders(rows);
        })
        .catch(() => {
          if (active) setFailed(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [businessId, refresh]),
  );
  const reload = () => setRefresh((value) => value + 1);
  return (
    <SafeAreaView
      edges={{ top: true, left: true, right: true, bottom: true }}
      style={[controls.page, { paddingHorizontal: space.gutter }]}
    >
      <WorkspaceHeader root title="Checkout" subtitle="Awaiting payment" />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: space.section }}
        refreshControl={
          <RefreshControl refreshing={loading && !!orders} onRefresh={reload} tintColor={appearance.accent} />
        }
      >
        {failed ? (
          <>
            <Text accessibilityRole="alert" style={textStyles.body}>
              Couldn’t load bills for this branch.
            </Text>
            <Pressable
              accessibilityRole="button"
              style={[controls.primary, { marginTop: space.lg }]}
              onPress={reload}
            >
              <Text style={controls.primaryText}>Try again</Text>
            </Pressable>
          </>
        ) : !orders ? (
          <ActivityIndicator color={appearance.accent} />
        ) : orders.length === 0 ? (
          <>
            <Text style={textStyles.section}>No outstanding bills</Text>
            <Text style={textStyles.detail}>Orders appear here when they’re ready for payment.</Text>
          </>
        ) : (
          orders.map((order) => <OrderRow key={order.id} order={order} checkout />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function BillingScreen() {
  return (
    <PermissionGuard permission={PERMISSIONS.VIEW_BILLS}>
      <BillingContent />
    </PermissionGuard>
  );
}
