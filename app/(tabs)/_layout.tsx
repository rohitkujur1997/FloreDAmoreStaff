import { Redirect, usePathname } from "expo-router";
import { tabs } from "@/src/components/navigation/tabs";
import { StaffAccess } from "@/src/components/navigation/StaffAccess";
import { StaffTabs } from "@/src/components/navigation/StaffTabs";
import { useRole } from "@/src/features/members/useRole";

export default function TabLayout() {
  return (
    <StaffAccess>
      <AuthorizedTabs />
    </StaffAccess>
  );
}

function AuthorizedTabs() {
  const pathname = usePathname();
  const { businessId, hasPermission } = useRole();
  const active = tabs.find((tab) => pathname === `/${tab.name}`);
  if (active?.permission && !hasPermission(active.permission)) return <Redirect href="/access-denied" />;
  return <StaffTabs key={businessId} />;
}
