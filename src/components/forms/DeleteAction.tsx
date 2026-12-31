import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { appearance, radius, space, fontSize } from '@/src/constants/appearance';
import { FormButton, writeError } from './EditorForm';

function TrashIcon({ size = 18 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={appearance.error} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5" />
  </Svg>;
}

/** A cross-platform confirmation, with errors kept visible for retry. */
export function DeleteAction({ label, name, detail, onDelete, onDeleted, iconOnly = false }: {
  iconOnly?: boolean; label: string; name: string; detail: string; onDelete: () => Promise<void>; onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  function close() { if (!busy.current) setOpen(false); }
  async function remove() {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError('');
    try { await onDelete(); setOpen(false); onDeleted(); }
    catch (cause) { setError(writeError(cause)); }
    finally { busy.current = false; setSaving(false); }
  }
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${name}`} onPress={event => {
      event.stopPropagation(); setError(''); setOpen(true);
    }} style={({ pressed }) => [styles.trigger, iconOnly && styles.iconOnly, pressed && styles.triggerPressed]}>
      <TrashIcon />{!iconOnly && <Text style={styles.triggerLabel}>{label}</Text>}
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <ScrollView contentContainerStyle={styles.dialogContent} bounces={false}>
            <Text accessibilityRole="header" style={styles.title}>{label}?</Text>
            <View style={styles.item}><Text style={styles.itemName}>{name}</Text></View>
            <Text style={styles.detail}>{detail}</Text>
            <Text style={styles.history}>Existing orders and receipts will be kept.</Text>
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: saving, busy: saving }}
              disabled={saving} onPress={() => { void remove(); }}
              style={({ pressed }) => [styles.confirm, (pressed || saving) && { opacity: 0.65 }]}>
              {saving && <ActivityIndicator size="small" color={appearance.onAccent} />}
              <Text style={styles.confirmLabel}>{saving ? 'Deleting…' : label}</Text>
            </Pressable>
            <FormButton label="Keep it" onPress={close} secondary disabled={saving} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, minHeight: 44, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: radius.control, borderWidth: 1, borderColor: appearance.error, backgroundColor: appearance.errorSurface,
  },
  iconOnly: { width: 44, paddingHorizontal: 0, flexShrink: 0, alignSelf: 'center', borderWidth: 0, backgroundColor: 'transparent' },
  triggerPressed: { backgroundColor: appearance.errorSurface, borderColor: appearance.error, opacity: 0.85 },
  triggerLabel: { color: appearance.error, fontSize: fontSize.caption, fontWeight: '600', letterSpacing: 0.2 },
  overlay: { flex: 1, backgroundColor: appearance.scrim, justifyContent: 'center', padding: 24 },
  dialog: {
    width: '100%', maxWidth: 420, maxHeight: '90%', alignSelf: 'center',
    backgroundColor: appearance.surface, borderColor: appearance.border, borderWidth: 1, borderRadius: radius.sheet,
  },
  dialogContent: { padding: 24, gap: 14 },
  title: { color: appearance.text, fontFamily: appearance.displayFont, fontSize: fontSize.title, textAlign: 'center' },
  item: { paddingVertical: space.xs },
  itemName: { color: appearance.text, fontSize: fontSize.body, fontWeight: '600', textAlign: 'center' },
  detail: { color: appearance.text, lineHeight: 22, textAlign: 'center' },
  history: { color: appearance.muted, fontSize: fontSize.caption, lineHeight: 20, textAlign: 'center', marginBottom: 6 },
  error: { color: appearance.error, lineHeight: 20 },
  confirm: {
    minHeight: 50, borderRadius: radius.control, padding: 14, backgroundColor: appearance.danger,
    borderWidth: 1, borderColor: appearance.error, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  confirmLabel: { color: appearance.onAccent, fontWeight: '700', fontSize: fontSize.detail, textAlign: 'center' },
});
