import { appearance, space, textStyles } from "@/src/constants/appearance";
import { router } from "expo-router";
import { Text, View } from "react-native";
import { StaffPage, StaffRow, ui } from "@/src/components/StaffPage";
import { ROLE_LABELS } from "@/src/constants/roles";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";

export default function ProfileScreen() {
  const { member, hasPermission } = useRole();
  const { branch } = useBranch();
  if (!member) return null;
  return (
    <StaffPage title="Profile" settings={false}>
      <View style={[ui.card, { gap: space.xs }]}>
        <Text style={textStyles.section}>{member.name}</Text>
        <Text selectable style={[textStyles.detail, { color: appearance.olive }]}>
          {member.email}
        </Text>
        <Text style={ui.eyebrow}>{ROLE_LABELS[member.role]}</Text>
      </View>
      <Text style={ui.section}>Your café</Text>
      <StaffRow title="Switch branch" description={branch?.name} onPress={() => router.push("/branches")} />
      <StaffRow
        title="Settings"
        description="Password, printer and sign out"
        onPress={() => router.push("/settings")}
      />
      {hasPermission(PERMISSIONS.VIEW_MEMBERS) && (
        <StaffRow
          title="Team members"
          description="Your Flore D’Amore team"
          onPress={() => router.push("/members")}
        />
      )}
      {hasPermission(PERMISSIONS.VIEW_REDEMPTIONS) && (
        <StaffRow
          title="Redemption history"
          description="Review customer coupon redemptions"
          onPress={() => router.push("/redemptions")}
        />
      )}
    </StaffPage>
  );
}
