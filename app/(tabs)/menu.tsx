import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { useOffline } from "@/src/features/offline/useOffline";
import { DishAvailability, DishDetails, DishPhoto } from "@/src/features/menu/DishDetails";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { MenuFilters } from "@/src/features/menu/MenuFilters";
import { filterMenuItems } from "@/src/features/menu/menu-search";
import {
  appearance,
  controls,
  layout,
  radius,
  space,
  textStyles,
  fontSize,
} from "@/src/constants/appearance";
import { DeleteAction } from "@/src/components/forms/DeleteAction";
import { deleteMenuCategory, deleteMenuItem } from "@/src/features/menu/menu.service";
import { staffReadCache } from "@/src/cache/read-cache";
import MenuItemEditor from "@/src/features/menu/MenuItemEditor";
import CategoryEditor from "@/src/features/menu/CategoryEditor";
import { FormButton } from "@/src/components/forms/EditorForm";
import { useCallback, useMemo, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { useFocusEffect } from "expo-router";

import { SafeAreaView } from "react-native-screens/experimental";

import PermissionGuard from "@/src/components/PermissionGuard";

import { PERMISSIONS } from "@/src/constants/permissions";

import { useRole } from "@/src/features/members/useRole";

import { getMenuCategories, getMenuItems } from "@/src/features/menu/menu-cache.service";

import type { MenuCategory, MenuItem } from "@/src/features/menu/menu.types";

function MenuContent() {
  const { businessId, hasPermission } = useRole();
  const { width, fontScale } = useWindowDimensions();

  const [managing, setManaging] = useState(false);
  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const offline = useOffline();
  const canManage = hasPermission(PERMISSIONS.MANAGE_MENU);
  const [editor, setEditor] = useState<{ item: MenuItem | null } | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);

  const [categories, setCategories] = useState<MenuCategory[]>([]);

  const [items, setItems] = useState<MenuItem[]>([]);

  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  /*
   * =====================================================
   * LOAD MENU
   * =====================================================
   */

  const loadMenu = useCallback(
    async (showLoading = true) => {
      if (!businessId) {
        return;
      }

      try {
        if (showLoading) setLoading(true);

        const [categoryData, itemData] = await Promise.all([
          getMenuCategories(businessId),

          getMenuItems(businessId),
        ]);

        setCategories(categoryData);

        setItems(itemData);

        setSelectedCategoryId((current) =>
          categoryData.some((category) => category.id === current) ? current : null,
        );
      } catch (error) {
        console.error("Failed to load menu:", error);

        Alert.alert("Unable to load menu", error instanceof Error ? error.message : "Please try again.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [businessId],
  );

  useFocusEffect(
    useCallback(() => {
      void loadMenu();
    }, [loadMenu]),
  );

  /*
   * =====================================================
   * FILTER ITEMS
   * =====================================================
   */

  const visibleItems = useMemo(
    () => filterMenuItems(items, categories, selectedCategoryId, search),
    [items, categories, selectedCategoryId, search],
  );
  const hasPhotos = visibleItems.some((item) => item.imageUrl?.trim());
  const columns = !hasPhotos || width / fontScale < 340 ? 1 : width / fontScale >= layout.tablet ? 3 : 2;
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId);

  function refreshMenu() {
    staffReadCache.clear();
    void loadMenu(false);
  }

  function refreshFromControl() {
    setRefreshing(true);
    refreshMenu();
  }

  function showCategory(id: string) {
    setSearch("");
    setSelectedCategoryId(id);
    refreshMenu();
  }

  return (
    <SafeAreaView edges={{ top: true, left: true, right: true, bottom: true }} style={styles.screen}>
      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <WorkspaceHeader
          root
          title="Menu"
          action={
            <View style={styles.headerActions}>
              {canManage && !offline && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: managing }}
                  style={styles.edit}
                  onPress={() => setManaging((value) => !value)}
                >
                  <Text style={styles.editLabel}>{managing ? "Done" : "Manage"}</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh menu"
                onPress={refreshFromControl}
                disabled={loading || refreshing}
                style={styles.refresh}
              >
                {refreshing ? (
                  <ActivityIndicator color={appearance.accent} />
                ) : (
                  <StaffIcon name="refresh" size={22} />
                )}
              </Pressable>
            </View>
          }
        />
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={appearance.accent} />
            <Text style={styles.muted}>Loading menu…</Text>
          </View>
        ) : (
          <>
            <MenuFilters
              search={search}
              onSearch={setSearch}
              categories={categories}
              categoryId={selectedCategoryId}
              onCategoryChange={setSelectedCategoryId}
              resultCount={visibleItems.length}
            />
            {canManage && offline && <Text style={styles.muted}>Reconnect to edit the menu.</Text>}
            {canManage && managing && !offline && (
              <View style={styles.toolbar}>
                <View style={styles.tool}>
                  <FormButton
                    label="Add dish"
                    disabled={categories.length === 0}
                    onPress={() => setEditor({ item: null })}
                  />
                </View>
                <View style={styles.tool}>
                  <FormButton label="Add category" secondary onPress={() => setAddingCategory(true)} />
                </View>
                {selectedCategory && !search.trim() && (
                  <DeleteAction
                    iconOnly
                    label="Delete category"
                    name={selectedCategory.name}
                    detail="Move or delete all dishes in this category first."
                    onDelete={async () => {
                      if (!businessId || !hasPermission(PERMISSIONS.MANAGE_MENU))
                        throw new Error("You no longer have permission to delete categories.");
                      await deleteMenuCategory(businessId, selectedCategory.id);
                    }}
                    onDeleted={refreshMenu}
                  />
                )}
              </View>
            )}
            <FlatList
              key={columns}
              numColumns={columns}
              contentInsetAdjustmentBehavior="never"
              columnWrapperStyle={columns > 1 ? styles.columns : undefined}
              data={visibleItems}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  tintColor={appearance.accent}
                  onRefresh={refreshFromControl}
                />
              }
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Text style={styles.name}>
                    {search.trim() ? "No matching dishes" : "No dishes in this view"}
                  </Text>
                  {search.trim() ? (
                    <Text style={styles.muted}>Try a dish name, ingredient, or category.</Text>
                  ) : canManage && categories.length === 0 ? (
                    <Text style={styles.muted}>
                      Choose Manage, then add a category to start adding dishes.
                    </Text>
                  ) : null}
                </View>
              }
              renderItem={({ item }) => (
                <View
                  style={[
                    styles.card,
                    !hasPhotos && styles.row,
                    columns === 2 && styles.pair,
                    columns === 3 && styles.trio,
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${item.name}${item.popular ? ", popular" : ""}`}
                    onPress={() => {
                      Keyboard.dismiss();
                      setSelectedDish(item);
                    }}
                    style={({ pressed }) => [styles.dish, pressed && styles.pressed]}
                  >
                    {hasPhotos && <DishPhoto item={item} style={styles.thumbnail} decorative />}
                    <View style={styles.details}>
                      {!selectedCategoryId && categoryNames.has(item.categoryId) && (
                        <Text numberOfLines={1} style={styles.category}>
                          {categoryNames.get(item.categoryId)}
                        </Text>
                      )}
                      <Text style={styles.name}>{item.name}</Text>
                      {!hasPhotos && !!item.description && (
                        <Text numberOfLines={2} style={styles.muted}>
                          {item.description}
                        </Text>
                      )}
                      <View style={styles.meta}>
                        <Text style={styles.price}>₹{item.price.toFixed(2)}</Text>
                        <DishAvailability available={item.available} />
                        {item.popular && <Text style={styles.popular}>Popular</Text>}
                      </View>
                    </View>
                  </Pressable>
                  {canManage && managing && !offline && (
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${item.name}`}
                        onPress={() => setEditor({ item })}
                        style={styles.edit}
                      >
                        <Text style={styles.editLabel}>Edit</Text>
                      </Pressable>
                      <DeleteAction
                        iconOnly
                        label="Delete dish"
                        name={item.name}
                        detail="This dish will be removed from the menu for future orders."
                        onDelete={async () => {
                          if (!businessId || !hasPermission(PERMISSIONS.MANAGE_MENU))
                            throw new Error("You no longer have permission to delete dishes.");
                          await deleteMenuItem(businessId, item.id);
                        }}
                        onDeleted={refreshMenu}
                      />
                    </View>
                  )}
                </View>
              )}
            />
          </>
        )}
      </KeyboardAvoidingView>
      {selectedDish && (
        <DishDetails
          key={selectedDish.id}
          item={selectedDish}
          category={categoryNames.get(selectedDish.categoryId)}
          onClose={() => setSelectedDish(null)}
        />
      )}
      {canManage && editor && (
        <MenuItemEditor
          item={editor.item}
          categories={categories}
          initialCategoryId={selectedCategoryId}
          nextSortOrder={Math.max(0, ...items.map((item) => item.sortOrder)) + 1}
          onClose={() => setEditor(null)}
          onSaved={(id) => {
            setEditor(null);
            showCategory(id);
          }}
        />
      )}
      {canManage && addingCategory && (
        <CategoryEditor
          nextSortOrder={Math.max(0, ...categories.map((category) => category.sortOrder)) + 1}
          onClose={() => setAddingCategory(false)}
          onSaved={(id) => {
            setAddingCategory(false);
            showCategory(id);
          }}
        />
      )}
    </SafeAreaView>
  );
}

