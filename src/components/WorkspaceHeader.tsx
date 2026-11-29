import type { ReactNode } from "react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { appearance } from "@/src/constants/appearance";

export function WorkspaceHeader({ title, subtitle, action, onBack }: { title: string; subtitle?: string; action?: ReactNode; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.leading}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={onBack ?? (() => router.canGoBack() ? router.back() : router.replace("/dashboard"))}
          style={styles.back}
        >
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
      </View>
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      <View style={styles.leading}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingVertical: 14, gap: 8 },
  leading: { width: 44 },
  back: {
    width: 44, height: 44, alignItems: "center", justifyContent: "center",
    backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border, borderRadius: 12,
  },
  arrow: { color: appearance.gold, fontSize: 28, lineHeight: 32 },
  center: { flex: 1, alignItems: "center" },
  title: { color: appearance.cream, fontSize: 30, fontFamily: appearance.displayFont, textAlign: "center" },
  subtitle: { color: appearance.muted, fontSize: 13, marginTop: 4, textAlign: "center" },
});
