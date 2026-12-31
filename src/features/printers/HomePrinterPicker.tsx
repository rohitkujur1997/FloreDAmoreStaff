import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FormButton } from "@/src/components/forms/EditorForm";
import { appearance, radius, fontSize } from "@/src/constants/appearance";
import { bluetoothPickerIssue, listPairedPrinters, openBluetoothSettings, requestBluetoothEnable, type PairedPrinter } from "./bluetooth-printer";
import { loadPrinterSettings, savePrinterSettings } from "./printer.service";

type PickerState = { kind: "loading" | "off" | "permission" | "unavailable" | "error" } |
  { kind: "devices"; devices: PairedPrinter[] };

export function HomePrinterPicker({ branchId, selectedAddress, onClose, onSelected }: {
  branchId: string;
  selectedAddress?: string;
  onClose: () => void;
  onSelected: (address: string) => void;
}) {
  const [state, setState] = useState<PickerState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const returningFromSettings = useRef(false);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    setMessage("");
    try {
      setState({ kind: "devices", devices: await listPairedPrinters() });
    } catch (error) {
      setState({ kind: bluetoothPickerIssue(error) });
    }
  }, []);

  useEffect(() => {
    void load();
    const subscription = AppState.addEventListener("change", next => {
      if (next === "active" && returningFromSettings.current) {
        returningFromSettings.current = false;
        void load();
      }
    });
    return () => subscription.remove();
  }, [load]);

  async function run(action: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch {
      returningFromSettings.current = false;
      setMessage(failure);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function openSettings(open: () => Promise<void>) {
    void run(async () => {
      returningFromSettings.current = true;
      await open();
    }, "Couldn’t open settings. Open them on your phone and try again.");
  }

  function askToEnable() {
    void run(async () => {
      const result = await requestBluetoothEnable(() => { returningFromSettings.current = true; });
      if (result === "enabled") await load();
    }, "Couldn’t open the Bluetooth prompt. Try Bluetooth settings.");
  }

  function select(device: PairedPrinter) {
    void run(async () => {
      const settings = await loadPrinterSettings(branchId);
      await savePrinterSettings(branchId, {
        ...settings,
        connection: "bluetooth",
        bluetoothAddress: device.address,
        bluetoothName: device.name,
      });
      onSelected(device.address);
    }, "Couldn’t save the printer. Try selecting it again.");
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={() => { if (!lock.current) onClose(); }}>
      <View style={styles.scrim}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>Bluetooth printer</Text>
            {state.kind === "loading" && <ActivityIndicator accessibilityLabel="Loading paired devices" color={appearance.accent} />}
            {state.kind === "off" && <>
              <Text style={styles.body}>Turn on Bluetooth to choose your printer.</Text>
              <FormButton label="Turn on Bluetooth" disabled={busy} onPress={askToEnable} />
              <FormButton label="Bluetooth settings" secondary disabled={busy} onPress={() => openSettings(openBluetoothSettings)} />
            </>}
            {state.kind === "permission" && <>
              <Text style={styles.body}>Allow Nearby devices access to see your paired printers.</Text>
              <FormButton label="Open app permissions" disabled={busy} onPress={() => openSettings(Linking.openSettings)} />
            </>}
            {state.kind === "unavailable" && <Text style={styles.body}>Bluetooth printing is unavailable in this app build.</Text>}
            {state.kind === "error" && <Text style={styles.body}>Couldn’t load paired devices. Check Bluetooth and try again.</Text>}
            {state.kind === "devices" && <>
              <Text style={styles.body}>{state.devices.length ? "Choose your printer from the paired devices." : "No paired devices yet. Pair your printer in Bluetooth settings."}</Text>
              {state.devices.map(device => {
                const selected = device.address === selectedAddress;
                return (
                  <Pressable key={device.address} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: busy }}
                    disabled={busy} onPress={() => select(device)} style={[styles.device, selected && styles.selected]}>
                    <View style={styles.deviceName}>
                      <Text style={styles.name}>{device.name}</Text>
                      <Text style={styles.body}>{device.address}</Text>
                    </View>
                    <Text style={styles.marker}>{selected ? "✓" : "›"}</Text>
                  </Pressable>
                );
              })}
              <FormButton label="Pair another device" secondary disabled={busy} onPress={() => openSettings(openBluetoothSettings)} />
            </>}
            {(state.kind === "permission" || state.kind === "error" || state.kind === "devices") &&
              <FormButton label="Refresh devices" secondary disabled={busy} onPress={() => void load()} />}
            {!!message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
            <FormButton label="Close" secondary disabled={busy} onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: appearance.scrim },
  dialog: { width: "100%", maxWidth: 460, maxHeight: "85%", backgroundColor: appearance.surface, borderColor: appearance.border, borderWidth: 1, borderRadius: radius.panel },
  content: { gap: 12, padding: 18 },
  title: { color: appearance.text, fontFamily: appearance.displayFont, fontSize: fontSize.section },
  body: { color: appearance.muted, fontSize: fontSize.detail, lineHeight: 20 },
  device: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: 1, borderColor: appearance.border, borderRadius: radius.control, backgroundColor: appearance.background },
  selected: { borderColor: appearance.accent },
  deviceName: { flex: 1, gap: 3 },
  name: { color: appearance.text, fontWeight: "700" },
  marker: { color: appearance.accent, fontSize: fontSize.item },
  error: { color: appearance.error, lineHeight: 20 },
});
