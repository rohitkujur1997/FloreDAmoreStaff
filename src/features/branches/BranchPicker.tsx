import { appearance, controls, radius, space, fontSize } from '@/src/constants/appearance';
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useBranch } from "./useBranch";
import type { CafeBranch } from "./branch.types";

export default function BranchPicker({ disabled = false }: { disabled?: boolean }) {
  const { branches, branch, selectBranch, refreshBranches, isLoadingBranches } = useBranch();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = useMemo(() => branches.filter(item => item.active), [branches]);
  const suggestions = useMemo(() => [
    ...available.filter(item => item.businessId === branch?.businessId),
    ...available.filter(item => item.businessId !== branch?.businessId),
  ].slice(0, 3), [available, branch?.businessId]);
  const matches = useMemo(() => {
    const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return available.filter(item => terms.every(term => `${item.name} ${item.address ?? ""}`.toLocaleLowerCase().includes(term)));
  }, [available, search]);
  const locked = disabled || switching || isLoadingBranches;

  async function choose(item: CafeBranch) {
    if (locked) return;
    setSwitching(true); setError(null);
    try { await selectBranch(item); setExpanded(false); setSearch(""); }
    catch { setError("Unable to change branch. Please try again."); }
    finally { setSwitching(false); }
  }

  return <View style={styles.card}>
    <Text style={styles.title}>Choose your branch</Text>
    <Text style={styles.hint}>Use your existing account. Access is checked separately for each branch.</Text>
    <Text style={styles.label}>Suggested branches</Text>
    <View style={styles.suggestions}>{suggestions.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.businessId === branch?.businessId, disabled: locked }} disabled={locked} onPress={() => void choose(item)} style={[styles.chip, item.businessId === branch?.businessId && styles.selected]}>
      <Text style={styles.text}>{item.name}{item.businessId === branch?.businessId ? " ✓" : ""}</Text>
    </Pressable>)}</View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded, disabled: locked }} disabled={locked} onPress={() => setExpanded(value => !value)} style={styles.select}>
      <Text style={styles.text}>{branch?.name ?? "Select a branch"} {expanded ? "▴" : "▾"}</Text>
    </Pressable>
    {expanded && <View>
      <TextInput accessibilityLabel="Search branches" placeholder="Search branch name or address" placeholderTextColor={appearance.muted} value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} editable={!locked} style={styles.input} />
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.results}>
        {matches.slice(0, 20).map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.businessId === branch?.businessId, disabled: locked }} disabled={locked} onPress={() => void choose(item)} style={styles.option}>
          <Text style={styles.text}>{item.name}{item.businessId === branch?.businessId ? " ✓" : ""}</Text>
          {item.address && <Text style={styles.hint}>{item.address}</Text>}
        </Pressable>)}
        {!matches.length && <Text style={styles.hint}>No matching branches.</Text>}
        {matches.length > 20 && <Text style={styles.hint}>Showing 20 of {matches.length} branches. Keep typing to narrow the list.</Text>}
      </ScrollView>
    </View>}
    {(switching || isLoadingBranches) && <ActivityIndicator color={appearance.accent} />}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Pressable accessibilityRole="button" disabled={locked} onPress={() => void refreshBranches()} style={styles.refresh}><Text style={styles.link}>Refresh branches</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { ...controls.divider, paddingVertical: space.lg },
  title: { color: appearance.text, fontSize: fontSize.item, fontWeight: "700" },
  text: { color: appearance.text, fontSize: fontSize.detail },
  hint: { color: appearance.muted, fontSize: fontSize.caption, lineHeight: 19, marginTop: 6 },
  label: { color: appearance.muted, marginTop: 16, marginBottom: 8 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { padding: 12, borderColor: appearance.border, borderWidth: 1, borderRadius: radius.control },
  selected: { borderColor: appearance.accent, backgroundColor: appearance.surfaceRaised },
  select: { padding: 14, marginTop: 16, borderColor: appearance.accent, borderWidth: 1, borderRadius: radius.control },
  input: { color: appearance.text, padding: 14, borderColor: appearance.border, borderWidth: 1, borderRadius: radius.control, marginTop: 10 },
  results: { maxHeight: 260 },
  option: { paddingVertical: 14, borderBottomColor: appearance.border, borderBottomWidth: 1 },
  refresh: { paddingTop: 16, paddingBottom: 4 },
  link: { color: appearance.accent, fontWeight: "600" },
  error: { color: appearance.error, marginTop: 10 },
});
