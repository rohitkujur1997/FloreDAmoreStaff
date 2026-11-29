import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { appearance } from "@/src/constants/appearance";
import type { MenuCategory } from "./menu.types";

interface MenuFiltersProps {
  search: string;
  onSearch: (search: string) => void;
  categories: MenuCategory[];
  categoryId: string | null;
  onCategoryChange: (id: string | null) => void;
  resultCount: number;
}

export function MenuFilters({
  search, onSearch, categories, categoryId, onCategoryChange, resultCount,
}: MenuFiltersProps) {
  const searching = search.trim().length > 0;
  const filters = [{ id: null, name: "All dishes" }, ...categories];

  return (
    <View style={styles.container}>
      <View style={styles.search}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={appearance.gold} strokeWidth={1.8} strokeLinecap="round">
          <Circle cx={10.5} cy={10.5} r={6} />
          <Path d="m15 15 4 4" />
        </Svg>
        <TextInput
          accessibilityLabel="Search dishes"
          placeholder="Search dishes"
          placeholderTextColor={appearance.muted}
          style={styles.input}
          value={search}
          onChangeText={onSearch}
          autoCorrect={false}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onSearch("")} style={styles.clear}>
            <Text style={styles.clearText}>×</Text>
          </Pressable>
        )}
      </View>
      {searching ? (
        <Text accessibilityLiveRegion="polite" style={styles.results}>
          {resultCount} {resultCount === 1 ? "match" : "matches"} across all categories
        </Text>
      ) : (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
          {filters.map(({ id, name }) => {
            const selected = id === categoryId;
            return (
              <Pressable
                key={id ?? "all"}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onCategoryChange(id)}
                style={[styles.category, selected && styles.selected]}
              >
                <Text style={[styles.label, selected && styles.selectedLabel]}>{name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10, marginBottom: 12 },
  search: {
    height: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 14, paddingRight: 4,
    backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border, borderRadius: 14,
  },
  input: { flex: 1, height: "100%", color: appearance.cream, fontSize: 16, paddingVertical: 0 },
  clear: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  clearText: { color: appearance.cream, fontSize: 24 },
  categories: { gap: 8 },
  category: {
    minHeight: 44, justifyContent: "center", paddingHorizontal: 13, borderRadius: 12,
    backgroundColor: appearance.surface, borderWidth: 1, borderColor: appearance.border,
  },
  selected: { backgroundColor: appearance.gold, borderColor: appearance.gold },
  label: { color: appearance.cream, fontSize: 13, fontWeight: "600" },
  selectedLabel: { color: appearance.background },
  results: { minHeight: 44, textAlignVertical: "center", lineHeight: 20, paddingVertical: 12, color: appearance.muted, fontSize: 13 },
});
