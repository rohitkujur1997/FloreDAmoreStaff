import { printKitchenTicket, type KitchenTicket } from "@/src/features/printers/printer.service";
import { DishDetails, DishPhoto } from "@/src/features/menu/DishDetails";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { MenuFilters } from "@/src/features/menu/MenuFilters";
import { filterMenuItems } from "@/src/features/menu/menu-search";
import { appearance } from '@/src/constants/appearance';
import {
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    ActivityIndicator,
    Alert,
    SectionList,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

import {
    router,
    useFocusEffect,
    useLocalSearchParams,
} from "expo-router";

import {
    SafeAreaView,
} from "react-native-safe-area-context";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
    PERMISSIONS,
} from "@/src/constants/permissions";

import {
    useRole,
} from "@/src/features/members/useRole";
import { useAuth } from "@/src/features/auth/useAuth";

import {
    getFreshMenuCategories,
    getFreshMenuItems,
} from "@/src/features/menu/menu-cache.service";

import type {
    MenuCategory,
    MenuItem,
} from "@/src/features/menu/menu.types";

import {
    getOrder,
    createOrder,
    saveOrderItems,
} from "@/src/features/orders/order.service";

import type {
    CafeOrder,
    OrderItem,
} from "@/src/features/orders/order.types";

type QuantityMap =
  Record<
    string,
    number
  >;

