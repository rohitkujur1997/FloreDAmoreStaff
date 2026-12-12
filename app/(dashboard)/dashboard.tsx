import { useOffline } from "@/src/features/offline/useOffline";
import { StaffIcon, type IconName } from "@/src/components/navigation/StaffNavigation";
import { StaffPage, StaffRow, ui } from "@/src/components/StaffPage";
import { appearance } from "@/src/constants/appearance";
import { dashboardActions } from "@/src/constants/dashboard-actions";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useBranch } from "@/src/features/branches/useBranch";
import { TodayTotalsCard } from "@/src/features/orders/TodayTotalsCard";
import { HomeKotControl, HomePrinterStatus, useHomePrinter } from "@/src/features/printers/HomePrinterCard";
import { useRole } from "@/src/features/members/useRole";
import { router, type Href } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

const serviceIcons = { Orders: "orders", Checkout: "checkout", Menu: "menu" } satisfies Record<string, IconName>;

function isServiceAction(title: string): title is keyof typeof serviceIcons {
  return Object.hasOwn(serviceIcons, title);
}

export default function DashboardScreen() {
  const { member, businessId, hasPermission } = useRole();
  const { branch } = useBranch();
  const offline = useOffline();
  if (!member) return null;

  const branchName = branch?.name ?? "Flore D’Amore";
  const actions = dashboardActions.filter(action => hasPermission(action.permission));
  return (
    <StaffPage title="Home">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Switch branch. Current branch: ${branchName}`}
        onPress={() => router.push("/branches")}
        style={({ pressed }) => [styles.branch, pressed && styles.pressed]}
      >
        <View style={styles.branchCopy}>
          <Text style={styles.branchLabel}>Current branch</Text>
          <Text style={styles.branchName}>{branchName}</Text>
        </View>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.branchIcon}>
          <StaffIcon name="switch-branch" size={20} />
        </View>
      </Pressable>
      {businessId && <BranchOverview key={businessId} branchId={businessId} actions={actions} />}
      {actions.some(action => !isServiceAction(action.title)) && <Text style={ui.section}>Staff tools</Text>}
      {actions.filter(action => !isServiceAction(action.title)).map(action => (
        <StaffRow key={action.title} title={action.title} description={offline ? "Internet connection required" : action.description} onPress={() => {
          if (offline) Alert.alert("Internet connection required", `Reconnect to open ${action.title}.`);
          else router.push(action.route as Href);
        }} />
      ))}
    </StaffPage>
  );
}

function BranchOverview({ branchId, actions }: { branchId: string; actions: typeof dashboardActions }) {
  const { hasPermission } = useRole();
  const printerState = useHomePrinter(branchId);
  const showOrders = hasPermission(PERMISSIONS.VIEW_ORDERS);
  const showSales = hasPermission(PERMISSIONS.VIEW_BILLS);
  const canEditOrder = hasPermission(PERMISSIONS.UPDATE_ORDER);
  const canCreateOrder = showOrders && canEditOrder && hasPermission(PERMISSIONS.CREATE_ORDER);
  const quickActions = actions.flatMap(action => isServiceAction(action.title) ? [{
    title: action.title,
    icon: serviceIcons[action.title],
    onPress: () => router.navigate(action.route as Href),
  }] : []);

  return (
    <>
      {(showOrders || showSales) && <HomePrinterStatus printerState={printerState} />}
      {(canCreateOrder || quickActions.length > 0) && (
        <View style={styles.quickSection}>
          <Text accessibilityRole="header" style={styles.section}>Quick actions</Text>
          <View style={styles.quickActions}>
            {canCreateOrder && (
              <QuickAction title="New order" onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]/add-items", params: { orderId: "new" } })} />
            )}
            {quickActions.map(action => <QuickAction key={action.title} {...action} />)}
          </View>
        </View>
      )}
      {(showOrders || showSales) && <TodayTotalsCard branchId={branchId} showOrders={showOrders} showSales={showSales} />}
      {showOrders && canEditOrder && printerState.supported && <HomeKotControl printerState={printerState} />}
    </>
  );
}

function QuickAction({ title, icon, onPress }: { title: string; icon?: IconName; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]}>
      <View style={[styles.quickIcon, !icon && styles.accent]}>
        {icon ? <StaffIcon name={icon} size={22} /> : <Text style={styles.plus}>+</Text>}
      </View>
      <Text style={styles.quickTitle}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  branch: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12, paddingHorizontal: 12, paddingVertical: 8, borderColor: appearance.border, borderWidth: 1, borderRadius: 14, backgroundColor: appearance.surface },
  branchCopy: { flex: 1, gap: 3 },
  branchLabel: { color: appearance.muted, fontSize: 12, fontWeight: "600" },
  branchName: { color: appearance.cream, fontSize: 17, fontWeight: "700" },
  branchIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: appearance.background },
  section: { color: appearance.cream, fontSize: 19, fontFamily: appearance.displayFont },
  quickSection: { gap: 10, marginTop: 6, marginBottom: 16 },
  quickActions: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  quickAction: { flexGrow: 1, flexBasis: 70, alignItems: "center", justifyContent: "flex-start", gap: 8, paddingVertical: 6 },
  quickIcon: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: appearance.surfaceRaised },
  accent: { backgroundColor: appearance.gold },
  plus: { color: appearance.background, fontSize: 29, lineHeight: 32 },
  quickTitle: { color: appearance.cream, fontSize: 12, textAlign: "center", fontWeight: "600" },
  pressed: { opacity: 0.65 },
});
