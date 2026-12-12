import { printBluetoothReceipt } from './bluetooth-printer';
import { buildReceiptText } from '../billing/receipt-text.service';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { PrintableBill } from '../billing/bill.types';
import { buildReceiptHtml } from '../billing/receipt-html';
import type { PrinterPaperWidth } from './printer.types';

export interface ReceiptPrinterSettings {
  paperWidth: PrinterPaperWidth;
  connection?: "bluetooth" | "system";
  bluetoothAddress?: string;
  bluetoothName?: string;
  airPrintUrl?: string;
  airPrintName?: string;
}
const key = (branchId: string) => `flore/receipt-printer/v1/${branchId}`;
export async function loadPrinterSettings(branchId: string): Promise<ReceiptPrinterSettings> {
  const raw = await AsyncStorage.getItem(key(branchId));
  if (!raw) return { paperWidth: 58 };
  try {
    const data = JSON.parse(raw);
    return { paperWidth: data.paperWidth === 80 ? 80 : 58,
      connection: data.connection === 'bluetooth' ? 'bluetooth' : 'system',
      ...(typeof data.bluetoothAddress === 'string' && /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i.test(data.bluetoothAddress) ? { bluetoothAddress: data.bluetoothAddress, bluetoothName: typeof data.bluetoothName === 'string' ? data.bluetoothName : 'Thermal printer' } : {}),
      ...(typeof data.airPrintUrl === 'string' && typeof data.airPrintName === 'string'
        ? { airPrintUrl: data.airPrintUrl, airPrintName: data.airPrintName } : {}) };
  } catch { return { paperWidth: 58 }; }
}
export async function savePrinterSettings(branchId: string, settings: ReceiptPrinterSettings) {
  await AsyncStorage.setItem(key(branchId), JSON.stringify(settings));
}
export async function chooseAirPrinter() {
  if (Platform.OS !== 'ios') throw new Error('Select a printer in the system print dialog.');
  const printer = await Print.selectPrinterAsync();
  return { airPrintUrl: printer.url, airPrintName: printer.name };
}

let inProgress = false;
async function singleJob<T>(work: () => Promise<T>): Promise<T> {
  if (inProgress) throw new Error('A print or PDF job is already open. Finish it before trying again.');
  inProgress = true;
  try { return await work(); } finally { inProgress = false; }
}

/** Web expo-print prints the app page, so use a separate, receipt-only document. */
function printBrowserReceipt(html: string): void {
  const popup = window.open('', '_blank', 'width=480,height=720');
  if (!popup) throw new Error('Allow pop-ups for this app, then try printing again.');
  popup.opener = null;
  popup.document.open(); popup.document.write(html); popup.document.close();
  popup.focus();
  // Keep the receipt open after cancellation so staff can print it again.
  popup.setTimeout(() => popup.print(), 250);
}

export async function printReceipt(bill: PrintableBill, settings: ReceiptPrinterSettings): Promise<string> {
  return singleJob(async () => {
    if (settings.connection === 'bluetooth') {
      if (!settings.bluetoothAddress) throw new Error('Open Printer setup and select your paired thermal printer first.');
      await printBluetoothReceipt(settings.bluetoothAddress, buildReceiptText(bill, settings.paperWidth), settings.paperWidth);
      return 'Receipt data sent. Check the printed receipt; the printer does not confirm paper delivery.';
    }
    const html = buildReceiptHtml(bill, settings.paperWidth);
    if (Platform.OS === 'web') { printBrowserReceipt(html); return 'Receipt opened. Choose your printer or Save as PDF in the print dialog.'; }
    await Print.printAsync({ html, ...(Platform.OS === 'ios' && settings.airPrintUrl ? { printerUrl: settings.airPrintUrl } : {}) });
    // Android resolves when the dialog opens, not when paper leaves the printer.
    return 'Print request handed to the system. Check the printer before making another copy.';
  });
}

export async function shareReceiptPdf(bill: PrintableBill, settings: ReceiptPrinterSettings): Promise<string> {
  return singleJob(async () => {
    const html = buildReceiptHtml(bill, settings.paperWidth);
    if (Platform.OS === 'web') { printBrowserReceipt(html); return 'Choose Save as PDF in the browser print dialog.'; }
    if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device. Use Print to save a PDF instead.');
    const { uri } = await Print.printToFileAsync({ html, width: settings.paperWidth * 72 / 25.4,
      height: 842, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Receipt ${bill.invoiceNumber}` });
    return 'PDF prepared. Complete or dismiss the share sheet to return.';
  });
}

export async function testBluetoothPrinter(settings: ReceiptPrinterSettings): Promise<string> {
  return singleJob(async () => {
    if (!settings.bluetoothAddress) throw new Error('Choose a paired printer first.');
    const width = settings.paperWidth === 58 ? 32 : 48;
    const text = ['FLORE D’AMORE', 'PRINTER TEST - NOT A BILL', `${settings.paperWidth} mm / ${width} columns`, '-'.repeat(width), 'Coffee     2 x 100.00      200.00', 'CGST                       5.00', 'SGST                       5.00', 'TOTAL INR                210.00', '-'.repeat(width), 'Check both edges are visible.', 'No payment was created.', '', ''].join('\n');
    await printBluetoothReceipt(settings.bluetoothAddress, text, settings.paperWidth);
    return 'Test sent. Confirm that the text is readable and neither edge is clipped.';
  });
}

export async function loadAutoPrintKot(branchId: string) {
  return await AsyncStorage.getItem(`flore/auto-print-kot/v1/${branchId}`) === "true";
}

export async function saveAutoPrintKot(branchId: string, enabled: boolean) {
  await AsyncStorage.setItem(`flore/auto-print-kot/v1/${branchId}`, String(enabled));
}

export interface KitchenTicket {
  orderNumber: number;
  tableName: string | null;
  items: { name: string; quantity: number; notes: string | null }[];
}

export async function printKitchenTicket(branchId: string, ticket: KitchenTicket) {
  if (!ticket.items.length) return;
  if (!await loadAutoPrintKot(branchId)) return;
  const settings = await loadPrinterSettings(branchId);
  if (settings.connection !== "bluetooth" || !settings.bluetoothAddress) {
    throw new Error("Select a Bluetooth printer in Settings.");
  }

  const columns = settings.paperWidth === 58 ? 32 : 48;
  const wrap = (text: string) => {
    const characters = Array.from(text.replace(/\s+/g, " ").trim());
    const lines = [];
    for (let offset = 0; offset < characters.length; offset += columns) {
      lines.push(characters.slice(offset, offset + columns).join(""));
    }
    return lines;
  };
  const text = [
    "KITCHEN ORDER TICKET",
    `Order #${ticket.orderNumber}`,
    ...wrap(ticket.tableName || "Takeaway"),
    new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    "-".repeat(columns),
    ...ticket.items.flatMap(item => [
      ...wrap(`${item.quantity} × ${item.name}`),
      ...(item.notes ? wrap(`Note: ${item.notes}`) : []),
    ]),
    "",
  ].join("\n");

  const address = settings.bluetoothAddress;
  await singleJob(() => printBluetoothReceipt(address, text, settings.paperWidth));
}
