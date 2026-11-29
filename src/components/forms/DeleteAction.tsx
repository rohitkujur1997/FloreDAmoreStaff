import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { appearance } from '@/src/constants/appearance';
import { FormButton, writeError } from './EditorForm';

function TrashIcon({ size = 18 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#E8AAA0" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
            <View style={styles.iconBadge}><TrashIcon size={28} /></View>
            <Text style={styles.eyebrow}>MANAGE YOUR CAFÉ</Text>
            <Text accessibilityRole="header" style={styles.title}>{label}?</Text>
            <View style={styles.item}><Text style={styles.itemName}>{name}</Text></View>
            <Text style={styles.detail}>{detail}</Text>
            <Text style={styles.history}>Existing orders and receipts will be kept.</Text>
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: saving, busy: saving }}
              disabled={saving} onPress={() => { void remove(); }}
              style={({ pressed }) => [styles.confirm, (pressed || saving) && { opacity: 0.65 }]}>
              {saving && <ActivityIndicator size="small" color="#FFF6F2" />}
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
    borderRadius: 12, borderWidth: 1, borderColor: '#67463E', backgroundColor: '#2B2921',
  },
  iconOnly: { width: 44, paddingHorizontal: 0, flexShrink: 0, alignSelf: 'center', borderWidth: 0, backgroundColor: 'transparent' },
  triggerPressed: { backgroundColor: '#423029', borderColor: '#E8AAA0', opacity: 0.85 },
  triggerLabel: { color: '#E8AAA0', fontSize: 12, fontWeight: '600', letterSpacing: 0.2 },
  overlay: { flex: 1, backgroundColor: 'rgba(2,12,7,0.8)', justifyContent: 'center', padding: 24 },
  dialog: {
    width: '100%', maxWidth: 420, maxHeight: '90%', alignSelf: 'center',
    backgroundColor: appearance.surface, borderColor: appearance.border, borderWidth: 1, borderRadius: 28,
    shadowColor: '#000000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.25, shadowRadius: 24, elevation: 12,
  },
  dialogContent: { padding: 24, gap: 14 },
  iconBadge: {
    alignSelf: 'center', width: 64, height: 64, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, borderWidth: 1, borderColor: '#67463E', backgroundColor: '#2B2921', marginBottom: 6,
  },
  eyebrow: { color: appearance.muted, fontSize: 10, letterSpacing: 2, fontWeight: '600', textAlign: 'center' },
  title: { color: appearance.cream, fontFamily: appearance.displayFont, fontSize: 28, textAlign: 'center' },
  item: { padding: 14, borderRadius: 12, backgroundColor: appearance.background, borderWidth: 1, borderColor: appearance.border },
  itemName: { color: appearance.cream, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  detail: { color: appearance.cream, lineHeight: 22, textAlign: 'center' },
  history: { color: appearance.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginBottom: 6 },
  error: { color: '#FFB4AB', lineHeight: 20 },
  confirm: {
    minHeight: 50, borderRadius: 14, padding: 14, backgroundColor: '#923E35',
    borderWidth: 1, borderColor: '#B56456', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  confirmLabel: { color: '#FFF6F2', fontWeight: '700', fontSize: 15, textAlign: 'center' },
});
