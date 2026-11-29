import { appearance } from '@/src/constants/appearance';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function EditorForm({ title, saving, error, onClose, onSave, children }: PropsWithChildren<{ title: string; saving: boolean; error: string; onClose: () => void; onSave: () => void }>) {
  return <Modal animationType="slide" onRequestClose={() => { if (!saving) onClose(); }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: appearance.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, gap: 18 }}>
          <Text style={{ color: appearance.cream, fontSize: 30, fontFamily: appearance.displayFont, fontWeight: '400' }}>{title}</Text>
          {children}
          {!!error && <Text accessibilityRole="alert" style={{ color: '#FFB4AB' }}>{error}</Text>}
          <FormButton label={saving ? 'Saving…' : 'Save'} onPress={onSave} disabled={saving} />
          {saving && <ActivityIndicator color={appearance.gold} />}
          <FormButton label="Cancel" onPress={onClose} disabled={saving} secondary />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={{ gap: 8 }}><Text style={formStyles.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor="#82968A" style={formStyles.input} {...props} /></View>;
}
export function FormButton({ label, onPress, disabled, secondary = false }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} onPress={onPress} disabled={disabled} style={({ pressed }) => [formStyles.button, secondary && { backgroundColor: appearance.surface }, (disabled || pressed) && { opacity: 0.55 }]}><Text style={{ color: secondary ? appearance.gold : appearance.background, fontWeight: '700', textAlign: 'center' }}>{label}</Text></Pressable>;
}
export function writeError(error: unknown) {
  if (typeof error === 'object' && error && 'code' in error && error.code === 'permission-denied') return 'Your account cannot save this change. Ask the owner to check your role and access permissions.';
  return error instanceof Error ? error.message : 'Unable to save. Please try again.';
}
const formStyles = StyleSheet.create({
  label: { color: appearance.cream, fontSize: 15, fontWeight: '600' },
  input: { color: appearance.cream, backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border, borderRadius: 12, padding: 14, fontSize: 16, minHeight: 48 },
  button: { backgroundColor: appearance.gold, borderRadius: 12, padding: 14, minHeight: 48, justifyContent: 'center' },
});
