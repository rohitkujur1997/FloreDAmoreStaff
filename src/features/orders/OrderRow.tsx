import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { appearance, controls, space, textStyles, fontSize } from "@/src/constants/appearance";
import type { CafeOrder } from "./order.types";
import { formatOrderStatus } from "./order.utils";

export function OrderRow({ order, checkout = false }: { order: CafeOrder; checkout?: boolean }) {
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const date = order.paidAt ?? order.createdAt;
  const time = date
    ?.toDate()
    .toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: order.id } })}
      style={({ pressed }) => [styles.row, pressed && controls.pressed]}
    >
      <View style={styles.line}>
        <Text style={styles.title}>
          #{order.orderNumber}
          {order.tableName ? ` · ${order.tableName}` : ""}
        </Text>
        <Text style={textStyles.amount}>₹{order.grandTotal.toFixed(2)}</Text>
      </View>
      <View style={styles.line}>
        <Text style={textStyles.detail}>
          {count} {count === 1 ? "item" : "items"}
          {order.type === "takeaway" ? " · Takeaway" : ""}
        </Text>
        {!checkout && (
          <Text style={[textStyles.detail, order.status === "paid" && styles.paid]}>
            {formatOrderStatus(order.status)}
          </Text>
        )}
      </View>
      {time && <Text style={styles.time}>{time}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { ...controls.divider, paddingVertical: space.lg, gap: space.xs },
  line: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: space.sm,
  },
  title: { color: appearance.text, fontSize: fontSize.item, fontWeight: "600", flexShrink: 1 },
  time: { ...textStyles.detail, fontSize: fontSize.caption },
  paid: { color: appearance.success },
});
