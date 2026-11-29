import { StaffIcon, type IconName } from "@/src/components/navigation/StaffNavigation";
import { StaffPage, StaffRow, ui } from "@/src/components/StaffPage";
import { appearance } from "@/src/constants/appearance";
import { dashboardActions } from "@/src/constants/dashboard-actions";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";
import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

const serviceLinks: { title: string; icon: IconName }[] = [
  { title: "Orders", icon: "orders" },
  { title: "Menu", icon: "menu" },
  { title: "Checkout", icon: "checkout" },
];

export default function DashboardScreen() {
  const { member, hasPermission } = useRole();
  const { branch } = useBranch();
  if (!member) return null;

  const actions = dashboardActions.filter(action => hasPermission(action.permission));
  const service = serviceLinks.flatMap(({ title, icon }) =>
    actions.filter(action => action.title === title).map(action => ({ ...action, icon })),
  );
  const management = actions.filter(action => !serviceLinks.some(link => link.title === action.title));
  const canCreateOrder = [PERMISSIONS.VIEW_ORDERS, PERMISSIONS.CREATE_ORDER, PERMISSIONS.UPDATE_ORDER].every(hasPermission);

  return (
    <StaffPage title="Home">
      <StaffRow title={branch?.name ?? "Flore D’Amore"} description="Switch branch" onPress={() => router.push("/branches")} />
      {canCreateOrder && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]/add-items", params: { orderId: "new" } })}
          style={({ pressed }) => [styles.newOrder, pressed && styles.pressed]}
        >
          <View style={styles.newOrderCopy}>
            <Text style={styles.newOrderTitle}>New order</Text>
            <Text style={styles.newOrderDescription}>Choose dishes to start an order</Text>
          </View>
          <View style={styles.newOrderIcon}><Text style={styles.plus}>+</Text></View>
        </Pressable>
      )}
      {service.length > 0 && (
        <>
          <Text style={ui.section}>Café service</Text>
          <View style={styles.grid}>
            {service.map(action => (
              <Pressable
                accessibilityRole="button"
                key={action.title}
                onPress={() => router.navigate(action.route as Href)}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              >
                <View style={styles.tileTop}>
                  <View style={styles.tileIcon}><StaffIcon name={action.icon} size={21} /></View>
                  <Text style={styles.tileArrow}>›</Text>
                </View>
                <Text style={styles.tileTitle}>{action.title}</Text>
                <Text style={styles.description}>{action.description}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {management.length > 0 && <Text style={ui.section}>Staff tools</Text>}
      {management.map(action => (
        <StaffRow key={action.title} title={action.title} description={action.description} onPress={() => router.push(action.route as Href)} />
      ))}
    </StaffPage>
  );
}

const styles = StyleSheet.create({
  newOrder: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 18, minHeight: 92, borderRadius: 20,
    backgroundColor: appearance.cream, borderWidth: 1, borderColor: appearance.gold,
  },
  newOrderCopy: { flex: 1, gap: 4 },
  newOrderTitle: { color: appearance.background, fontFamily: appearance.displayFont, fontSize: 26 },
  newOrderDescription: { color: appearance.olive, fontSize: 13, lineHeight: 18 },
  newOrderIcon: {
    width: 46, height: 46, alignItems: "center", justifyContent: "center", borderRadius: 15,
    backgroundColor: appearance.background,
  },
  plus: { color: appearance.gold, fontSize: 26, lineHeight: 32 },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 10 },
  tile: {
    flexBasis: "46%", flexGrow: 1, minHeight: 116, justifyContent: "center", padding: 14,
    backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border, borderRadius: 17,
  },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  tileIcon: { width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11, backgroundColor: appearance.background },
  tileArrow: { color: appearance.gold, fontSize: 21 },
  pressed: { opacity: 0.65 },
  tileTitle: { color: appearance.cream, fontSize: 16, fontWeight: "700" },
  description: { color: appearance.muted, fontSize: 13, lineHeight: 18, marginTop: 5 },
});