export default function MenuScreen() {
  return (
    <PermissionGuard permission={PERMISSIONS.VIEW_MENU}>
      <MenuContent />
    </PermissionGuard>
  );
}

const styles = StyleSheet.create({
  screen: controls.page,
  content: { flex: 1, paddingHorizontal: space.gutter },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
  headerActions: { flexDirection: "row", gap: space.sm },
  refresh: { width: layout.target, height: layout.target, alignItems: "center", justifyContent: "center" },
  toolbar: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md },
  tool: { flex: 1 },
  list: { paddingBottom: space.section },
  columns: { columnGap: "4%" },
  card: { marginBottom: space.xl, width: "100%" },
  row: { ...controls.divider, gap: space.sm, paddingBottom: space.lg, marginBottom: space.lg },
  pair: { width: "48%" },
  trio: { width: "30.66%" },
  dish: { flex: 1, gap: space.sm },
  pressed: controls.pressed,
  thumbnail: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.panel },
  details: { gap: space.xs },
  category: { ...textStyles.detail, fontSize: fontSize.caption },
  name: { ...textStyles.section, fontSize: fontSize.item },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  muted: textStyles.detail,
  price: textStyles.amount,
  popular: { color: appearance.accent, fontSize: fontSize.caption, fontWeight: "600" },
  actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.xs },
  edit: { minWidth: layout.target, minHeight: layout.target, alignItems: "center", justifyContent: "center" },
  editLabel: { color: appearance.accent, fontWeight: "600", fontSize: fontSize.body },
  empty: { paddingVertical: space.xl, gap: space.sm },
});
