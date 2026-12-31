import { appearance, radius, fontSize } from '@/src/constants/appearance';
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { canEditOrderCustomer } from "../orders/order.utils";
import type { CafeOrder } from "@/src/features/orders/order.types";
import { saveBillCustomer, subscribeBillCustomer, getBillCustomers } from "./customer.service";
import { CUSTOMER_BILL_FIELDS, type BillCustomer, type CustomerBillField } from "./customer.types";

const labels = { firstName: "First name", lastName: "Last name", email: "Email" };

export default function BillCustomerCard({ businessId, order, disabled, onSaved, onSavingChange, onViewAnalytics }: {
  businessId: string; order: CafeOrder; disabled: boolean;
  onSaved: (customerId: string | null, fields: CustomerBillField[]) => void;
  onSavingChange: (saving: boolean) => void;
  onViewAnalytics?: () => void;
}) {
  const [showPicker, setShowPicker] = useState(false);
  const [focused, setFocused] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const cache = useRef<{ businessId: string; request: Promise<BillCustomer[]> } | null>(null);
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<BillCustomer[]>([]);
  const [customer, setCustomer] = useState<BillCustomer | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const fields = order.customerDisplayFields ?? [...CUSTOMER_BILL_FIELDS];
  const activeOrder = canEditOrderCustomer(order.status);
  const editable = activeOrder && !disabled && !saving;

  useEffect(() => {
    setCustomer(null);
    setProfileError(null);
    if (!order.customerId) return;
    return subscribeBillCustomer(businessId, order.customerId, setCustomer, () => setProfileError("Unable to load customer details."));
  }, [businessId, order.customerId, retry]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!focused || !debouncedSearch || !activeOrder) return;
    let current = true;
    setLoading(true);
    setError(null);
    if (cache.current?.businessId !== businessId) {
      cache.current = { businessId, request: getBillCustomers(businessId) };
    }
    const pending = cache.current;
    pending.request.then(result => {
      if (current) { setCustomers(result); setLoading(false); }
    }).catch(() => {
      if (cache.current === pending) cache.current = null;
      if (current) {
        setLoading(false);
        setError("Unable to load registered customers. Please retry. You can still complete the bill without a customer.");
      }
    });
    return () => { current = false; };
  }, [businessId, focused, debouncedSearch, activeOrder, retry]);

  function closePicker() {
    setShowPicker(false);
    setFocused(false);
    setDebouncedSearch("");
    setSearch("");
  }

  async function save(customerId: string | null, nextFields: CustomerBillField[]) {
    if (!editable) return;
    setSaving(true);
    onSavingChange(true);
    setError(null);
    try {
      await saveBillCustomer({ businessId, orderId: order.id, customerId, fields: nextFields });
      onSaved(customerId, customerId ? nextFields : []);
      closePicker();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save customer. Please retry.");
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  const matches = useMemo(() => {
    const terms = debouncedSearch.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const result: BillCustomer[] = [];
    for (const item of customers) {
      const text = `${item.firstName} ${item.lastName} ${item.email}`.toLocaleLowerCase();
      if (terms.every(term => text.includes(term))) result.push(item);
      if (result.length === 20) break;
    }
    return result;
  }, [customers, debouncedSearch]);

  return <View style={styles.card}>
    <View style={styles.heading}>
      <Text style={styles.title}>Customer details</Text>
      {activeOrder && (
        <Pressable accessibilityRole="button" disabled={!editable} onPress={showPicker ? closePicker : () => setShowPicker(true)} style={styles.button}>
          <Text style={styles.action}>{showPicker ? "Close" : order.customerId ? "Change" : "Add customer"}</Text>
        </Pressable>
      )}
    </View>
    {order.customerId ? <View style={styles.details}>
      {customer ? <>
        <Pressable accessibilityRole={onViewAnalytics ? "link" : undefined} disabled={!onViewAnalytics} onPress={onViewAnalytics}><Text style={onViewAnalytics ? styles.action : styles.text}>{[customer.firstName, customer.lastName].filter(Boolean).join(" ") || "Registered customer"}{onViewAnalytics ? " ›" : ""}</Text></Pressable>
        <Text style={styles.hint}>{customer.email}</Text>
      </> : <Text style={styles.hint}>{profileError ?? "Customer details unavailable or loading."}</Text>}
      {onViewAnalytics && <Pressable accessibilityRole="link" onPress={onViewAnalytics} style={styles.button}><Text style={styles.action}>View customer analytics</Text></Pressable>}
      {activeOrder && <Text style={styles.hint}>The paid bill will appear in this customer’s order history.</Text>}
      <Text style={styles.hint}>Show on bill:</Text>
      <View style={styles.fields}>{CUSTOMER_BILL_FIELDS.map(field => <Pressable key={field} accessibilityRole="checkbox" accessibilityState={{ checked: fields.includes(field), disabled: !editable }} disabled={!editable} onPress={() => void save(order.customerId!, fields.includes(field) ? fields.filter(value => value !== field) : [...fields, field])} style={[styles.field, fields.includes(field) && styles.selected]}>
        <Text style={styles.text}>{fields.includes(field) ? "✓ " : ""}{labels[field]}</Text>
      </Pressable>)}</View>
    </View> : null}
    {activeOrder && showPicker && <>
      <TextInput autoFocus accessibilityLabel="Search registered customers" placeholder="Search by name or email" placeholderTextColor={appearance.muted} value={search} onChangeText={value => { setSearch(value); setFocused(true); }} onFocus={() => setFocused(true)} editable={editable} autoCapitalize="none" autoCorrect={false} style={styles.input} />
      {order.customerId && <Pressable accessibilityRole="button" disabled={!editable} onPress={() => void save(null, [])} style={styles.button}><Text style={styles.action}>Remove customer</Text></Pressable>}
    </>}
    {activeOrder && showPicker && focused && search.trim().length > 0 && <View style={styles.dropdown}>
      {loading || search.trim() !== debouncedSearch ? <ActivityIndicator color={appearance.accent} /> : <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.results}>
        {matches.map(item => <Pressable key={item.id} accessibilityRole="button" disabled={!editable} onPress={() => void save(item.id, [...CUSTOMER_BILL_FIELDS])} style={styles.option}>
          <Text style={styles.text}>{[item.firstName, item.lastName].filter(Boolean).join(" ") || "Registered customer"}</Text><Text style={styles.hint}>{item.email}</Text>
        </Pressable>)}
        {matches.length === 20 && <Text style={styles.hint}>Showing 20 matches. Keep typing to narrow the results.</Text>}
        {!matches.length && !error && <Text style={styles.hint}>{search ? "No matching customers." : "No registered customers available."}</Text>}
      </ScrollView>}
    </View>}
    {saving && <ActivityIndicator color={appearance.accent} accessibilityLabel="Saving customer" />}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {(error || profileError) && <Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={styles.button}><Text style={styles.action}>Retry loading customers</Text></Pressable>}
  </View>;
}

const styles = StyleSheet.create({
  card: { marginTop: 20, padding: 18, borderRadius: radius.panel, backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  title: { color: appearance.text, fontSize: fontSize.item, fontWeight: "700" },
  text: { color: appearance.text, fontSize: fontSize.detail },
  hint: { color: appearance.muted, fontSize: fontSize.caption, marginTop: 6 },
  details: { marginTop: 12 },
  button: { paddingVertical: 12 },
  action: { color: appearance.accent, fontWeight: "700" },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  field: { padding: 10, borderWidth: 1, borderColor: appearance.border, borderRadius: radius.small },
  selected: { borderColor: appearance.accent, backgroundColor: appearance.surfaceRaised },
  dropdown: { marginTop: 8 },
  input: { marginTop: 12, color: appearance.text, padding: 12, borderWidth: 1, borderColor: appearance.border, borderRadius: radius.small },
  results: { maxHeight: 240 },
  option: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: appearance.border },
  error: { color: appearance.error, marginTop: 8 },
});
