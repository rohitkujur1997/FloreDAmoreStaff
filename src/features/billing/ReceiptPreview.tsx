import { useReducedMotion } from "react-native-reanimated";
import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { BluetoothPrinterSetup } from '../printers/BluetoothPrinterSetup';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appearance, layout, radius, textStyles } from '@/src/constants/appearance';
import { FormButton } from '@/src/components/forms/EditorForm';
import type { PrintableBill } from './bill.types';
import { chooseAirPrinter, loadPrinterSettings, printReceipt, savePrinterSettings, shareReceiptPdf, type ReceiptPrinterSettings } from '../printers/printer.service';

export function ReceiptPreview({ bill, businessId, onClose }: { bill: PrintableBill; businessId: string; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [settings, setSettings] = useState<ReceiptPrinterSettings>({ paperWidth: 58 });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  useEffect(() => {
    let active = true;
    loadPrinterSettings(businessId).then(value => { if (active) setSettings(value); })
      .catch(() => { if (active) setError('Saved printer settings could not load. Using 58 mm.'); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [businessId]);
  async function run(action: () => Promise<string>) {
    if (lock.current || !ready) return;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    try { setMessage(await action()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Printing could not finish. Check the connection and try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function updateSettings(value: ReceiptPrinterSettings) {
    await savePrinterSettings(businessId, value); setSettings(value);
  }
  const amount = (value: number) => value.toFixed(2);
  const row = (label: string, value: string, total = false) => <View key={label} style={[styles.row, total && styles.total]}>
    <Text style={[styles.ink, { flex: 1 }, total && styles.totalText]}>{label}</Text><Text style={[styles.ink, styles.number, total && styles.totalText]}>{value}</Text>
  </View>;
  return <Modal animationType={reduced ? "fade" : "slide"} onRequestClose={() => { if (!lock.current) onClose(); }}>
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}><View style={{ flex: 1 }}><Text style={styles.title}>Receipt & printing</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close receipt" disabled={busy} onPress={onClose} style={styles.close}><StaffIcon name="close" size={22} /></Pressable>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.controls}>{([58, 80] as const).map(width => <Pressable key={width} accessibilityRole="radio" accessibilityState={{ checked: settings.paperWidth === width, disabled: busy || !ready }} disabled={busy || !ready}
          onPress={() => { void run(async () => { await updateSettings({ ...settings, paperWidth: width }); return `${width} mm paper selected.`; }); }}
          style={[styles.chip, settings.paperWidth === width && styles.selectedChip]}><Text style={{ color: settings.paperWidth === width ? appearance.onAccent : appearance.text }}>{width} mm</Text></Pressable>)}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: help }} onPress={() => setHelp(!help)} style={styles.chip}><Text style={{ color: appearance.accent }}>Printer setup</Text></Pressable>
        </View>
        {help && <View style={styles.help}>
          <BluetoothPrinterSetup settings={settings} update={updateSettings} busy={busy || !ready} run={run} />
          <Text style={styles.helpTitle}>System printing</Text>
          <Text style={styles.helpText}>{Platform.OS === 'ios'
            ? 'Use an AirPrint-compatible printer on the same Wi-Fi network for system printing. Direct Bluetooth printing needs a compatible printer protocol; standard Android Bluetooth pairing alone will not work on iPhone.'
            : Platform.OS === 'android'
              ? 'Pair your printer in Android Bluetooth settings. For system printing, install and enable the manufacturer’s print service, then select the printer from Print. Pairing alone does not add a printer to that dialog.'
              : 'Install your printer’s driver and pair or connect it in your computer settings. Select the printer in the browser print dialog.'}</Text>
          <Text style={styles.helpText}>Match the paper roll to 58 mm or 80 mm. Select the same paper size in the driver, use 100% scale, and disable browser headers and footers. Check paper, power, and connection before retrying a failed print.</Text>
          {Platform.OS === 'ios' && <>
            <FormButton label={settings.airPrintName ? `Change printer · ${settings.airPrintName}` : 'Choose AirPrint printer'} disabled={busy || !ready} onPress={() => { void run(async () => { await updateSettings({ ...settings, connection: 'system', ...await chooseAirPrinter() }); return 'Printer saved for this device and branch.'; }); }} secondary />
            {settings.airPrintUrl && <FormButton label="Use system printer picker" secondary disabled={busy || !ready} onPress={() => { void run(async () => { await updateSettings({ paperWidth: settings.paperWidth }); return 'Saved printer cleared.'; }); }} />}
          </>}
        </View>}
        <View style={[styles.paper, { maxWidth: settings.paperWidth === 58 ? 340 : 460 }]}>
          <Text style={styles.cafe}>{bill.business.name}</Text>
          {!!bill.branchName && <Text style={styles.center}>{bill.branchName}</Text>}
          {bill.business.addressLines.map((line, index) => <Text key={index} style={styles.center}>{line}</Text>)}
          <Text style={styles.center}>{bill.business.state} ({bill.business.stateCode})</Text>
          {!!bill.business.phone && <Text style={styles.center}>Phone: {bill.business.phone}</Text>}
          {!!bill.business.gstin && <Text style={styles.center}>GSTIN: {bill.business.gstin}</Text>}
          {!!bill.business.fssai && <Text style={styles.center}>FSSAI: {bill.business.fssai}</Text>}
          <Text style={styles.invoice}>{bill.business.gstin ? 'TAX INVOICE' : 'RECEIPT'} · PAID</Text>
          <View style={styles.divider} />
          {row('Invoice', String(bill.invoiceNumber))}
          {row('Date', bill.paidAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }))}
          {row('Time', bill.paidAt.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }))}
          {row('Payment', bill.paymentMethod.toUpperCase())}
          {bill.tableName && row('Table', bill.tableName)}
          {row('Place of supply', bill.placeOfSupply)}
          {bill.customer && <View style={{ marginTop: 8 }}>
            {Boolean(bill.customer.firstName || bill.customer.lastName) && <Text style={styles.ink}>Customer: {[bill.customer.firstName, bill.customer.lastName].filter(Boolean).join(' ')}</Text>}
            {!!bill.customer.email && <Text style={styles.ink}>Email: {bill.customer.email}</Text>}
          </View>}
          <View style={styles.divider} />
          <View style={styles.itemRow}><Text style={[styles.tableHead, styles.itemName]}>ITEM</Text><Text style={[styles.tableHead, styles.qty]}>QTY</Text><Text style={[styles.tableHead, styles.price]}>RATE</Text><Text style={[styles.tableHead, styles.price]}>AMOUNT</Text></View>
          {bill.items.map((item, index) => <View key={index} style={styles.itemRow}><Text style={[styles.ink, styles.itemName]}>{item.name}</Text><Text style={[styles.ink, styles.qty]}>{item.quantity}</Text><Text style={[styles.ink, styles.price]}>{amount(item.unitPrice)}</Text><Text style={[styles.ink, styles.price]}>{amount(item.lineTotal)}</Text></View>)}
          <View style={styles.divider} />
          {row('Menu subtotal', amount(bill.subtotal))}
          {bill.discountTotal > 0 && row('Discount', `−${amount(bill.discountTotal)}`)}
          {row('Amount without GST', amount(bill.taxableAmount))}
          {bill.taxSummary.length ? bill.taxSummary.map(tax => row(tax.taxLabel, amount(tax.taxAmount))) : <>{row('CGST', '0.00')}{row('SGST', '0.00')}</>}
          {row('Total GST', amount(bill.taxTotal))}
          {row('TOTAL · INR', amount(bill.grandTotal), true)}
          <Text style={styles.note}>Rate uses the saved menu price. Included GST is separated above.</Text>
          {!!bill.taxNote && <Text style={styles.note}>{bill.taxNote}</Text>}
          {!!bill.couponCode && row('Coupon', bill.couponCode)}
          <Text style={styles.thanks}>Grazie! Thank you for visiting.</Text>
          <Text style={styles.center}>Brewing Coffee & Love</Text>
        </View>
        <Text style={styles.helpText}>Preview is scaled to fit your screen. The printer driver controls the final paper size.</Text>
        <FormButton label="Share / save PDF" secondary disabled={busy || !ready} onPress={() => { void run(() => shareReceiptPdf(bill, settings)); }} />
        <Text style={styles.helpText}>Check the previous print before sending a replacement copy.</Text>
      </ScrollView>
      <View style={styles.printBar}>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!message && <Text accessibilityLiveRegion="polite" style={styles.helpText}>{message}</Text>}
        {busy && <ActivityIndicator color={appearance.accent} />}
        <FormButton
          label={busy ? 'Please wait…' : settings.connection === 'bluetooth' ? 'Print via Bluetooth' : 'Print bill'}
          disabled={busy || !ready}
          onPress={() => { void run(() => printReceipt(bill, settings)); }}
        />
      </View>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background },
  header: { padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: appearance.border },
  title: textStyles.title,
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  printBar: { width: '100%', maxWidth: layout.page, alignSelf: 'center', borderTopWidth: 1, borderTopColor: appearance.border, paddingHorizontal: 18, paddingVertical: 10, gap: 8 },
  content: { padding: 18, gap: 16, width: '100%', maxWidth: layout.page, alignSelf: 'center', paddingBottom: 32 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, chip: { minHeight: layout.target, paddingHorizontal: 16, justifyContent: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: appearance.border }, selectedChip: { backgroundColor: appearance.accent },
  help: { backgroundColor: appearance.surface, borderRadius: radius.panel, padding: 16, gap: 12 }, helpTitle: { color: appearance.text, fontSize: 17, fontWeight: '600' }, helpText: { color: appearance.muted, fontSize: 13, lineHeight: 20 }, error: { color: appearance.error, lineHeight: 21 },
  paper: { width: '100%', alignSelf: 'center', backgroundColor: appearance.paper, padding: 18, borderRadius: 3 },
  cafe: { color: appearance.ink, fontSize: 21, fontFamily: appearance.displayFont, textAlign: 'center', marginBottom: 8 },
  center: { color: appearance.ink, fontSize: 11, textAlign: 'center', lineHeight: 17 }, invoice: { color: appearance.ink, fontWeight: '700', letterSpacing: 1.3, textAlign: 'center', fontSize: 11, marginTop: 16 },
  divider: { borderTopWidth: 1, borderColor: appearance.olive, borderStyle: 'dashed', marginVertical: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginVertical: 4 }, ink: { color: appearance.ink, fontSize: 11, lineHeight: 17 }, number: { textAlign: 'right', fontVariant: ['tabular-nums'], flexShrink: 1 },
  itemRow: { flexDirection: 'row', gap: 6, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: appearance.olive }, tableHead: { color: appearance.olive, fontSize: 9, fontWeight: '700' },
  itemName: { flex: 2 }, qty: { flex: 0.55, textAlign: 'right' }, price: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  total: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: appearance.ink, paddingVertical: 12, marginTop: 8 }, totalText: { fontSize: 16, lineHeight: 22, fontWeight: '800' },
  note: { color: appearance.olive, fontSize: 10, lineHeight: 16, marginTop: 10 }, thanks: { textAlign: 'center', color: appearance.ink, fontWeight: '700', fontSize: 12, marginTop: 22, marginBottom: 4 },
});