function AddItemsContent() {
  const { user } = useAuth();
  const {
    businessId,
  } = useRole();

  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const isNewOrder = orderId === "new";
  const createdOrder = useRef<{ businessId: string; userId: string; orderId: string } | null>(null);
  const saveInProgress = useRef(false);

  const [
    categories,
    setCategories,
  ] =
    useState<
      MenuCategory[]
    >([]);

  const [
    items,
    setItems,
  ] =
    useState<
      MenuItem[]
    >([]);

  const [
    quantities,
    setQuantities,
  ] =
    useState<QuantityMap>(
      {}
    );

  const [orderSnapshot, setOrderSnapshot] = useState<Pick<CafeOrder, "status" | "updatedAt" | "coupon"> | null>(null);
  const orderStatus = orderSnapshot?.status;
  const [search, setSearch] = useState("");
  const [
    selectedCategoryId,
    setSelectedCategoryId,
  ] =
    useState<
      string | null
    >(null);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  /*
   * =====================================================
   * LOAD
   * =====================================================
   */

  const load =
    useCallback(
      async () => {
        if (
          !businessId ||
          !orderId
        ) {
          return;
        }

        try {
          setLoading(
            true
          );

          const [
            categoriesData,
            menuItemsData,
          ] =
            await Promise.all([
              getFreshMenuCategories(
                businessId
              ),

              getFreshMenuItems(
                businessId
              ),

            ]);

          const order = isNewOrder
            ? null
            : await getOrder(businessId, orderId);

          if (!isNewOrder && !order) {
            throw new Error(
              "Order not found."
            );
          }

          setCategories(
            categoriesData
          );

          const priorItems = new Map(order?.items.map(item => [item.menuItemId, item]));
          const menuIds = new Set(menuItemsData.map(item => item.id));
          const savedDishes: MenuItem[] = [];
          for (const item of priorItems.values()) {
            if (menuIds.has(item.menuItemId)) continue;
            savedDishes.push({
              id: item.menuItemId, businessId, name: item.name, categoryId: "", description: null,
              imageUrl: null, price: item.unitPrice, taxMode: item.taxMode ?? "inclusive",
              taxRate: item.taxRate ?? 0, taxName: item.taxName ?? "",
              available: false, active: false, favourite: false, trackStock: false, stockQuantity: null,
              sortOrder: 0, createdAt: null, updatedAt: null,
            });
          }
          setItems([
            ...menuItemsData.map(item => {
              const prior = priorItems.get(item.id);
              return prior ? { ...item, name: prior.name, price: prior.unitPrice } : item;
            }),
            ...savedDishes,
          ]);
          setOrderSnapshot(order);

          setSelectedCategoryId(current => categoriesData.some(category => category.id === current) ? current : null);

          const initialQuantities:
            QuantityMap =
              {};

          order?.items.forEach(
            (
              orderItem
            ) => {
              initialQuantities[
                orderItem.menuItemId
              ] =
                orderItem.quantity;
            }
          );

          setQuantities(
            initialQuantities
          );
        } catch (
          error
        ) {
          console.error(
            "Failed to load add items:",
            error
          );

          Alert.alert(
            "Unable to load menu",
            error instanceof Error
              ? error.message
              : "Please try again."
          );
        } finally {
          setLoading(
            false
          );
        }
      },
      [
        businessId,
        orderId,
        isNewOrder,
      ]
    );

  useFocusEffect(
    useCallback(
      () => {
        void load();
      },
      [
        load,
      ]
    )
  );

  /*
   * =====================================================
   * FILTER
   * =====================================================
   */

  const visibleItems = useMemo(
    () => filterMenuItems(items.filter(item => item.active), categories, selectedCategoryId, search),
    [items, categories, selectedCategoryId, search],
  );

  /*
   * =====================================================
   * CART
   * =====================================================
   */

  const cartItems =
    useMemo(
      () => {
        return items.filter(
          (item) =>
            (
              quantities[
                item.id
              ] ?? 0
            ) > 0
        );
      },
      [
        items,
        quantities,
      ]
    );

  const totalQuantity =
    useMemo(
      () =>
        cartItems.reduce(
          (
            total,
            item
          ) =>
            total +
            (
              quantities[
                item.id
              ] ?? 0
            ),
          0
        ),
      [
        cartItems,
        quantities,
      ]
    );

  const subtotal =
    useMemo(
      () =>
        cartItems.reduce(
          (
            total,
            item
          ) => {
            const quantity =
              quantities[
                item.id
              ] ?? 0;

            return (
              total +
              item.price *
                quantity
            );
          },
          0
        ),
      [
        cartItems,
        quantities,
      ]
    );

  /*
   * =====================================================
   * QUANTITY
   * =====================================================
   */

  function increaseQuantity(
    item: MenuItem
  ) {
    if (
      !item.available
    ) {
      return;
    }

    setQuantities(
      (
        current
      ) => ({
        ...current,

        [item.id]:
          (
            current[
              item.id
            ] ?? 0
          ) + 1,
      })
    );
  }

  function decreaseQuantity(
    item: MenuItem
  ) {
    setQuantities(
      (
        current
      ) => {
        const quantity =
          current[
            item.id
          ] ?? 0;

        const next =
          Math.max(
            0,
            quantity - 1
          );

        return {
          ...current,

          [item.id]:
            next,
        };
      }
    );
  }

  /*
   * =====================================================
   * SAVE
   * =====================================================
   */

  async function handleSave() {
    if (
      !businessId ||
      !orderId ||
      saveInProgress.current
    ) {
      return;
    }

    saveInProgress.current = true;
    try {
      setSaving(
        true
      );

      const orderItems:
        OrderItem[] =
          cartItems.map(
            (
              item
            ) => {
              const quantity =
                quantities[
                  item.id
                ] ?? 0;

              const lineTotal =
                Math.round(
                  item.price *
                    quantity *
                    100
                ) / 100;

              return {
                id:
                  item.id,

                menuItemId:
                  item.id,

                name:
                  item.name,

                unitPrice:
                  item.price,

                taxMode: item.taxMode,
                taxRate: item.taxRate,
                taxName: item.taxName,

                quantity,

                notes:
                  null,

                lineTotal,
              };
            }
          );

      if ((isNewOrder || orderStatus === "billing") && orderItems.length === 0) {
        throw new Error("Add at least one item to continue.");
      }

      let targetOrderId = orderId;

      if (isNewOrder) {
        if (!user) throw new Error("Sign in again to create an order.");

        const draft = createdOrder.current;
        if (draft?.businessId === businessId && draft.userId === user.uid) {
          targetOrderId = draft.orderId;
        } else {
          targetOrderId = await createOrder({ businessId, userId: user.uid });
          createdOrder.current = { businessId, userId: user.uid, orderId: targetOrderId };
        }
      }

      const ticket = await saveOrderItems({
        businessId,
        orderId: targetOrderId,
        expectedStatus: orderStatus,
        expectedUpdatedAt: orderSnapshot?.updatedAt,
        items:
          orderItems,
      });

      if (isNewOrder) {
        router.replace({
          pathname: "/(pos)/orders/[orderId]",
          params: { orderId: targetOrderId },
        });
      } else {
        router.dismissTo({ pathname: "/(pos)/orders/[orderId]", params: { orderId: targetOrderId } });
      }
      if (ticket?.items.length) void sendKitchenTicket(businessId, ticket);
    } catch (
      error
    ) {
      console.error(
        "Failed to save order items:",
        error
      );

      Alert.alert(
        "Unable to save items",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      saveInProgress.current = false;
      setSaving(
        false
      );
    }
  }

  /*
   * =====================================================
   * LOADING
   * =====================================================
   */

  async function sendKitchenTicket(branchId: string, ticket: KitchenTicket) {
    try {
      await printKitchenTicket(branchId, ticket);
    } catch (error) {
      Alert.alert("Order saved · KOT print failed", error instanceof Error ? error.message : "Check the kitchen printer and try again.", [
        { text: "Close", style: "cancel" },
        { text: "Retry KOT", onPress: () => void sendKitchenTicket(branchId, ticket) },
      ]);
    }
  }

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  function openDish(item: MenuItem) {
    Keyboard.dismiss();
    setSelectedDish(item);
  }

  const remainingItems = visibleItems.filter(item => !(quantities[item.id] > 0));
  const sections = [
    ...(cartItems.length > 0 ? [{ key: "selected", title: "Your order", data: cartItems }] : []),
    { key: "menu", title: "Menu", data: remainingItems },
  ];
  const saveDisabled = saving ||
    (!isNewOrder && (!orderStatus || orderStatus === "paid" || orderStatus === "cancelled")) ||
    ((isNewOrder || orderStatus === "billing") && cartItems.length === 0);
  const title = isNewOrder ? "New order" : "Edit items";
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <WorkspaceHeader title={title} />
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={appearance.gold} />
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
            <SectionList
              sections={sections}
              stickySectionHeadersEnabled={false}
              keyExtractor={item => item.id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.list}
              renderSectionHeader={({ section }) => (
                <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
              )}
              ListFooterComponent={remainingItems.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.muted}>
                    {visibleItems.length > 0 ? "All dishes in this view are in your order."
                      : search.trim() ? "No matching dishes. Try a dish name, ingredient, or category."
                      : "No dishes in this view."}
                  </Text>
                </View>
              ) : null}
              renderItem={({ item }) => {
                const quantity = quantities[item.id] ?? 0;
                const stepper = (
                  <View style={styles.quantityContainer}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove one ${item.name}`}
                      disabled={quantity === 0 || saving}
                      onPress={() => decreaseQuantity(item)}
                      style={[styles.quantityButton, (quantity === 0 || saving) && styles.disabled]}
                    >
                      <Text style={styles.quantityText}>−</Text>
                    </Pressable>
                    <Text style={styles.quantity} accessibilityLabel={`${quantity} selected`}>{quantity}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Add one ${item.name}`}
                      disabled={!item.available || saving}
                      onPress={() => increaseQuantity(item)}
                      style={[styles.quantityButton, styles.addButton, (!item.available || saving) && styles.disabled]}
                    >
                      <Text style={[styles.quantityText, styles.addText]}>+</Text>
                    </Pressable>
                  </View>
                );

                if (quantity > 0) {
                  return (
                    <View style={[styles.itemCard, styles.selectedCard]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View details for ${item.name}`}
                        onPress={() => openDish(item)}
                        style={[styles.itemInfo, styles.selectedDetails]}
                      >
                        <Text style={styles.selectedName}>{item.name} <Text style={styles.dishChevron}>›</Text></Text>
                        <Text style={styles.price}>₹{(item.price * quantity).toFixed(2)}</Text>
                      </Pressable>
                      {stepper}
                    </View>
                  );
                }

                return (
                  <View style={styles.itemCard}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`View details for ${item.name}`}
                      onPress={() => openDish(item)}
                      style={styles.dishHeading}
                    >
                      {item.imageUrl ? <DishPhoto item={item} style={styles.dishImage} decorative /> : null}
                      <View style={styles.itemInfo}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        {item.description ? <Text style={styles.muted} numberOfLines={2}>{item.description}</Text> : null}
                      </View>
                      <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.dishChevron}>›</Text>
                    </Pressable>
                    <View style={styles.dishControls}>
                      <View style={styles.itemInfo}>
                        <Text style={styles.price}>₹{item.price.toFixed(2)}</Text>
                        {!item.available && <Text style={styles.unavailable}>Unavailable</Text>}
                      </View>
                      {stepper}
                    </View>
                  </View>
                );
              }}
            />
            {orderStatus === "billing" && cartItems.length === 0 ? (
              <Text style={styles.checkoutHint}>Keep at least one dish, or go back to cancel checkout.</Text>
            ) : orderSnapshot?.coupon && (
              <Text style={styles.checkoutHint}>Changing dishes removes the applied coupon. You can reapply it at checkout.</Text>
            )}
            <View style={styles.footer}>
              <View style={styles.total}>
                <Text style={styles.footerLabel}>Subtotal · {totalQuantity} {totalQuantity === 1 ? "item" : "items"}</Text>
                <Text style={styles.subtotal}>₹{subtotal.toFixed(2)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={saveDisabled}
                onPress={handleSave}
                style={[styles.saveButton, saveDisabled && styles.disabled]}
              >
                {saving
                  ? <ActivityIndicator color={appearance.cream} />
                  : <Text style={styles.saveText}>{isNewOrder ? "Create order" : "Save items"}</Text>}
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
      {selectedDish && (
        <DishDetails
          key={selectedDish.id}
          item={selectedDish}
          category={categories.find(category => category.id === selectedDish.categoryId)?.name}
          onClose={() => setSelectedDish(null)}
        />
      )}
    </SafeAreaView>
  );
}

export default function AddItemsScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { hasPermission } = useRole();
  const permission = orderId === "new" && !hasPermission(PERMISSIONS.CREATE_ORDER)
    ? PERMISSIONS.CREATE_ORDER
    : PERMISSIONS.UPDATE_ORDER;
  return (
    <PermissionGuard
      permission={permission}
    >
      <AddItemsContent />
    </PermissionGuard>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background },
  content: { flex: 1, paddingHorizontal: 20 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  list: { paddingBottom: 12 },
  sectionTitle: { color: appearance.cream, fontSize: 17, fontWeight: "700", marginTop: 4, marginBottom: 10 },
  empty: { alignItems: "center", padding: 28, gap: 6 },
  itemCard: {
    padding: 14, gap: 12, marginBottom: 10, borderRadius: 18, borderWidth: 1,
    borderColor: appearance.border, backgroundColor: appearance.surface,
  },
  selectedCard: { flexDirection: "row", alignItems: "center", borderColor: "#A8894F", backgroundColor: "#193625" },
  selectedDetails: { minHeight: 44, justifyContent: "center" },
  selectedName: { color: appearance.cream, fontSize: 15, fontWeight: "700" },
  dishChevron: { color: appearance.gold, fontSize: 20 },
  dishHeading: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 },
  dishImage: { width: 72, aspectRatio: 3 / 2, borderRadius: 12 },
  itemInfo: { flex: 1, gap: 4 },
  itemName: { color: appearance.cream, fontSize: 20, fontFamily: appearance.displayFont },
  muted: { color: appearance.muted, fontSize: 13, lineHeight: 18 },
  dishControls: {
    flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: appearance.border,
  },
  price: { color: appearance.gold, fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  unavailable: { color: "#E5A5A5", fontSize: 12 },
  quantityContainer: {
    flexDirection: "row", alignItems: "center", borderRadius: 14, padding: 2,
    backgroundColor: appearance.background,
  },
  quantityButton: {
    width: 44, height: 44, borderRadius: 12, justifyContent: "center", alignItems: "center",
    backgroundColor: appearance.surfaceRaised,
  },
  addButton: { backgroundColor: appearance.gold },
  quantityText: { color: appearance.cream, fontSize: 22, fontWeight: "600" },
  addText: { color: appearance.background },
  quantity: { minWidth: 32, textAlign: "center", color: appearance.cream, fontWeight: "700", fontVariant: ["tabular-nums"] },
  disabled: { opacity: 0.42 },
  checkoutHint: { color: appearance.muted, fontSize: 13, lineHeight: 18, paddingVertical: 6 },
  footer: {
    flexDirection: "row", alignItems: "center", gap: 8, padding: 10, marginTop: 4, marginBottom: 8,
    backgroundColor: appearance.cream, borderRadius: 18,
  },
  total: { flex: 1, gap: 3, paddingLeft: 4 },
  footerLabel: { color: appearance.olive, fontSize: 12, fontWeight: "600" },
  subtotal: { color: appearance.background, fontSize: 22, fontWeight: "700", fontVariant: ["tabular-nums"] },
  saveButton: {
    minHeight: 50, minWidth: 126, paddingHorizontal: 14, borderRadius: 12,
    alignItems: "center", justifyContent: "center", backgroundColor: appearance.background,
  },
  saveText: { color: appearance.cream, fontWeight: "800", fontSize: 14 },
});
