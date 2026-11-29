import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { appearance } from '@/src/constants/appearance';
import { useRole } from '@/src/features/members/useRole';
import { BluetoothPrinterSetup } from './BluetoothPrinterSetup';
import { loadPrinterSettings, savePrinterSettings, type ReceiptPrinterSettings } from './printer.service';

export function PrinterSettingsCard() {
  const { businessId } = useRole();
  const [settings, setSettings] = useState<ReceiptPrinterSettings>({ paperWidth: 58 });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true; setReady(false); setMessage(''); setError('');
    if (businessId) loadPrinterSettings(businessId).then(value => { if (active) setSettings(value); })
      .catch(() => { if (active) setError('Could not load printer settings.'); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [businessId]);
  async function update(value: ReceiptPrinterSettings) {
    if (!businessId) throw new Error('Select a branch first.');
    await savePrinterSettings(businessId, value); setSettings(value);
  }
  async function run(action: () => Promise<string>) {
    if (lock.current || !ready) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try { setMessage(await action()); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Printer setup failed. Please retry.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <View style={{ backgroundColor: appearance.surface, padding: 18, borderRadius: 16, gap: 14, borderWidth: 1, borderColor: appearance.border }}>
    <Text style={{ color: appearance.muted, lineHeight: 20 }}>Printer settings are saved on this device for the selected branch. Use 58 mm for your Table 2-inch printer.</Text>
    <View style={{ flexDirection: 'row', gap: 12 }}>{([58, 80] as const).map(width => <Pressable key={width} accessibilityRole="radio" accessibilityState={{ checked: settings.paperWidth === width, disabled: busy || !ready }} disabled={busy || !ready} onPress={() => { void run(async () => { await update({ ...settings, paperWidth: width }); return `${width} mm paper selected.`; }); }} style={{ padding: 14, minHeight: 44, borderRadius: 12, backgroundColor: settings.paperWidth === width ? appearance.gold : appearance.background }}><Text style={{ color: settings.paperWidth === width ? appearance.background : appearance.cream }}>{width} mm</Text></Pressable>)}</View>
    <BluetoothPrinterSetup settings={settings} update={update} busy={busy || !ready} run={run} />
    {!!error && <Text accessibilityRole="alert" style={{ color: '#FFB4AB', lineHeight: 21 }}>{error}</Text>}
    {!!message && <Text accessibilityLiveRegion="polite" style={{ color: appearance.muted, lineHeight: 21 }}>{message}</Text>}
    {busy && <Text style={{ color: appearance.gold }}>Please wait…</Text>}
  </View>;
}
