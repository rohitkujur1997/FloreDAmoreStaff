import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import PermissionGuard from "@/src/components/PermissionGuard";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { FormButton } from "@/src/components/forms/EditorForm";
import { appearance, controls, radius, space, textStyles, fontSize } from "@/src/constants/appearance";
import { PERMISSIONS } from "@/src/constants/permissions";
import { useAuth } from "@/src/features/auth/useAuth";
import { buildPrintableBill } from "@/src/features/billing/bill-formatter.service";
import type { PrintableBill } from "@/src/features/billing/bill.types";
import { completePayment, startBilling } from "@/src/features/billing/billing.service";
import type { PaymentMethod } from "@/src/features/billing/billing.types";
import { ReceiptPreview } from "@/src/features/billing/ReceiptPreview";
import { getReceiptBranchName } from "@/src/features/branches/branch.service";
import OrderCouponCard from "@/src/features/coupons/components/OrderCouponCard";
import BillCustomerCard from "@/src/features/customers/BillCustomerCard";
import { getBillCustomer } from "@/src/features/customers/customer.service";
import { useRole } from "@/src/features/members/useRole";
import { OrderItemDetails } from "@/src/features/orders/OrderItemDetails";
import { cancelCheckout, cancelOrder, getOrder, isOrderWaitingForSync } from "@/src/features/orders/order.service";
import type { CafeOrder, OrderItem } from "@/src/features/orders/order.types";
import { canEditOrderCustomer, formatOrderStatus } from "@/src/features/orders/order.utils";

const receiptBusiness = {
  name: "Flore D Amore - Brewing Coffee & Love",
  addressLines: ["Mig 27, Sector B, Indrapuri", "Bhopal (462022)"],
  state: "Madhya Pradesh",
  stateCode: "23",
  phone: "9009990488",
  gstin: "23AAMCK3378E1ZH",
  fssai: "30251201122389",
};

const paymentMethods: Record<PaymentMethod, string> = { cash: "Cash", upi: "UPI", card: "Card" };
const money = (value: number) => `₹${value.toFixed(2)}`;
const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Please try again.";

type OrderAlert = {
  title: string;
  message: string;
  amount?: string;
  success?: boolean;
  action?: { label: string; run: () => void };
  dismissLabel?: string;
};

