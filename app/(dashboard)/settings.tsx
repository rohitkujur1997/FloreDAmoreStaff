import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { AccountDeletionCard } from "@/src/features/account/AccountDeletionCard";
import { PrinterSettingsCard } from "@/src/features/printers/PrinterSettingsCard";
import { appearance } from "@/src/constants/appearance";
import { staffReadCache } from "@/src/cache/read-cache";
import { SupportLinks } from "@/src/components/SupportLinks";
import { useState } from "react";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Alert, Pressable, Text, View } from "react-native";
import { StaffPage, ui } from "@/src/components/StaffPage";
import { useAuth } from "@/src/features/auth/useAuth";

export default function SettingsScreen() {
  const { user, resetPassword, logout, isSubmitting } = useAuth();
  const [cleared, setCleared] = useState(false);
  const [message, setMessage] = useState("");
  async function sendReset() {
    if (!user?.email || isSubmitting) return;
    setMessage("");
    try {
      await resetPassword(user.email);
      setMessage("Password reset email sent. Check your inbox.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to send reset email. Please try again.");
    }
  }
  async function signOut() {
    try {
      await logout();
      router.replace("/login");
    } catch {
      Alert.alert("Sign out failed", "Please try again.");
    }
  }
  return (
    <StaffPage title="Settings" back>
      <Text style={ui.section}>Account & security</Text>
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Text style={ui.rowTitle}>Signed in as</Text>
          <Text style={ui.muted}>{user?.email}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting || !user?.email}
        onPress={sendReset}
        style={[ui.row, isSubmitting && { opacity: 0.5 }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={ui.rowTitle}>Reset password</Text>
          <Text style={ui.muted}>Send a reset link to your email address</Text>
        </View>
        <StaffIcon name="next" size={18} color={appearance.muted} />
      </Pressable>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={ui.muted}>
          {message}
        </Text>
      )}
      <Text style={ui.section}>Storage & data</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          staffReadCache.clear();
          setCleared(true);
        }}
        style={ui.row}
      >
        <View style={{ flex: 1 }}>
          <Text style={ui.rowTitle}>Clear cache</Text>
          <Text style={ui.muted}>
            Remove the saved menu for this session. Your account and orders stay unchanged.
          </Text>
        </View>
        <StaffIcon name="next" size={18} color={appearance.muted} />
      </Pressable>
      {cleared && (
        <Text accessibilityLiveRegion="polite" style={ui.muted}>
          Menu cache cleared.
        </Text>
      )}
      <Text style={ui.section}>Receipt printer</Text>
      <PrinterSettingsCard />
      <AccountDeletionCard />
      <SupportLinks />
      <Text style={ui.section}>About</Text>
      <View style={ui.row}>
        <View>
          <Text style={ui.rowTitle}>Flore D’Amore Staff</Text>
          <Text style={ui.muted}>Version {Constants.expoConfig?.version ?? "1.0.0"}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting}
        onPress={signOut}
        style={[
          ui.row,
          {
            justifyContent: "center",
            marginTop: 24,
            borderColor: appearance.accent,
            opacity: isSubmitting ? 0.5 : 1,
          },
        ]}
      >
        <Text style={ui.link}>{isSubmitting ? "Please wait…" : "Sign out"}</Text>
      </Pressable>
    </StaffPage>
  );
}
