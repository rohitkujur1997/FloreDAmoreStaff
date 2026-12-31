import { useReducedMotion } from "react-native-reanimated";
import { appearance, controls, layout, space, textStyles, fontSize } from "@/src/constants/appearance";
import type { PropsWithChildren } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function EditorForm({
  title,
  saving,
  error,
  onClose,
  onSave,
  children,
}: PropsWithChildren<{
  title: string;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: () => void;
}>) {
  const reduced = useReducedMotion();
  return (
    <Modal
      animationType={reduced ? "fade" : "slide"}
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: appearance.background }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: space.gutter,
              gap: space.lg,
              width: "100%",
              maxWidth: layout.form,
              alignSelf: "center",
            }}
          >
            <Text accessibilityRole="header" style={textStyles.title}>
              {title}
            </Text>
            {children}
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: appearance.error }}>
                {error}
              </Text>
            )}
            <FormButton label={saving ? "Saving…" : "Save"} onPress={onSave} disabled={saving} />
            {saving && <ActivityIndicator color={appearance.accent} />}
            <FormButton label="Cancel" onPress={onClose} disabled={saving} secondary />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={formStyles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={appearance.muted}
        style={formStyles.input}
        {...props}
      />
    </View>
  );
}
export function FormButton({
  label,
  onPress,
  disabled,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        formStyles.button,
        secondary && { backgroundColor: appearance.surface },
        disabled && { backgroundColor: appearance.surfaceRaised },
        pressed && controls.pressed,
      ]}
    >
      <Text style={[controls.primaryText, secondary && { color: appearance.accent }, disabled && { color: appearance.muted }]}>{label}</Text>
    </Pressable>
  );
}
export function writeError(error: unknown) {
  if (typeof error === "object" && error && "code" in error && error.code === "permission-denied")
    return "Your account cannot save this change. Ask the owner to check your role and access permissions.";
  return error instanceof Error ? error.message : "Unable to save. Please try again.";
}
const formStyles = StyleSheet.create({
  label: { color: appearance.text, fontSize: fontSize.detail, fontWeight: "600" },
  input: controls.field,
  button: controls.primary,
});
