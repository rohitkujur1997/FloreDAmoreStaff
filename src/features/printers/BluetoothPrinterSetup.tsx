import { useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { appearance } from '@/src/constants/appearance';
import { FormButton } from '@/src/components/forms/EditorForm';
import { listPairedPrinters, openBluetoothSettings, type PairedPrinter } from './bluetooth-printer';
import { testBluetoothPrinter, type ReceiptPrinterSettings } from './printer.service';

export function BluetoothPrinterSetup({ settings, update, busy, run }: {
  settings: ReceiptPrinterSettings; update: (settings: ReceiptPrinterSettings) => Promise<void>; busy: boolean;
  run: (action: () => Promise<string>) => Promise<void>;
}) {
  const [devices, setDevices] = useState<PairedPrinter[] | null>(null);
  const text = { color: appearance.muted, fontSize: 13, lineHeight: 20 };
  if (Platform.OS !== 'android') return <Text style={text}>Table / Vyapar 2-inch: direct iPhone Bluetooth support is not confirmed by the published specifications. Use an Android device for the Bluetooth connection, or share a PDF from this device. AirPrint requires a compatible printer or print server.</Text>;
  return <View style={{ gap: 12 }}>
    <Text style={{ color: appearance.cream, fontWeight: '700' }}>Table / Vyapar · Bluetooth printer</Text>
    <Text style={text}>Pair the printer in Android settings, then refresh this list. Select the printer name—not a speaker or headset. Close Vyapar and other apps connected to the printer before printing.</Text>
    <FormButton label="Open Bluetooth settings" secondary disabled={busy} onPress={() => { void run(async () => { await openBluetoothSettings(); return 'Pair your printer, return here, then refresh paired devices.'; }); }} />
    <FormButton label="Refresh paired devices" secondary disabled={busy} onPress={() => { void run(async () => { const found = await listPairedPrinters(); setDevices(found); return found.length ? 'Choose your printer below, then run a test print.' : 'No paired devices found. Pair the printer in Android Bluetooth settings first.'; }); }} />
    {devices?.map(device => <Pressable key={device.address} accessibilityRole="radio" accessibilityState={{ checked: settings.bluetoothAddress === device.address && settings.connection === 'bluetooth', disabled: busy }} disabled={busy}
      onPress={() => { void run(async () => { await update({ ...settings, connection: 'bluetooth', bluetoothAddress: device.address, bluetoothName: device.name }); return `${device.name} saved. Run a test print to verify compatibility.`; }); }}
      style={{ padding: 14, borderRadius: 12, borderWidth: 1, borderColor: settings.bluetoothAddress === device.address ? appearance.gold : appearance.border }}>
      <Text style={{ color: appearance.cream, fontWeight: '600' }}>{device.name}</Text><Text style={text}>{device.address}</Text>
    </Pressable>)}
    {settings.bluetoothAddress && <>
      <Text style={text}>Saved printer: {settings.bluetoothName || settings.bluetoothAddress}. Each print reconnects automatically.</Text>
      <FormButton label="Print test receipt" disabled={busy} onPress={() => { void run(() => testBluetoothPrinter(settings)); }} />
      <FormButton label={settings.connection === 'bluetooth' ? 'Use system printing instead' : 'Use saved Bluetooth printer'} secondary disabled={busy} onPress={() => { void run(async () => { await update({ ...settings, connection: settings.connection === 'bluetooth' ? 'system' : 'bluetooth' }); return 'Print method updated.'; }); }} />
      <FormButton label="Forget saved printer" secondary disabled={busy} onPress={() => { void run(async () => { const { bluetoothAddress, bluetoothName, ...rest } = settings; await update({ ...rest, connection: 'system' }); return 'Printer removed from this app. Android pairing is unchanged.'; }); }} />
    </>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void run(async () => { await Linking.openSettings(); return 'Allow Nearby devices permission in app settings if it was denied.'; }); }} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: appearance.gold }}>Open app permissions</Text></Pressable>
    <Text style={text}>Printing sends receipt data; it cannot confirm paper output. If paper runs out, refill it and check whether the printer resumes before printing another copy.</Text>
  </View>;
}