function OrderContent({ orderId }: { orderId: string }) {
  const { user } = useAuth();
  const { businessId, hasPermission } = useRole();
  const [order, setOrder] = useState<CafeOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const refreshVersion = useRef(0);
  const scroll = useRef<ScrollView>(null);
  const [working, setWorking] = useState<string | null>(null);
  const operation = useRef(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [savingCoupon, setSavingCoupon] = useState(false);
  const editingOrder = savingCustomer || savingCoupon;
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [couponExpanded, setCouponExpanded] = useState(false);
  const [selectedItem, setSelectedItem] = useState<OrderItem | null>(null);
  const [alert, setAlert] = useState<OrderAlert | null>(null);
  const [receipt, setReceipt] = useState<PrintableBill | null>(null);
  const receiptAfterDismiss = useRef<PrintableBill | null>(null);

  const notify = useCallback((title: string, message: string) => setAlert({ title, message }), []);

  const refreshOrder = useCallback(async () => {
    if (!businessId || !orderId) {
      setLoading(false);
      return;
    }
    const version = ++refreshVersion.current;
    setRefreshing(true);
    try {
      const result = await getOrder(businessId, orderId);
      if (version === refreshVersion.current) setOrder(result);
    } catch (error) {
      if (version === refreshVersion.current) notify("Unable to load order", errorMessage(error));
    } finally {
      if (version === refreshVersion.current) {
        setRefreshing(false);
        setLoading(false);
      }
    }
  }, [businessId, orderId, notify]);

  useFocusEffect(useCallback(() => { void refreshOrder(); }, [refreshOrder]));

  function finishAlertDismissal() {
    if (receiptAfterDismiss.current) {
      setReceipt(receiptAfterDismiss.current);
      receiptAfterDismiss.current = null;
    }
  }

  async function run(label: string, failureTitle: string, task: () => Promise<void>) {
    if (operation.current || editingOrder || refreshing) return;
    operation.current = true;
    setWorking(label);
    try {
      await task();
    } catch (error) {
      notify(failureTitle, errorMessage(error));
    } finally {
      operation.current = false;
      setWorking(null);
    }
  }

  function openReceipt(paidOrder: CafeOrder, fromAlert = false) {
    void run("Opening bill…", "Unable to open bill", async () => {
      const savedOrder = paidOrder.paidAt ? paidOrder : await getOrder(paidOrder.businessId, paidOrder.id);
      if (!savedOrder || savedOrder.status !== "paid") {
        throw new Error("The paid order is unavailable. Try opening the bill again.");
      }

      const [customer, branchName] = await Promise.all([
        savedOrder.customerId ? getBillCustomer(savedOrder.businessId, savedOrder.customerId).catch(() => null) : null,
        getReceiptBranchName(savedOrder.businessId).catch(() => savedOrder.businessId),
      ]);
      const bill = buildPrintableBill({ order: savedOrder, business: receiptBusiness, customer, branchName });
      setOrder(savedOrder);
      if (fromAlert && Platform.OS === "ios") {
        // Wait for the native alert modal to dismiss before presenting the receipt.
        receiptAfterDismiss.current = bill;
      } else {
        setReceipt(bill);
      }
      setAlert(null);
    });
  }

  function reviewPayment(current: CafeOrder, method: PaymentMethod) {
    if (!businessId || !user) return;
    const amount = money(current.grandTotal);
    setAlert({
      title: "Confirm payment",
      amount,
      message: `Order #${current.orderNumber} · ${paymentMethods[method]}. Confirm once you’ve received the payment.`,
      dismissLabel: "Go back",
      action: {
        label: "Mark as paid",
        run: () => {
          void run("Recording payment…", "Unable to complete payment", async () => {
            let paymentId: string;
            try {
              paymentId = await completePayment({
                businessId,
                orderId: current.id,
                userId: user.uid,
                method,
                expectedTotal: current.grandTotal,
              });
            } catch (error) {
              await refreshOrder();
              throw error;
            }

            const paidOrder: CafeOrder = { ...current, status: "paid", paymentId, paymentMethod: method, paidAt: null };
            setOrder(paidOrder);
            const pending = await isOrderWaitingForSync(businessId, current.id).catch(() => false);
            setAlert({
              title: pending ? "Payment saved on this device" : "Payment complete",
              amount,
              message: `Order #${current.orderNumber} · Paid via ${paymentMethods[method]}${pending ? ". The bill will sync automatically when the register reconnects." : ""}`,
              success: true,
              dismissLabel: "Done",
              action: { label: "View & print bill", run: () => openReceipt(paidOrder, true) },
            });
          });
        },
      },
    });
  }

  const canBill = hasPermission(PERMISSIONS.CREATE_BILL);
  const canEdit = hasPermission(PERMISSIONS.UPDATE_ORDER);
  const busy = !!working || editingOrder || refreshing;
  const billing = order?.status === "billing";
  const paid = order?.status === "paid";
  useEffect(() => {
    if (billing || paid) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [billing, paid]);
  const active = !!order && !paid && order.status !== "cancelled";
  const checkoutReady = !!order?.items.length && canBill;
  const itemCount = order?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;

  function leaveCheckout(current: CafeOrder) {
    if (!businessId) return;
    const leave = () => {
      setAlert(null);
      void run("Leaving checkout…", "Unable to cancel checkout", async () => {
        await cancelCheckout({ businessId, orderId: current.id });
        setPaymentMethod(null);
        setCouponExpanded(false);
        await refreshOrder();
      });
    };
    if (current.coupon) {
      setAlert({
        title: "Cancel checkout?",
        message: "The order stays open and its coupon is removed.",
        dismissLabel: "Stay in checkout",
        action: { label: "Cancel checkout", run: leave },
      });
    } else {
      leave();
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <WorkspaceHeader title={order ? `Order #${order.orderNumber}` : "Order"} subtitle={order?.tableName ?? undefined} />
      </View>
      {loading ? (
        <View style={styles.empty}><ActivityIndicator accessibilityLabel="Loading order" color={appearance.accent} /></View>
      ) : !order || !businessId ? (
        <View style={styles.empty}>
          <Text style={styles.title}>{businessId ? "Order unavailable" : "Business not available"}</Text>
          {businessId && <FormButton label="Reload order" onPress={() => void refreshOrder()} secondary />}
        </View>
      ) : (
        <>
          <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.overview}>
              <View style={styles.overviewText}>
                <Text style={styles.status}>{formatOrderStatus(order.status)}</Text>
                <Text style={styles.muted}>{paid && order.paymentMethod
                  ? `Paid via ${paymentMethods[order.paymentMethod]}`
                  : `${itemCount} ${itemCount === 1 ? "item" : "items"}`}</Text>
              </View>
              <View style={styles.amountBlock}>
                <Text style={styles.muted}>{paid ? "Amount paid" : billing ? "Amount due" : "Order total"}</Text>
                <Text style={[styles.amount, paid && styles.paid]}>{money(order.grandTotal)}</Text>
              </View>
            </View>

            {billing && canBill && (
              <>
                <View style={styles.card}>
                  <Text accessibilityRole="header" style={styles.title}>Payment method</Text>
                  <View style={styles.methods} accessibilityRole="radiogroup">
                    {(Object.keys(paymentMethods) as PaymentMethod[]).map(method => {
                      const selected = method === paymentMethod;
                      return (
                        <Pressable
                          key={method}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected, disabled: busy }}
                          disabled={busy}
                          onPress={() => setPaymentMethod(method)}
                          style={[styles.method, selected && styles.selectedMethod]}
                        >
                          <Text style={[styles.methodText, selected && styles.selectedMethodText]}>
                            {selected ? "✓ " : ""}{paymentMethods[method]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                {!order.coupon && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: couponExpanded }}
                    onPress={() => setCouponExpanded(value => !value)}
                    style={styles.couponToggle}
                  >
                    <Text style={styles.link}>{couponExpanded ? "Hide coupon options" : "Add coupon"}</Text>
                    <StaffIcon name={couponExpanded ? "remove" : "add"} size={20} />
                  </Pressable>
                )}
              </>
            )}
            {billing && (order.coupon || (canBill && couponExpanded)) && (
              <OrderCouponCard
                businessId={businessId}
                orderId={order.id}
                appliedCoupon={order.coupon}
                disabled={busy || !canBill}
                onSavingChange={setSavingCoupon}
                onApplied={refreshOrder}
                onAlert={notify}
                onScanPress={() => router.push({ pathname: "/(pos)/orders/[orderId]/coupon", params: { orderId: order.id } })}
              />
            )}

            <View style={styles.card}>
              <Text accessibilityRole="header" style={styles.title}>Order items</Text>
              {order.items.length === 0 && <Text style={styles.muted}>No items added</Text>}
              {order.items.map(item => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.quantity} × ${item.name}, ${money(item.lineTotal)}. View item details`}
                  onPress={() => setSelectedItem(item)}
                  style={styles.item}
                >
                  <Text style={styles.quantity}>{item.quantity}×</Text>
                  <View style={styles.itemDescription}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.muted}>{money(item.unitPrice)} each</Text>
                    {!!item.notes && <Text style={styles.note}>{item.notes}</Text>}
                  </View>
                  <Text style={styles.itemName}>{money(item.lineTotal)}</Text>
                  <StaffIcon name="next" size={18} color={appearance.muted} />
                </Pressable>
              ))}
            </View>

            <View style={styles.card}>
              <Text accessibilityRole="header" style={styles.title}>Bill summary</Text>
              <BillRow label="Subtotal" amount={money(order.subtotal)} />
              {order.discountTotal > 0 && <BillRow label={order.coupon ? `Coupon · ${order.coupon.displayCode}` : "Discount"} amount={`−${money(order.discountTotal)}`} />}
              {order.taxTotal > 0 && <BillRow label="Tax" amount={money(order.taxTotal)} />}
              <BillRow label="Total" amount={money(order.grandTotal)} total />
            </View>

            {((canEditOrderCustomer(order.status) && canBill) || order.customerId) && (
              <BillCustomerCard
                key={order.id}
                businessId={businessId}
                order={order}
                disabled={busy || !canBill}
                onSavingChange={setSavingCustomer}
                onViewAnalytics={order.customerId && hasPermission(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS)
                  ? () => router.push({ pathname: "/(dashboard)/customers/[customerId]", params: { customerId: order.customerId! } })
                  : undefined}
                onSaved={(customerId, customerDisplayFields) => setOrder(current => current ? { ...current, customerId, customerDisplayFields } : current)}
              />
            )}

            {paid && <FormButton label="Back to orders" secondary onPress={() => router.dismissTo("/orders")} />}

            {active && (
              <View style={styles.management}>
                {billing && canEdit && <FormButton label="Cancel checkout" secondary disabled={busy} onPress={() => leaveCheckout(order)} />}
                {hasPermission(PERMISSIONS.CANCEL_ORDER) && (
                  <Pressable accessibilityRole="button" disabled={busy} style={styles.cancel} onPress={() => setAlert({
                    title: "Cancel order?",
                    message: "This order will move to your order history.",
                    dismissLabel: "Keep order",
                    action: {
                      label: "Cancel order",
                      run: () => {
                        setAlert(null);
                        void run("Cancelling order…", "Unable to cancel order", async () => {
                          await cancelOrder({ businessId, orderId: order.id });
                          await refreshOrder();
                        });
                      },
                    },
                  })}>
                    <Text style={styles.danger}>Cancel order</Text>
                  </Pressable>
                )}
              </View>
            )}
          </ScrollView>

          {(paid || (active && (checkoutReady || canEdit))) && (
            <View style={styles.footer}>
              {working && <Text accessibilityLiveRegion="polite" style={styles.muted}>{working}</Text>}
              {paid ? (
                <FormButton label="View & print bill" disabled={busy} onPress={() => openReceipt(order)} />
              ) : (
                <View style={styles.footerActions}>
                  {canEdit && <View style={styles.footerSecondary}>
                    <FormButton label={order.items.length ? "Edit items" : "Add items"} secondary={checkoutReady} disabled={busy}
                      onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]/add-items", params: { orderId: order.id } })} />
                  </View>}
                  {checkoutReady && <View style={styles.footerPrimary}>
                    {billing ? (
                      <FormButton label={paymentMethod ? `Review ${money(order.grandTotal)} payment` : "Choose payment method"}
                        disabled={busy || !paymentMethod} onPress={() => paymentMethod && reviewPayment(order, paymentMethod)} />
                    ) : (
                      <FormButton label={`Checkout · ${money(order.grandTotal)}`} disabled={busy} onPress={() => {
                        void run("Opening checkout…", "Unable to open checkout", async () => {
                          await startBilling({ businessId, orderId: order.id, tableId: order.tableId });
                          setPaymentMethod(null);
                          setCouponExpanded(false);
                          await refreshOrder();
                        });
                      }} />
                    )}
                  </View>}
                </View>
              )}
            </View>
          )}
        </>
      )}

      {order && selectedItem && <OrderItemDetails
        key={`${order.id}/${selectedItem.id}`}
        item={selectedItem}
        businessId={order.businessId}
        canViewMenu={hasPermission(PERMISSIONS.VIEW_MENU)}
        onClose={() => setSelectedItem(null)}
      />}

      <Modal
        visible={!!alert}
        transparent
        animationType="fade"
        onDismiss={finishAlertDismissal}
        onRequestClose={() => { if (!operation.current) setAlert(null); }}
      >
        {alert && <View style={styles.scrim}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogCenter} bounces={false}>
            <View style={styles.dialog} accessibilityViewIsModal>
              <Text accessibilityRole="header" style={[styles.dialogTitle, alert.success && styles.paid]}>{alert.title}</Text>
              {alert.amount && <Text style={[styles.amount, alert.success && styles.paid]}>{alert.amount}</Text>}
              <Text style={styles.dialogMessage}>{alert.message}</Text>
              {alert.action && <FormButton label={working ?? alert.action.label} disabled={!!working} onPress={alert.action.run} />}
              <FormButton label={alert.dismissLabel ?? "OK"} onPress={() => setAlert(null)} disabled={!!working} secondary={!!alert.action} />
            </View>
          </ScrollView>
        </View>}
      </Modal>

      {receipt && order && <ReceiptPreview bill={receipt} businessId={order.businessId} onClose={() => setReceipt(null)} />}
    </SafeAreaView>
  );
}

function BillRow({ label, amount, total }: { label: string; amount: string; total?: boolean }) {
  return (
    <View style={[styles.billRow, total && styles.billTotal]}>
      <Text style={[styles.muted, styles.billLabel, total && styles.itemName]}>{label}</Text>
      <Text style={total ? styles.amount : styles.itemName}>{amount}</Text>
    </View>
  );
}

export default function OrderScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { businessId } = useRole();
  return (
    <PermissionGuard permission={PERMISSIONS.VIEW_ORDERS}>
      <OrderContent key={`${businessId}/${orderId}`} orderId={orderId} />
    </PermissionGuard>
  );
}

const styles = StyleSheet.create({
  screen: controls.page,
  scroll: { flex: 1 },
  header: { paddingHorizontal: space.gutter },
  content: { paddingHorizontal: space.gutter, paddingBottom: 18, gap: 12 },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", padding: 18, gap: 12 },
  overview: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 16, borderRadius: radius.panel, backgroundColor: appearance.surfaceRaised },
  overviewText: { gap: 4, flexShrink: 1 },
  status: { color: appearance.text, fontWeight: "800", fontSize: fontSize.body },
  amountBlock: { alignItems: "flex-end", marginLeft: "auto", gap: 3 },
  amount: { color: appearance.accent, fontSize: fontSize.section, fontWeight: "800", fontVariant: ["tabular-nums"] },
  paid: { color: appearance.success },
  muted: { color: appearance.muted, fontSize: fontSize.caption },
  card: { ...controls.divider, paddingVertical: space.md, gap: space.sm },
  title: textStyles.section,
  methods: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  method: { flexGrow: 1, flexBasis: 76, alignItems: "center", justifyContent: "center", minHeight: 48, padding: 8, borderRadius: radius.control, borderWidth: 1, borderColor: appearance.border, backgroundColor: appearance.surfaceRaised },
  selectedMethod: { backgroundColor: appearance.accent, borderColor: appearance.accent },
  methodText: { color: appearance.text, fontWeight: "700", textAlign: "center" },
  selectedMethodText: { color: appearance.onAccent },
  couponToggle: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, borderRadius: radius.control, borderWidth: 1, borderColor: appearance.border },
  link: { color: appearance.accent, fontSize: fontSize.detail, fontWeight: "700" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: appearance.border },
  itemDescription: { flex: 1, gap: 3 },
  itemName: { color: appearance.text, fontSize: fontSize.detail, fontWeight: "700" },
  quantity: { color: appearance.accent, fontWeight: "800" },
  note: { color: appearance.accent, fontSize: fontSize.caption },
  billRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  billLabel: { flex: 1 },
  billTotal: { borderTopWidth: 1, borderTopColor: appearance.border, paddingTop: 8 },
  management: { gap: 6 },
  cancel: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  danger: { color: appearance.error, fontWeight: "700" },
  footer: { paddingHorizontal: space.gutter, paddingVertical: 10, gap: 6, borderTopWidth: 1, borderTopColor: appearance.border, backgroundColor: appearance.background },
  footerActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  footerSecondary: { flexGrow: 1, flexBasis: 88 },
  footerPrimary: { flexGrow: 2, flexBasis: 175 },
  scrim: { flex: 1, backgroundColor: appearance.scrim },
  dialogCenter: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24, paddingVertical: 48 },
  dialog: { width: "100%", maxWidth: 420, padding: 20, gap: 12, borderRadius: radius.panel, borderWidth: 1, borderColor: appearance.border, backgroundColor: appearance.surface },
  dialogTitle: { color: appearance.text, fontFamily: appearance.displayFont, fontSize: fontSize.title },
  dialogMessage: { color: appearance.muted, fontSize: fontSize.detail, lineHeight: 22, marginBottom: 4 },
});
