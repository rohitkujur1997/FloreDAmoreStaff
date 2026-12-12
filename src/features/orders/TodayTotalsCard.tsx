import { useOffline } from "@/src/features/offline/useOffline";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { appearance } from "@/src/constants/appearance";
import { getTodayTotals } from "./today-totals";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function TodayTotalsCard({ branchId, showOrders, showSales }: {
  branchId: string;
  showOrders: boolean;
  showSales: boolean;
}) {
  const offline = useOffline();
  const [totals, setTotals] = useState<Awaited<ReturnType<typeof getTodayTotals>>>();
  const [refresh, setRefresh] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setTotals(undefined);
    void getTodayTotals(branchId, { orders: showOrders, sales: showSales })
      .then(result => { if (active) setTotals(result); });
    return () => { active = false; };
  }, [branchId, showOrders, showSales, refresh, offline]));

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>Business overview</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh today's totals" onPress={() => setRefresh(value => value + 1)} style={styles.refresh}>
          <Text style={styles.link}>{totals?.failed ? "Retry" : "Refresh"}</Text>
        </Pressable>
      </View>
      <View style={styles.metrics}>
        {showSales && <View style={styles.metric}>
          <Text style={styles.metricLabel}>Today’s sales</Text>
          <Text style={styles.value}>{totals?.sales !== undefined ? rupees.format(totals.sales) : "—"}</Text>
        </View>}
        {showOrders && <View style={styles.metric}>
          <Text style={styles.metricLabel}>Today’s orders</Text>
          <Text style={styles.value}>{totals?.orders !== undefined ? totals.orders.toLocaleString("en-IN") : "—"}</Text>
        </View>}
      </View>
      {totals?.local && <Text style={styles.label}>Based on recent orders and sales saved on this device.</Text>}
      {totals?.failed && <Text accessibilityRole="alert" style={styles.label}>Some totals are unavailable.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: appearance.surface, borderColor: appearance.border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingBottom: 14, marginBottom: 16 },
  heading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: appearance.cream, fontSize: 19, fontFamily: appearance.displayFont },
  refresh: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  link: { color: appearance.gold, fontWeight: "600" },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { flexGrow: 1, flexBasis: 112, alignItems: "center", justifyContent: "center", gap: 6, padding: 12, borderRadius: 12, backgroundColor: appearance.background },
  label: { color: appearance.muted, fontSize: 13 },
  metricLabel: { color: appearance.muted, fontSize: 13, textAlign: "center" },
  value: { textAlign: "center", color: appearance.gold, fontSize: 23, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
