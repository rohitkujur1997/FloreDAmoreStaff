import { OrderItemDetails } from "@/src/features/orders/OrderItemDetails";
import type { OrderItem } from "@/src/features/orders/order.types";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { canEditOrderCustomer, formatOrderStatus } from "@/src/features/orders/order.utils";
import { appearance } from '@/src/constants/appearance';
import { getReceiptBranchName } from "@/src/features/branches/branch.service";
import {
  useCallback,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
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
  useAuth,
} from "@/src/features/auth/useAuth";

import {
  useRole,
} from "@/src/features/members/useRole";


import {
  getOrder,
  cancelCheckout,
  cancelOrder,
} from "@/src/features/orders/order.service";

import {
  completePayment,
  startBilling,
} from "@/src/features/billing/billing.service";

import type {
  PaymentMethod,
} from "@/src/features/billing/billing.types";

import {
  buildPrintableBill,
} from "@/src/features/billing/bill-formatter.service";

import { ReceiptPreview } from "@/src/features/billing/ReceiptPreview";
import type { PrintableBill } from "@/src/features/billing/bill.types";

import BillCustomerCard from "@/src/features/customers/BillCustomerCard";
import { getBillCustomer } from "@/src/features/customers/customer.service";

import OrderCouponCard from "@/src/features/coupons/components/OrderCouponCard";

import type {
  CafeOrder,
} from "@/src/features/orders/order.types";


/*
 * =====================================================
 * ORDER CONTENT
 * =====================================================
 */

