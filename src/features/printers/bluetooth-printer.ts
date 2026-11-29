import { PermissionsAndroid, Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
export interface PairedPrinter { name: string; address: string }
interface ThermalModule {
  listPairedPrinters(): Promise<PairedPrinter[]>;
  printReceipt(address: string, text: string, paperWidth: number): Promise<void>;
  openSettings(): Promise<void>;
}
function nativePrinter(): ThermalModule {
  if (Platform.OS !== 'android') throw new Error('Direct Bluetooth for this printer is supported here on Android only. On iPhone, use PDF sharing or a compatible AirPrint printer.');
  const module = requireOptionalNativeModule<ThermalModule>('CafeThermal');
  if (!module) throw new Error('Bluetooth printing requires a new Android app build with the printer module. It is not available in Expo Go or an older installed build.');
  return module;
}
async function permission() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 31) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Nearby devices permission is required. Allow it in Android app settings, then try again.');
  }
}
export async function listPairedPrinters() {
  const module = nativePrinter(); await permission(); return module.listPairedPrinters();
}
export async function openBluetoothSettings() { return nativePrinter().openSettings(); }
export async function printBluetoothReceipt(address: string, text: string, paperWidth: number) {
  const module = nativePrinter(); await permission(); await module.printReceipt(address, text, paperWidth);
}
