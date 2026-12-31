import { Image } from "expo-image";
import { router, type Href } from "expo-router";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { StaffRow, ui } from "@/src/components/StaffPage";
import {
  appearance,
  controls,
  layout,
  radius,
  space,
  textStyles,
  fontSize,
} from "@/src/constants/appearance";
import { dashboardActions } from "@/src/constants/dashboard-actions";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";
import { useOffline } from "@/src/features/offline/useOffline";
import { TodayTotalsCard } from "@/src/features/orders/TodayTotalsCard";
import { HomeKotControl, HomePrinterStatus, useHomePrinter } from "@/src/features/printers/HomePrinterCard";

export default function DashboardScreen() {
  const { member, businessId, hasPermission } = useRole();
  const { branch } = useBranch();
  const offline = useOffline();
  if (!member || !businessId) return null;
  const branchName = branch?.name ?? "Flore D’Amore";
  const orders = hasPermission(PERMISSIONS.VIEW_ORDERS);
  const sales = hasPermission(PERMISSIONS.VIEW_BILLS);
  const edit = hasPermission(PERMISSIONS.UPDATE_ORDER);
  const create = orders && edit && hasPermission(PERMISSIONS.CREATE_ORDER);
  const tools = dashboardActions.filter((action) => hasPermission(action.permission));
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={ui.screen}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={ui.container}>
        <View style={styles.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Switch branch. Current branch: ${branchName}`}
            onPress={() => router.push("/branches")}
            style={({ pressed }) => [styles.branch, pressed && controls.pressed]}
          >
            <StaffIcon name="switch-branch" size={20} />
            <Text style={styles.branchName}>{branchName}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push("/settings")}
            style={ui.settings}
          >
            <StaffIcon name="settings" size={22} />
          </Pressable>
        </View>
        <View style={styles.welcome}>
          <View style={styles.copy}>
            <Text accessibilityRole="header" style={styles.greeting}>
              Ciao, {member.name.trim().split(/\s+/)[0]}
            </Text>
            {create && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/(pos)/orders/[orderId]/add-items",
                    params: { orderId: "new" },
                  })
                }
                style={({ pressed }) => [styles.newOrder, pressed && controls.pressed]}
              >
                <StaffIcon name="add" color={appearance.onAccent} size={18} />
                <Text style={styles.action}>New order</Text>
              </Pressable>
            )}
          </View>
          <Image
            source={require("../../assets/images/caffe.webp")}
            style={styles.art}
            contentFit="contain"
            accessible={false}
          />
        </View>
        {(sales || orders) && (
          <>
            <TodayTotalsCard branchId={businessId} showOrders={orders} showSales={sales} />
            <Register key={businessId} branchId={businessId} edit={orders && edit} />
          </>
        )}
        {tools.length > 0 && (
          <Text accessibilityRole="header" style={ui.section}>
            Staff tools
          </Text>
        )}
        {offline && tools.length > 0 && <Text style={ui.muted}>Reconnect to use these tools.</Text>}
        {tools.map((action) => (
          <StaffRow
            key={action.route}
            title={action.title}
            description={action.description}
            onPress={() => {
              if (offline) Alert.alert("Internet connection required", `Reconnect to open ${action.title}.`);
              else router.push(action.route as Href);
            }}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Register({ branchId, edit }: { branchId: string; edit: boolean }) {
  const printerState = useHomePrinter(branchId);
  return (
    <>
      <HomePrinterStatus printerState={printerState} />
      {edit && printerState.supported && <HomeKotControl printerState={printerState} />}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  branch: { flex: 1, minHeight: layout.target, flexDirection: "row", alignItems: "center", gap: space.sm },
  branchName: { ...textStyles.body, fontWeight: "600", flexShrink: 1 },
  welcome: {
    backgroundColor: appearance.cream,
    borderRadius: radius.panel,
    flexDirection: "row",
    padding: space.lg,
    alignItems: "center",
    gap: space.xs,
  },
  copy: { flex: 1, gap: space.lg },
  greeting: textStyles.title,
  art: { width: "43%", aspectRatio: 1, maxWidth: layout.art },
  newOrder: {
    ...controls.primary,
    flexDirection: "row",
    gap: space.xs,
    alignSelf: "flex-start",
    paddingHorizontal: space.md,
  },
  action: { color: appearance.onAccent, flexShrink: 1, fontWeight: "600", fontSize: fontSize.detail },
});