function OrderContent() {
  /*
   * ===================================================
   * AUTH / BUSINESS
   * ===================================================
   */

  const {
    user,
  } = useAuth();

  const {
    businessId,
    hasPermission,
  } = useRole();

  const business = {
    name:
      "Flore D Amore - Brewing Coffee & Love",

    addressLines: [
      "Mig 27, Sector B, Indrapuri",
      "Bhopal (462022)",
    ],

    state:
      "Madhya Pradesh",

    stateCode:
      "23",

    phone:
      "9009990488",

    gstin:
      "23AAMCK3378E1ZH",

    fssai:
      "30251201122389",
  };


  /*
   * ===================================================
   * ROUTE
   * ===================================================
   */

  const {
    orderId,
  } =
    useLocalSearchParams<{
      orderId: string;
    }>();


  /*
   * ===================================================
   * STATE
   * ===================================================
   */

  const [
    order,
    setOrder,
  ] =
    useState<CafeOrder | null>(
      null
    );

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    startingBilling,
    setStartingBilling,
  ] =
    useState(false);

  const [
    paymentMethod,
    setPaymentMethod,
  ] =
    useState<PaymentMethod | null>(
      null
    );

  const [
    completingPayment,
    setCompletingPayment,
  ] =
    useState(false);

  const [
    cancellingOrder,
    setCancellingOrder,
  ] = useState(false);

  const [leavingCheckout, setLeavingCheckout] = useState(false);
  const [selectedOrderItem, setSelectedOrderItem] = useState<OrderItem | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [
    receiptPreview,
    setReceiptPreview,
  ] =
    useState<PrintableBill | null>(
      null
    );


  /*
   * ===================================================
   * LOAD ORDER
   * ===================================================
   */

  const loadOrder =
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

          const result =
            await getOrder(
              businessId,
              orderId
            );

          setOrder(
            result
          );
        } catch (
          error
        ) {
          console.error(
            "Failed to load order:",
            error
          );

          Alert.alert(
            "Unable to load order",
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
      ]
    );


  /*
   * ===================================================
   * REFRESH ON FOCUS
   * ===================================================
   */

  useFocusEffect(
    useCallback(
      () => {
        void loadOrder();
      },
      [
        loadOrder,
      ]
    )
  );


  /*
   * ===================================================
   * ADD ITEMS
   * ===================================================
   */

  function handleAddItems() {
    if (!order) {
      return;
    }

    if (["paid", "cancelled"].includes(order.status)) {
      Alert.alert(
        "Order locked",
        "Paid and cancelled orders can no longer be edited."
      );

      return;
    }

    router.push({
      pathname:
        "/(pos)/orders/[orderId]/add-items",

      params: {
        orderId:
          order.id,
      },
    });
  }


  /*
   * ===================================================
   * START BILLING
   * ===================================================
   */

  async function handleStartBilling() {
    if (startingBilling || savingCustomer) return;
    if (
      !businessId ||
      !order
    ) {
      return;
    }

    try {
      setStartingBilling(
        true
      );

      await startBilling({
        businessId,

        orderId:
          order.id,

        tableId:
          order.tableId,
      });

      setPaymentMethod(
        null
      );

      await loadOrder();
    } catch (
      error
    ) {
      console.error(
        "Failed to start billing:",
        error
      );

      Alert.alert(
        "Unable to open checkout",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setStartingBilling(
        false
      );
    }
  }


  /*
   * ===================================================
   * COMPLETE PAYMENT
   * ===================================================
   */

  async function handleCompletePayment() {
    if (savingCustomer || leavingCheckout || cancellingOrder || completingPayment) return;
    if (
      !businessId ||
      !user ||
      !order
    ) {
      return;
    }

    if (
      !paymentMethod
    ) {
      Alert.alert(
        "Select payment method",
        "Choose Cash, UPI or Card."
      );

      return;
    }

    Alert.alert(
      "Confirm Payment",
      `Collect ₹${order.grandTotal.toFixed(
        2
      )} via ${formatPaymentMethod(
        paymentMethod
      )}?`,
      [
        {
          text:
            "Cancel",

          style:
            "cancel",
        },

        {
          text:
            "Complete Payment",

          onPress: () => {
            void confirmPayment();
          },
        },
      ]
    );
  }


  async function confirmPayment() {
    if (savingCustomer || leavingCheckout || cancellingOrder || completingPayment) return;
    if (
      !businessId ||
      !user ||
      !order ||
      !paymentMethod
    ) {
      return;
    }

    try {
      setCompletingPayment(
        true
      );

      await completePayment({
        businessId,

        orderId:
          order.id,

        userId:
          user.uid,

        method:
          paymentMethod,
        expectedTotal: order.grandTotal,
      });

      await loadOrder();

      Alert.alert(
        "Payment Complete",
        `Order #${order.orderNumber} has been paid successfully.`
      );
    } catch (
      error
    ) {
      await loadOrder();
      console.error(
        "Failed to complete payment:",
        error
      );

      Alert.alert(
        "Unable to complete payment",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setCompletingPayment(
        false
      );
    }
  }

  function handleCancelCheckout() {
    if (!businessId || order?.status !== "billing" || leavingCheckout || completingPayment || cancellingOrder || savingCustomer) return;

    async function leaveCheckout() {
      if (!businessId || !order) return;
      setLeavingCheckout(true);
      try {
        await cancelCheckout({ businessId, orderId: order.id });
        setPaymentMethod(null);
        await loadOrder();
      } catch (error) {
        Alert.alert("Unable to cancel checkout", error instanceof Error ? error.message : "Please try again.");
      } finally {
        setLeavingCheckout(false);
      }
    }

    if (order.coupon) {
      Alert.alert("Cancel checkout?", "The order stays open and its coupon is removed.", [
        { text: "Stay in checkout", style: "cancel" },
        { text: "Cancel checkout", onPress: () => { void leaveCheckout(); } },
      ]);
    } else {
      void leaveCheckout();
    }
  }

  function handleCancelOrder() {
    if (!businessId || !order || cancellingOrder || leavingCheckout || completingPayment || savingCustomer) return;

    Alert.alert(
      "Cancel order?",
      "This order will move to your order history.",
      [
        { text: "Keep order", style: "cancel" },
        { text: "Cancel order", style: "destructive", onPress: () => { void confirmCancellation(); } },
      ]
    );
  }

  async function confirmCancellation() {
    if (!businessId || !order) return;

    try {
      setCancellingOrder(true);
      await cancelOrder({ businessId, orderId: order.id });
      await loadOrder();
    } catch (error) {
      Alert.alert("Unable to cancel order", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setCancellingOrder(false);
    }
  }


  /*
   * ===================================================
   * PREVIEW RECEIPT
   * ===================================================
   */

  async function handlePreviewReceipt() {
    if (
      !order
    ) {
      return;
    }

    try {
      const customer = order.customerId ? await getBillCustomer(order.businessId, order.customerId) : null;
      const printableBill =
        buildPrintableBill({
          order,
          customer,

          business,
          branchName: await getReceiptBranchName(order.businessId).catch(() => order.businessId),
        });

      setReceiptPreview(printableBill);
    } catch (
      error
    ) {
      console.error(
        "Failed to build receipt:",
        error
      );

      Alert.alert(
        "Unable to preview receipt",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    }
  }


  /*
   * ===================================================
   * LOADING
   * ===================================================
   */

  if (loading) {
    return (
      <SafeAreaView
        style={
          styles.screen
        }
      >
        <View
          style={
            styles.center
          }
        >
          <ActivityIndicator
            size="large"
            color={appearance.gold}
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Loading order...
          </Text>
        </View>
      </SafeAreaView>
    );
  }


  /*
   * ===================================================
   * BUSINESS NOT AVAILABLE
   * ===================================================
   */

  if (!businessId) {
    return (
      <SafeAreaView
        style={
          styles.screen
        }
      >
        <View
          style={
            styles.center
          }
        >
          <Text
            style={
              styles.emptyTitle
            }
          >
            Business not available
          </Text>

          <Text
            style={
              styles.emptyText
            }
          >
            Your account is not linked
            to an active business.
          </Text>
        </View>
      </SafeAreaView>
    );
  }


  /*
   * ===================================================
   * ORDER NOT FOUND
   * ===================================================
   */

  if (!order) {
    return (
      <SafeAreaView
        style={
          styles.screen
        }
      >
        <View
          style={
            styles.center
          }
        >
          <Text
            style={
              styles.emptyTitle
            }
          >
            Order not found
          </Text>

          <Pressable
            onPress={() =>
              router.back()
            }
            style={
              styles.backButton
            }
          >
            <Text
              style={
                styles.backButtonText
              }
            >
              Go Back
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }


  /*
   * ===================================================
   * UI
   * ===================================================
   */

  return (
    <SafeAreaView
      style={
        styles.screen
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={
          styles.content
        }
      >
        {/*
         * =================================================
         * HEADER
         * =================================================
         */}

        <WorkspaceHeader title={`Order #${order.orderNumber}`} subtitle={order.tableName ?? undefined} />

        {/*
         * =================================================
         * STATUS
         * =================================================
         */}

        <View
          style={
            styles.card
          }
        >
          <View
            style={
              styles.statusRow
            }
          >
            <View>
              <Text
                style={
                  styles.statusLabel
                }
              >
                STATUS
              </Text>

              <Text
                style={
                  styles.statusValue
                }
              >
                {formatOrderStatus(
                  order.status
                )}
              </Text>
            </View>

            <View
              style={[
                styles.statusDot,

                getStatusStyle(
                  order.status
                ),
              ]}
            />
          </View>
        </View>


        {/*
         * =================================================
         * ITEMS
         * =================================================
         */}

        <View
          style={
            styles.card
          }
        >
          <View
            style={
              styles.cardHeader
            }
          >
            <Text
              style={
                styles.cardTitle
              }
            >
              Order Items
            </Text>

            <Text
              style={
                styles.itemCount
              }
            >
              {order.items.reduce(
                (
                  total,
                  item
                ) =>
                  total +
                  item.quantity,
                0
              )}{" "}
              items
            </Text>
          </View>

          {order.items.length ===
          0 ? (
            <View
              style={
                styles.emptyItems
              }
            >
              <Text
                style={
                  styles.emptyItemsTitle
                }
              >
                No items added
              </Text>

              <Text
                style={
                  styles.emptyText
                }
              >
                Add menu items to
                start this order.
              </Text>
            </View>
          ) : (
            order.items.map(
              (
                item,
                index
              ) => (
                <View
                  key={
                    item.id
                  }
                >
                  {index >
                  0 ? (
                    <View
                      style={
                        styles.divider
                      }
                    />
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`View details for ${item.name}, quantity ${item.quantity}`}
                    onPress={() => setSelectedOrderItem(item)}
                    style={styles.itemRow}
                  >
                    <View
                      style={
                        styles.itemLeft
                      }
                    >
                      <View
                        style={
                          styles.quantityBadge
                        }
                      >
                        <Text
                          style={
                            styles.quantityText
                          }
                        >
                          {
                            item.quantity
                          }
                        </Text>
                      </View>

                      <View
                        style={
                          styles.itemDetails
                        }
                      >
                        <Text
                          style={
                            styles.itemName
                          }
                        >
                          {
                            item.name
                          }
                        </Text>

                        <Text
                          style={
                            styles.unitPrice
                          }
                        >
                          ₹
                          {item.unitPrice.toFixed(
                            2
                          )}{" "}
                          each
                        </Text>

                        {item.notes ? (
                          <Text
                            style={
                              styles.notes
                            }
                          >
                            {
                              item.notes
                            }
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <Text
                      style={
                        styles.itemAmount
                      }
                    >
                      ₹
                      {item.lineTotal.toFixed(
                        2
                      )}
                    </Text>
                    <Text style={styles.itemChevron} accessibilityElementsHidden importantForAccessibility="no">›</Text>
                  </Pressable>
                </View>
              )
            )
          )}
        </View>


        {/*
         * =================================================
         * BILL SUMMARY
         * =================================================
         */}

        <View
          style={
            styles.card
          }
        >
          <Text
            style={
              styles.cardTitle
            }
          >
            Bill Summary
          </Text>

          <View
            style={
              styles.billRow
            }
          >
            <Text
              style={
                styles.billLabel
              }
            >
              Subtotal
            </Text>

            <Text
              style={
                styles.billAmount
              }
            >
              ₹
              {order.subtotal.toFixed(
                2
              )}
            </Text>
          </View>

          {order.discountTotal >
          0 ? (
            <View
              style={
                styles.billRow
              }
            >
              <Text
                style={
                  styles.discountLabel
                }
              >
                Discount
              </Text>

              <Text
                style={
                  styles.discountAmount
                }
              >
                -₹
                {order.discountTotal.toFixed(
                  2
                )}
              </Text>
            </View>
          ) : null}

          {order.taxTotal >
          0 ? (
            <View
              style={
                styles.billRow
              }
            >
              <Text
                style={
                  styles.billLabel
                }
              >
                Tax
              </Text>

              <Text
                style={
                  styles.billAmount
                }
              >
                ₹
                {order.taxTotal.toFixed(
                  2
                )}
              </Text>
            </View>
          ) : null}

          <View
            style={
              styles.totalDivider
            }
          />

          <View
            style={
              styles.totalRow
            }
          >
            <Text
              style={
                styles.totalLabel
              }
            >
              Total
            </Text>

            <Text
              style={
                styles.totalValue
              }
            >
              ₹
              {order.grandTotal.toFixed(
                2
              )}
            </Text>
          </View>
        </View>


        {((canEditOrderCustomer(order.status) && hasPermission(PERMISSIONS.CREATE_BILL)) || order.customerId) && <BillCustomerCard
          key={order.id}
          businessId={businessId}
          order={order}
          disabled={startingBilling || cancellingOrder || leavingCheckout || completingPayment || !hasPermission(PERMISSIONS.CREATE_BILL)}
          onSavingChange={setSavingCustomer}
          onViewAnalytics={order.customerId && hasPermission(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS) ? () => router.push({ pathname: "/(dashboard)/customers/[customerId]", params: { customerId: order.customerId! } }) : undefined}
          onSaved={(customerId, customerDisplayFields) => setOrder(current => current ? { ...current, customerId, customerDisplayFields } : current)}
        />}

        {/*
         * =================================================
         * OPEN ORDER ACTIONS
         * =================================================
         */}

        {!["billing", "paid", "cancelled"].includes(order.status) && (
          <View style={styles.orderActions}>
            {hasPermission(PERMISSIONS.UPDATE_ORDER) && (
              <Pressable
                accessibilityRole="button"
                onPress={handleAddItems}
                disabled={startingBilling || cancellingOrder || savingCustomer}
                style={order.items.length ? styles.editItemsButton : styles.billingButton}
              >
                <Text style={order.items.length ? styles.editItemsLabel : styles.billingButtonText}>
                  {order.items.length ? "Edit items" : "Add items"}
                </Text>
              </Pressable>
            )}
            {order.items.length > 0 && hasPermission(PERMISSIONS.CREATE_BILL) && (
              <Pressable
                accessibilityRole="button"
                disabled={startingBilling || cancellingOrder || savingCustomer}
                onPress={handleStartBilling}
                style={[styles.billingButton, startingBilling && styles.disabledButton]}
              >
                {startingBilling ? <ActivityIndicator color={appearance.background} /> : (
                  <Text style={styles.billingButtonText}>Checkout · ₹{order.grandTotal.toFixed(2)}</Text>
                )}
              </Pressable>
            )}
          </View>
        )}


        {order.status === "billing" && (
          <View style={styles.orderActions}>
            {hasPermission(PERMISSIONS.UPDATE_ORDER) && (
              <>
                <Pressable accessibilityRole="button" onPress={handleAddItems}
                  disabled={leavingCheckout || cancellingOrder || completingPayment || savingCustomer}
                  style={styles.editItemsButton}>
                  <Text style={styles.editItemsLabel}>Edit items</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={handleCancelCheckout}
                  disabled={leavingCheckout || cancellingOrder || completingPayment || savingCustomer}
                  style={styles.editItemsButton}>
                  <Text style={styles.editItemsLabel}>{leavingCheckout ? "Leaving checkout…" : "Cancel checkout"}</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {!["paid", "cancelled"].includes(order.status) && hasPermission(PERMISSIONS.CANCEL_ORDER) && (
          <Pressable
            disabled={cancellingOrder || startingBilling || leavingCheckout || completingPayment || savingCustomer}
            onPress={handleCancelOrder}
            style={[styles.cancelButton, cancellingOrder && styles.disabledButton]}
          >
            <Text style={styles.cancelButtonText}>
              {cancellingOrder ? "Cancelling…" : "Cancel order"}
            </Text>
          </Pressable>
        )}


        {/*
         * =================================================
         * BILLING / COUPON / PAYMENT
         * =================================================
         */}



        {order.status ===
        "billing" ? (
          <>
            {/*
             * ===============================================
             * COUPON
             * ===============================================
             */}

            <OrderCouponCard
              disabled={completingPayment || cancellingOrder || leavingCheckout || savingCustomer || !hasPermission(PERMISSIONS.CREATE_BILL)}
              onSavingChange={setSavingCustomer}
              businessId={
                businessId
              }

              orderId={
                order.id
              }

              appliedCoupon={
                order.coupon
              }

              onApplied={
                loadOrder
              }

              onScanPress={() => {
                router.push({
                  pathname:
                    "/(pos)/orders/[orderId]/coupon",

                  params: {
                    orderId:
                      order.id,
                  },
                });
              }}
            />


            {/*
             * ===============================================
             * PAYMENT
             * ===============================================
             */}

            <View
              style={
                styles.paymentCard
              }
            >
              <Text
                style={
                  styles.paymentTitle
                }
              >
                Payment
              </Text>

              <Text
                style={
                  styles.paymentSubtitle
                }
              >
                Select payment method
              </Text>


              {/*
               * =============================================
               * PAYMENT METHODS
               * =============================================
               */}

              <View
                style={
                  styles.paymentMethods
                }
              >
                <PaymentMethodButton
                  label="Cash"

                  selected={
                    paymentMethod ===
                    "cash"
                  }

                  onPress={() =>
                    setPaymentMethod(
                      "cash"
                    )
                  }
                />

                <PaymentMethodButton
                  label="UPI"

                  selected={
                    paymentMethod ===
                    "upi"
                  }

                  onPress={() =>
                    setPaymentMethod(
                      "upi"
                    )
                  }
                />

                <PaymentMethodButton
                  label="Card"

                  selected={
                    paymentMethod ===
                    "card"
                  }

                  onPress={() =>
                    setPaymentMethod(
                      "card"
                    )
                  }
                />
              </View>


              {/*
               * =============================================
               * PAYMENT TOTAL
               * =============================================
               */}

              <View
                style={
                  styles.paymentTotalRow
                }
              >
                <Text
                  style={
                    styles.paymentTotalLabel
                  }
                >
                  Amount Due
                </Text>

                <Text
                  style={
                    styles.paymentTotalValue
                  }
                >
                  ₹
                  {order.grandTotal.toFixed(
                    2
                  )}
                </Text>
              </View>


              {/*
               * =============================================
               * COUPON SAVING
               * =============================================
               */}

              {order.coupon &&
              order.discountTotal >
                0 ? (
                <View
                  style={
                    styles.paymentDiscountRow
                  }
                >
                  <Text
                    style={
                      styles.paymentDiscountLabel
                    }
                  >
                    Coupon saving
                  </Text>

                  <Text
                    style={
                      styles.paymentDiscountAmount
                    }
                  >
                    -₹
                    {order.discountTotal.toFixed(
                      2
                    )}
                  </Text>
                </View>
              ) : null}


              {/*
               * =============================================
               * COMPLETE PAYMENT
               * =============================================
               */}

              <Pressable
                disabled={
                  !paymentMethod ||
                  savingCustomer ||
                  cancellingOrder ||
                  leavingCheckout ||
                  completingPayment
                }
                onPress={
                  handleCompletePayment
                }
                style={[
                  styles.completePaymentButton,

                  (
                    !paymentMethod ||
                    savingCustomer ||
                    cancellingOrder ||
                    leavingCheckout ||
                    completingPayment
                  ) &&
                    styles.disabledButton,
                ]}
              >
                {completingPayment ? (
                  <ActivityIndicator
                    color={appearance.background}
                  />
                ) : (
                  <Text
                    style={
                      styles.completePaymentButtonText
                    }
                  >
                    Complete Payment
                  </Text>
                )}
              </Pressable>
            </View>
          </>
        ) : null}


        {/*
         * =================================================
         * PAID
         * =================================================
         */}

        {order.status ===
        "paid" ? (
          <View
            style={
              styles.paidCard
            }
          >
            <View
              style={
                styles.successCircle
              }
            >
              <Text
                style={
                  styles.successCheck
                }
              >
                ✓
              </Text>
            </View>

            <Text
              style={
                styles.paidTitle
              }
            >
              Payment Complete
            </Text>

            <Text
              style={
                styles.paidText
              }
            >
              Order #
              {order.orderNumber} has
              been closed successfully.
            </Text>

            {order.paymentMethod ? (
              <View
                style={
                  styles.paidMethodBadge
                }
              >
                <Text
                  style={
                    styles.paidMethod
                  }
                >
                  Paid via{" "}
                  {formatPaymentMethod(
                    order.paymentMethod
                  )}
                </Text>
              </View>
            ) : null}

            {order.coupon ? (
              <View
                style={
                  styles.paidCouponBadge
                }
              >
                <Text
                  style={
                    styles.paidCouponText
                  }
                >
                  Coupon{" "}
                  {
                    order.coupon.displayCode
                  } redeemed
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={
                handlePreviewReceipt
              }
              style={
                styles.previewReceiptButton
              }
            >
              <Text
                style={
                  styles.previewReceiptButtonText
                }
              >
                Preview Receipt
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.replace(
                  "/(pos)/orders"
                )
              }
              style={
                styles.returnOrdersButton
              }
            >
              <Text
                style={
                  styles.returnOrdersText
                }
              >
                Back to Orders
              </Text>
            </Pressable>
          </View>
        ) : null}


        <View
          style={
            styles.bottomSpace
          }
        />
      </ScrollView>


      {/*
       * =================================================
       * RECEIPT PREVIEW
       * =================================================
       */}

      {selectedOrderItem && (
        <OrderItemDetails
          key={`${order.id}/${selectedOrderItem.id}`}
          item={selectedOrderItem}
          businessId={order.businessId}
          canViewMenu={hasPermission(PERMISSIONS.VIEW_MENU)}
          onClose={() => setSelectedOrderItem(null)}
        />
      )}
      {receiptPreview && <ReceiptPreview bill={receiptPreview} businessId={order!.businessId} onClose={() => setReceiptPreview(null)} />}
    </SafeAreaView>
  );
}


/*
 * =====================================================
 * PAYMENT METHOD BUTTON
 * =====================================================
 */

function PaymentMethodButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={
        onPress
      }
      style={[
        styles.paymentMethodButton,

        selected &&
          styles.paymentMethodButtonSelected,
      ]}
    >
      <Text
        style={[
          styles.paymentMethodText,

          selected &&
            styles.paymentMethodTextSelected,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}


/*
 * =====================================================
 * HELPERS
 * =====================================================
 */

function formatPaymentMethod(
  method: PaymentMethod
): string {
  switch (method) {
    case "cash":
      return "Cash";

    case "upi":
      return "UPI";

    case "card":
      return "Card";
  }
}


function getStatusStyle(
  status: CafeOrder["status"]
) {
  switch (status) {
    case "open":
    case "kot_sent":
    case "preparing":
    case "ready":
    case "served":
      return styles.statusOpen;

    case "billing":
      return styles.statusBilling;

    case "paid":
      return styles.statusPaid;

    case "cancelled":
      return styles.statusCancelled;
  }
}


/*
 * =====================================================
 * SCREEN
 * =====================================================
 */

export default function OrderScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_ORDERS
      }
    >
      <OrderContent />
    </PermissionGuard>
  );
}


/*
 * =====================================================
 * STYLES
 * =====================================================
 */

const styles =
  StyleSheet.create({
    screen: {
      flex:
        1,

      backgroundColor:
        appearance.background,
    },

    content: {
      paddingHorizontal:
        22,

      paddingBottom:
        40,
    },


    back: {
      color:
        appearance.gold,

      fontSize:
        16,

      fontWeight:
        "600",
    },








    card: {
      marginTop:
        20,

      padding:
        18,

      borderRadius:
        18,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    cardHeader: {
      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",
    },

    cardTitle: {
      color:
        appearance.cream,

      fontSize:
        18,

      fontWeight:
        "700",
    },

    itemCount: {
      color:
        appearance.muted,

      fontSize:
        11,

      fontWeight:
        "600",
    },

    statusRow: {
      flexDirection:
        "row",

      justifyContent:
        "space-between",

      alignItems:
        "center",
    },

    statusLabel: {
      color:
        appearance.muted,

      fontSize:
        10,

      fontWeight:
        "700",

      letterSpacing:
        1,
    },

    statusValue: {
      marginTop:
        6,

      color:
        appearance.cream,

      fontSize:
        18,

      fontWeight:
        "800",
    },

    statusDot: {
      width:
        12,

      height:
        12,

      borderRadius:
        6,
    },

    statusOpen: {
      backgroundColor:
        "#62C688",
    },





    statusBilling: {
      backgroundColor:
        "#CFAB66",
    },

    statusPaid: {
      backgroundColor:
        "#54C97D",
    },

    statusCancelled: {
      backgroundColor:
        "#CE7373",
    },

    emptyItems: {
      alignItems:
        "center",

      paddingVertical:
        30,
    },

    emptyItemsTitle: {
      color:
        appearance.cream,

      fontSize:
        15,

      fontWeight:
        "600",
    },

    emptyText: {
      marginTop:
        6,

      color:
        appearance.muted,

      fontSize:
        12,

      textAlign:
        "center",
    },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        22,

      fontWeight: '400',

      textAlign:
        "center",
    },

    divider: {
      height:
        1,

      marginVertical:
        14,

      backgroundColor:
        appearance.border,
    },

    itemRow: {
      minHeight: 44,
      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",

      marginTop:
        14,
    },

    itemLeft: {
      flex:
        1,

      flexDirection:
        "row",

      alignItems:
        "center",

      paddingRight:
        12,
    },

    quantityBadge: {
      width:
        32,

      height:
        32,

      marginRight:
        12,

      borderRadius:
        10,

      alignItems:
        "center",

      justifyContent:
        "center",

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    quantityText: {
      color:
        appearance.gold,

      fontSize:
        13,

      fontWeight:
        "800",
    },

    itemDetails: {
      flex:
        1,
    },

    itemChevron: { color: appearance.gold, fontSize: 20, marginLeft: 8 },

    itemName: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        14,

      fontWeight:
        "600",
    },

    unitPrice: {
      marginTop:
        3,

      color:
        "#7E9286",

      fontSize:
        10,
    },

    notes: {
      marginTop:
        4,

      color:
        appearance.gold,

      fontSize:
        10,

      fontStyle:
        "italic",
    },

    itemAmount: {
      color:
        appearance.cream,

      fontSize:
        14,

      fontWeight:
        "700",
    },

    billRow: {
      flexDirection:
        "row",

      justifyContent:
        "space-between",

      marginTop:
        12,
    },

    billLabel: {
      color:
        appearance.muted,

      fontSize:
        13,
    },

    billAmount: {
      color:
        appearance.cream,

      fontSize:
        13,

      fontWeight:
        "600",
    },

    discountLabel: {
      color:
        "#6DCC8A",

      fontSize:
        13,
    },

    discountAmount: {
      color:
        "#6DCC8A",

      fontSize:
        13,

      fontWeight:
        "600",
    },

    totalDivider: {
      height:
        1,

      marginVertical:
        14,

      backgroundColor:
        appearance.border,
    },

    totalRow: {
      flexDirection:
        "row",

      justifyContent:
        "space-between",

      alignItems:
        "center",
    },

    totalLabel: {
      color:
        appearance.cream,

      fontSize:
        17,

      fontWeight:
        "700",
    },

    totalValue: {
      color:
        appearance.gold,

      fontSize:
        23,

      fontWeight:
        "800",
    },






    cancelButton: {
      marginTop: 12,
      paddingVertical: 14,
      alignItems: "center",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#C86E6E",
    },

    cancelButtonText: {
      color: "#E7A0A0",
      fontSize: 14,
      fontWeight: "800",
    },

    disabledButton: {
      opacity:
        0.35,
    },






    orderActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
    editItemsButton: {
      minHeight: 52, flexGrow: 1, borderRadius: 14, borderWidth: 1, borderColor: appearance.border,
      backgroundColor: appearance.surface, paddingHorizontal: 16, alignItems: "center", justifyContent: "center",
    },
    editItemsLabel: { color: appearance.cream, fontSize: 15, fontWeight: "700" },
    billingButton: {
      minHeight: 52, flexGrow: 2, borderRadius: 14, paddingHorizontal: 16,
      alignItems: "center", justifyContent: "center", backgroundColor: appearance.gold,
    },

    billingButtonText: {
      color:
        appearance.background,

      fontSize:
        16,

      fontWeight:
        "800",
    },


    paymentCard: {
      marginTop:
        20,

      padding:
        18,

      borderRadius:
        18,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    paymentTitle: {
      color:
        appearance.cream,

      fontSize:
        20,

      fontWeight:
        "800",
    },

    paymentSubtitle: {
      marginTop:
        4,

      color:
        appearance.muted,

      fontSize:
        12,
    },

    paymentMethods: {
      flexDirection:
        "row",

      gap:
        10,

      marginTop:
        18,
    },

    paymentMethodButton: {
      flex:
        1,

      minHeight:
        50,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        14,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    paymentMethodButtonSelected: {
      backgroundColor:
        appearance.gold,

      borderColor:
        appearance.gold,
    },

    paymentMethodText: {
      color:
        appearance.cream,

      fontSize:
        13,

      fontWeight:
        "700",
    },

    paymentMethodTextSelected: {
      color:
        appearance.background,

      fontWeight:
        "800",
    },

    paymentTotalRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",

      marginTop:
        22,

      paddingTop:
        18,

      borderTopWidth:
        1,

      borderTopColor:
        appearance.border,
    },

    paymentTotalLabel: {
      color:
        appearance.muted,

      fontSize:
        13,
    },

    paymentTotalValue: {
      color:
        appearance.gold,

      fontSize:
        25,

      fontWeight:
        "800",
    },

    paymentDiscountRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      justifyContent:
        "space-between",

      marginTop:
        10,
    },

    paymentDiscountLabel: {
      color:
        "#75D397",

      fontSize:
        11,

      fontWeight:
        "600",
    },

    paymentDiscountAmount: {
      color:
        "#75D397",

      fontSize:
        13,

      fontWeight:
        "800",
    },

    completePaymentButton: {
      marginTop:
        18,

      minHeight:
        54,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        15,

      backgroundColor:
        appearance.gold,
    },

    completePaymentButtonText: {
      color:
        appearance.background,

      fontSize:
        15,

      fontWeight:
        "800",
    },

    paidCard: {
      marginTop:
        20,

      padding:
        24,

      alignItems:
        "center",

      borderRadius:
        18,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    successCircle: {
      width:
        48,

      height:
        48,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        24,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        "#54C97D",
    },

    successCheck: {
      color:
        "#54C97D",

      fontSize:
        25,

      fontWeight:
        "800",
    },

    paidTitle: {
      marginTop:
        14,

      color:
        "#75D397",

      fontSize:
        20,

      fontWeight:
        "800",
    },

    paidText: {
      marginTop:
        7,

      color:
        appearance.muted,

      fontSize:
        12,

      textAlign:
        "center",
    },

    paidMethodBadge: {
      marginTop:
        14,

      paddingHorizontal:
        12,

      paddingVertical:
        7,

      borderRadius:
        999,

      backgroundColor:
        "#173E2A",
    },

    paidMethod: {
      color:
        appearance.gold,

      fontSize:
        11,

      fontWeight:
        "700",
    },

    paidCouponBadge: {
      marginTop:
        9,

      paddingHorizontal:
        12,

      paddingVertical:
        7,

      borderRadius:
        999,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    paidCouponText: {
      color:
        "#75D397",

      fontSize:
        10,

      fontWeight:
        "700",
    },

    previewReceiptButton: {
      marginTop:
        18,

      minWidth:
        190,

      paddingHorizontal:
        22,

      paddingVertical:
        14,

      alignItems:
        "center",

      borderRadius:
        14,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        appearance.gold,
    },

    previewReceiptButtonText: {
      color:
        appearance.gold,

      fontSize:
        13,

      fontWeight:
        "800",
    },

    returnOrdersButton: {
      marginTop:
        12,

      paddingHorizontal:
        24,

      paddingVertical:
        14,

      borderRadius:
        14,

      backgroundColor:
        appearance.gold,
    },

    returnOrdersText: {
      color:
        appearance.background,

      fontSize:
        13,

      fontWeight:
        "800",
    },

    center: {
      flex:
        1,

      alignItems:
        "center",

      justifyContent:
        "center",

      paddingHorizontal:
        30,
    },

    loadingText: {
      marginTop:
        12,

      color:
        appearance.muted,

      fontSize:
        13,
    },

    backButton: {
      marginTop:
        20,

      paddingHorizontal:
        20,

      paddingVertical:
        12,

      borderRadius:
        12,

      backgroundColor:
        appearance.gold,
    },

    backButtonText: {
      color:
        appearance.background,

      fontWeight:
        "700",
    },

    bottomSpace: {
      height:
        20,
    },
  });
