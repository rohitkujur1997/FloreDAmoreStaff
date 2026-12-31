import type { ReactNode } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { controls, layout, space, textStyles } from "@/src/constants/appearance";
import { StaffIcon } from "./navigation/StaffNavigation";

export function BackButton({ onPress, disabled }: { onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace("/dashboard")))}
      style={({ pressed }) => [styles.back, (disabled || pressed) && controls.pressed]}
    >
      <StaffIcon name="back" size={22} />
    </Pressable>
  );
}

export function WorkspaceHeader({
  title,
  subtitle,
  action,
  onBack,
  backDisabled,
  root = false,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  onBack?: () => void;
  backDisabled?: boolean;
  root?: boolean;
}) {
  return (
    <View style={styles.header}>
      {!root && <BackButton onPress={onBack} disabled={backDisabled} />}
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={textStyles.title}>
          {title}
        </Text>
        {!!subtitle && <Text style={textStyles.detail}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingVertical: space.lg, gap: space.sm },
  heading: { flex: 1, gap: space.xs, minHeight: layout.target, justifyContent: "center" },
  back: {
    width: layout.target,
    height: layout.target,
    marginLeft: -space.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
