import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BackButton } from "@/src/components/WorkspaceHeader";
import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { appearance, controls, layout, space, textStyles } from "@/src/constants/appearance";

type CameraAccessProps = {
  canAskAgain: boolean;
  request: () => Promise<unknown>;
  onBack?: () => void;
  onManualEntry?: () => void;
};

export function CameraAccess({ canAskAgain, request, onBack, onManualEntry }: CameraAccessProps) {
  const [failed, setFailed] = useState(false);
  const settings = !canAskAgain && Platform.OS !== "web";
  async function allowCamera() {
    setFailed(false);
    try {
      if (settings) await Linking.openSettings();
      else await request();
    } catch {
      setFailed(true);
    }
  }
  return (
    <View style={styles.page}>
      <BackButton onPress={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <StaffIcon name="scan" size={layout.target} />
        <Text accessibilityRole="header" style={styles.title}>Scan coupon</Text>
        <Text style={styles.help}>
          {settings ? "Enable camera access in Settings to scan a customer’s QR code."
            : "Allow camera access to scan a customer’s QR code."}
        </Text>
        <Pressable accessibilityRole="button" onPress={allowCamera}
          style={({ pressed }) => [styles.button, pressed && controls.pressed]}>
          <Text style={controls.primaryText}>{settings ? "Open settings" : "Allow camera"}</Text>
        </Pressable>
        {failed && <Text accessibilityRole="alert" style={styles.help}>
          Check your device’s camera permissions and try again.
        </Text>}
        {onManualEntry && <Pressable accessibilityRole="button" onPress={onManualEntry}
          style={({ pressed }) => [styles.secondary, pressed && controls.pressed]}>
          <Text style={styles.link}>Enter coupon code</Text>
        </Pressable>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { ...controls.page, maxWidth: layout.form, paddingHorizontal: space.gutter, paddingTop: space.sm },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: space.md, paddingBottom: layout.target },
  title: { ...textStyles.title, textAlign: "center" },
  help: { ...textStyles.body, color: appearance.muted, textAlign: "center" },
  button: { ...controls.primary, alignSelf: "stretch", marginTop: space.md },
  secondary: { ...controls.primary, alignSelf: "stretch", backgroundColor: appearance.surface },
  link: { ...controls.primaryText, color: appearance.accent },
});
