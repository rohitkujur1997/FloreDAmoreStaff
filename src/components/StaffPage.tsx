import {
  appearance,
  controls,
  layout,
  radius,
  space,
  textStyles,
  fontSize,
} from "@/src/constants/appearance";
import { router } from "expo-router";
import type { PropsWithChildren } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRole } from "../features/members/useRole";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { StaffIcon } from "./navigation/StaffNavigation";

export function StaffPage({
  title,
  children,
  back = false,
  settings = true,
  allowWithoutMember = false,
}: PropsWithChildren<{
  title: string;
  back?: boolean;
  settings?: boolean;
  allowWithoutMember?: boolean;
}>) {
  const { member } = useRole();
  if (!member && !allowWithoutMember) return null;
  const tab = !back && !allowWithoutMember;
  return (
    <SafeAreaView edges={tab ? ["top", "left", "right"] : undefined} style={ui.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[ui.container, allowWithoutMember && ui.form]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <WorkspaceHeader
          title={title}
          root={!back}
          subtitle={!member ? "Staff account setup" : undefined}
          action={
            tab &&
            settings && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Settings"
                onPress={() => router.push("/settings")}
                style={ui.settings}
              >
                <StaffIcon name="settings" size={22} />
              </Pressable>
            )
          }
        />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function StaffRow({
  title,
  description,
  onPress,
}: {
  title: string;
  description?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [ui.row, pressed && controls.pressed]}
    >
      <View style={{ flex: 1 }}>
        <Text style={ui.rowTitle}>{title}</Text>
        {!!description && <Text style={ui.muted}>{description}</Text>}
      </View>
      <StaffIcon name="next" size={18} color={appearance.muted} />
    </Pressable>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background },
  container: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.section,
    width: "100%",
    maxWidth: layout.page,
    alignSelf: "center",
  },
  form: { maxWidth: layout.form },
  settings: { width: layout.target, height: layout.target, alignItems: "center", justifyContent: "center" },
  section: { ...textStyles.section, marginTop: space.xl, marginBottom: space.xs },
  row: {
    ...controls.divider,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.lg,
    minHeight: layout.button,
  },
  rowTitle: { ...textStyles.body, fontWeight: "600" },
  muted: { ...textStyles.detail, marginTop: space.xs },
  link: { color: appearance.accent, fontSize: fontSize.body, fontWeight: "600" },
  card: { padding: space.gutter, borderRadius: radius.panel, backgroundColor: appearance.cream },
  eyebrow: { color: appearance.olive, fontSize: fontSize.detail, fontWeight: "600" },
  cardTitle: textStyles.title,
  cardText: { ...textStyles.body, color: appearance.olive, marginTop: space.sm },
});
