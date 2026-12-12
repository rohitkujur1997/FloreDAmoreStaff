import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import Svg, { Path, Rect } from "react-native-svg";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { appearance } from "@/src/constants/appearance";
import { HomePrinterPicker } from "./HomePrinterPicker";
import { checkBluetoothPrinter } from "./bluetooth-printer";
import { loadAutoPrintKot, loadPrinterSettings, saveAutoPrintKot } from "./printer.service";

type PrinterStatus = "loading" | "unset" | "paired" | "unpaired" | "offline" | "reachable" | "unavailable";

export function useHomePrinter(branchId: string) {
  const [status, setStatus] = useState<PrinterStatus>("loading");
  const [printer, setPrinter] = useState<string>();
  const [kotError, setKotError] = useState("");
  const [autoPrint, setAutoPrint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const operation = useRef(false);
  const request = useRef(0);
  const supported = Platform.OS === "android";

  useFocusEffect(useCallback(() => {
    if (!supported) return;
    const version = ++request.current;
    setStatus("loading");
    async function load() {
      try {
        const [settings, enabled] = await Promise.all([loadPrinterSettings(branchId), loadAutoPrintKot(branchId)]);
        if (version !== request.current) return;
        setAutoPrint(enabled);
        const address = settings.connection === "bluetooth" ? settings.bluetoothAddress : undefined;
        setPrinter(address);
        const nextStatus = address ? await checkBluetoothPrinter(address) : "unset";
        if (version === request.current) setStatus(nextStatus);
      } catch {
        if (version === request.current) setStatus("unavailable");
      }
    }
    void load();
    return () => { request.current += 1; };
  }, [branchId, supported]));

  async function check(address = printer) {
    if (!address || operation.current) return;
    const version = request.current;
    operation.current = true;
    setBusy(true);
    setChecking(true);
    try {
      const nextStatus = await checkBluetoothPrinter(address, true);
      if (version === request.current) setStatus(nextStatus);
    } catch {
      if (version === request.current) setStatus("offline");
    } finally {
      operation.current = false;
      setBusy(false);
      setChecking(false);
    }
  }

  async function toggle(enabled: boolean) {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      setKotError("");
      await saveAutoPrintKot(branchId, enabled);
      setAutoPrint(enabled);
    } catch {
      setKotError("Couldn’t save the KOT setting. Try again.");
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function selectPrinter(address: string) {
    setPrinter(address);
    setStatus("paired");
    void check(address);
  }

  return { branchId, status, printer, kotError, autoPrint, busy, checking, supported, check, selectPrinter, toggle };
}

type HomePrinter = ReturnType<typeof useHomePrinter>;

export function HomePrinterStatus({ printerState }: { printerState: HomePrinter }) {
  const { branchId, status, printer, busy, checking, supported, check, selectPrinter } = printerState;
  const [pickerOpen, setPickerOpen] = useState(false);
  const online = status === "reachable";
  const label = online ? "Your printer is online" : "Your printer is offline";
  const checkingConnection = supported && (checking || status === "loading");
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={supported ? "Choose a Bluetooth printer" : "Opens printer settings"}
          onPress={() => supported ? setPickerOpen(true) : router.push("/(dashboard)/settings")}
          style={[styles.row, styles.statusAction]}
        >
          <View style={styles.icon}>
            <Svg width={20} height={20} viewBox="0 0 24 24" stroke={appearance.gold} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round">
              <Path d="M7 8V3h10v5M7 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-3M5 12h2" />
              <Rect x={7} y={14} width={10} height={7} rx={1} />
            </Svg>
          </View>
          <Text style={[styles.title, styles.copy]}>{label}</Text>
        </Pressable>
        <Text accessibilityLiveRegion="polite" style={[styles.badge, online && styles.reachable]}>
          {checkingConnection ? "Checking" : online ? "Online" : "Offline"}
        </Text>
        {supported && !!printer && (
          <Pressable accessibilityRole="button" accessibilityLabel="Check printer connection" disabled={busy || status === "loading"} onPress={() => void check()} style={styles.action}>
            <Text style={styles.refresh}>↻</Text>
          </Pressable>
        )}
      </View>
      {pickerOpen && <HomePrinterPicker branchId={branchId} selectedAddress={printer} onClose={() => setPickerOpen(false)}
        onSelected={address => { setPickerOpen(false); selectPrinter(address); }} />}
    </View>
  );
}

export function HomeKotControl({ printerState }: { printerState: HomePrinter }) {
  const { autoPrint, busy, status, toggle, kotError } = printerState;
  return (
    <View style={[styles.card, styles.row, styles.kot]}>
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>Print KOTs</Text>
        <Text style={styles.status}>Automatically print added items when an order is saved.</Text>
        {!!kotError && <Text accessibilityRole="alert" style={styles.error}>{kotError}</Text>}
      </View>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {([false, true] as const).map(enabled => {
          const selected = autoPrint === enabled;
          const disabled = busy || status === "loading" ||
            (enabled && !selected && status !== "paired" && status !== "reachable");
          return (
            <Pressable key={String(enabled)} accessibilityRole="radio"
              accessibilityLabel={enabled ? "Auto-print KOTs on" : "Auto-print KOTs off"}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => { if (!selected) void toggle(enabled); }}
              style={[styles.option, selected && styles.selectedOption, disabled && styles.disabled]}>
              <Text style={[styles.link, selected && styles.selectedText]}>{enabled ? "On" : "Off"}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderColor: appearance.border, borderWidth: 1, borderRadius: 16, padding: 10, marginBottom: 12, backgroundColor: appearance.surface, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  copy: { flex: 1, gap: 4 },
  title: { color: appearance.cream, fontWeight: "700", fontSize: 16 },
  status: { color: appearance.muted, fontSize: 13 },
  link: { color: appearance.gold, fontWeight: "700" },
  statusAction: { flex: 1, minHeight: 44 },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: appearance.background, alignItems: "center", justifyContent: "center" },
  badge: { overflow: "hidden", borderRadius: 10, backgroundColor: appearance.background, color: appearance.muted, paddingHorizontal: 8, paddingVertical: 5, fontSize: 11, fontWeight: "700" },
  reachable: { color: "#86D6A2" },
  action: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "center" },
  refresh: { color: appearance.gold, fontSize: 24 },
  kot: { padding: 14, minHeight: 72 },
  options: { flexDirection: "row", gap: 6 },
  option: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center", padding: 8, borderRadius: 10, borderWidth: 1, borderColor: appearance.border },
  selectedOption: { backgroundColor: appearance.gold, borderColor: appearance.gold },
  selectedText: { color: appearance.background },
  disabled: { opacity: 0.55 },
  error: { color: "#FFB4AB", fontSize: 13 },
});
