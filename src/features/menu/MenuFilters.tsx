import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { appearance, controls, layout, space, textStyles } from "@/src/constants/appearance";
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
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={appearance.accent} strokeWidth={1.8} strokeLinecap="round">
          <Circle cx={10.5} cy={10.5} r={6} />
          <Path d="m15 15 4 4" />
        </Svg>
        <TextInput
          accessibilityLabel="Search dishes"
          placeholder="Search dishes or ingredients"
          placeholderTextColor={appearance.muted}
          style={styles.input}
          value={search}
          onChangeText={onSearch}
          autoCorrect={false}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onSearch("")} style={styles.clear}>
            <StaffIcon name="close" size={18} />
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
  container: { gap: space.xs, marginBottom: space.lg },
  search: { borderWidth: 1, borderColor: appearance.fieldBorder, flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: space.lg, backgroundColor: appearance.surface, borderRadius: controls.field.borderRadius },
  input: { ...textStyles.body, flex: 1, minHeight: layout.button, paddingRight: space.sm },
  clear: { width: layout.target, height: layout.target, alignItems: "center", justifyContent: "center" },
  categories: { gap: space.gutter },
  category: { minHeight: layout.target, justifyContent: "center", borderBottomWidth: 2, borderColor: "transparent" },
  selected: { borderColor: appearance.accent },
  label: { ...textStyles.detail, fontWeight: "600" },
  selectedLabel: { color: appearance.accent },
  results: { ...textStyles.detail, minHeight: layout.target, paddingVertical: space.md },
});
