import { useOffline } from "@/src/features/offline/useOffline";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { appearance, controls, layout, space, textStyles, fontSize } from "@/src/constants/appearance";
import { getTodayTotals } from "./today-totals";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function TodayTotalsCard({
  branchId,
  showOrders,
  showSales,
}: {
  branchId: string;
  showOrders: boolean;
  showSales: boolean;
}) {
  const offline = useOffline();
  const [totals, setTotals] = useState<Awaited<ReturnType<typeof getTodayTotals>>>();
  const [refresh, setRefresh] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setTotals(undefined);
      void getTodayTotals(branchId, { orders: showOrders, sales: showSales }).then((result) => {
        if (active) setTotals(result);
      });
      return () => {
        active = false;
      };
    }, [branchId, showOrders, showSales, refresh, offline]),
  );

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          Today
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh today's totals"
          onPress={() => setRefresh((value) => value + 1)}
          style={styles.refresh}
        >
          <Text style={styles.link}>{totals?.failed ? "Retry" : "Refresh"}</Text>
        </Pressable>
      </View>
      <View style={styles.metrics}>
        {showSales && (
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Sales</Text>
            <Text style={styles.value}>
              {totals?.sales !== undefined ? rupees.format(totals.sales) : "—"}
            </Text>
          </View>
        )}
        {showOrders && (
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Orders</Text>
            <Text style={styles.value}>
              {totals?.orders !== undefined ? totals.orders.toLocaleString("en-IN") : "—"}
            </Text>
          </View>
        )}
      </View>
      {totals?.local && (
        <Text style={styles.label}>Based on recent orders and sales saved on this device.</Text>
      )}
      {totals?.failed && (
        <Text accessibilityRole="alert" style={styles.label}>
          Some totals are unavailable.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...controls.divider, paddingVertical: space.lg, gap: space.sm },
  heading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: textStyles.section,
  refresh: { minHeight: layout.target, justifyContent: "center" },
  link: { color: appearance.accent, fontWeight: "600" },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  metric: { flexGrow: 1, flexBasis: "44%", gap: space.xs },
  label: textStyles.detail,
  metricLabel: textStyles.detail,
  value: { ...textStyles.amount, fontSize: fontSize.section, color: appearance.text },
});
