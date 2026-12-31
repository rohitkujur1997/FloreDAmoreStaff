import { Tabs } from "expo-router";
import { appearance, fontSize } from "@/src/constants/appearance";
import { useRole } from "@/src/features/members/useRole";
import { StaffIcon } from "./StaffNavigation";
import { tabs } from "./tabs";

export function StaffTabs() {
  const { hasPermission } = useRole();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        animation: "none",
        sceneStyle: { backgroundColor: appearance.background },
        tabBarStyle: {
          backgroundColor: appearance.background,
          borderTopColor: appearance.border,
          height: 68,
          paddingVertical: 8,
        },
        tabBarLabelStyle: { fontSize: fontSize.caption },
        tabBarActiveTintColor: appearance.accent,
        tabBarInactiveTintColor: appearance.muted,
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.label,
            href: tab.permission && !hasPermission(tab.permission) ? null : undefined,
            tabBarIcon: ({ color }) => <StaffIcon name={tab.icon} size={22} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
