import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
export interface PairedPrinter { name: string; address: string }
interface ThermalModule {
  listPairedPrinters(): Promise<PairedPrinter[]>;
  printReceipt(address: string, text: string, paperWidth: number): Promise<void>;
  openSettings(): Promise<void>;
  requestEnableBluetooth?(): Promise<boolean>;
  checkConnection?(address: string): Promise<void>;
}
function nativePrinter(): ThermalModule {
  if (Platform.OS !== 'android') throw new Error('Direct Bluetooth for this printer is supported here on Android only. On iPhone, use PDF sharing or a compatible AirPrint printer.');
  const module = requireOptionalNativeModule<ThermalModule>('CafeThermal');
  if (!module) throw Object.assign(new Error('Bluetooth printing requires a new Android app build with the printer module.'), { code: 'BLUETOOTH_UNAVAILABLE' });
  return module;
}
async function permission() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 31) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) throw Object.assign(new Error('Nearby devices permission is required. Allow it in Android app settings, then try again.'), { code: 'BLUETOOTH_PERMISSION' });
  }
}
export async function listPairedPrinters() {
  const module = nativePrinter(); await permission(); return module.listPairedPrinters();
}
export async function openBluetoothSettings() { return nativePrinter().openSettings(); }
export async function printBluetoothReceipt(address: string, text: string, paperWidth: number) {
  const module = nativePrinter(); await permission(); await module.printReceipt(address, text, paperWidth);
}

export async function checkBluetoothPrinter(address: string, probe = false): Promise<"reachable" | "paired" | "unpaired"> {
  const module = nativePrinter();
  if (!(await module.listPairedPrinters()).some(printer => printer.address.toUpperCase() === address.toUpperCase())) {
    return "unpaired";
  }
  if (!probe || !module.checkConnection) return "paired";
  await module.checkConnection(address.toUpperCase());
  return "reachable";
}

export async function requestBluetoothEnable(onOpenSettings: () => void): Promise<"enabled" | "declined" | "settings"> {
  const module = nativePrinter();
  await permission();
  if (module.requestEnableBluetooth) return await module.requestEnableBluetooth() ? "enabled" : "declined";
  onOpenSettings();
  await module.openSettings();
  return "settings";
}

export function bluetoothPickerIssue(error: unknown): "off" | "permission" | "unavailable" | "error" {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "BLUETOOTH_PERMISSION") return "permission";
  if (code === "BLUETOOTH_UNAVAILABLE") return "unavailable";
  if (error instanceof Error && error.message.includes("Bluetooth is off")) return "off";
  return "error";
}
