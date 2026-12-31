import { NativeTabs } from "expo-router/unstable-native-tabs";
import { Platform } from "react-native";
import { appearance } from "@/src/constants/appearance";
import { useRole } from "@/src/features/members/useRole";
import { tabs } from "./tabs";

export function StaffTabs() {
  const { hasPermission } = useRole();
  return (
    <NativeTabs
      backBehavior="history"
      tintColor={appearance.accent}
      iconColor={{ default: appearance.muted, selected: appearance.accent }}
      labelStyle={{ default: { color: appearance.muted }, selected: { color: appearance.accent } }}
      backgroundColor={Platform.OS === "android" ? appearance.background : undefined}
      indicatorColor={appearance.surfaceRaised}
      labelVisibilityMode="labeled"
    >
      {tabs.map((tab) => (
        <NativeTabs.Trigger
          key={tab.name}
          name={tab.name}
          // The three list tabs have fixed headers before their scrollers.
          disableAutomaticContentInsets={tab.name !== "dashboard" && tab.name !== "profile"}
          hidden={!!tab.permission && !hasPermission(tab.permission)}
          contentStyle={{ backgroundColor: appearance.background }}
        >
          <NativeTabs.Trigger.Icon sf={{ default: tab.sf, selected: `${tab.sf}.fill` }} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
