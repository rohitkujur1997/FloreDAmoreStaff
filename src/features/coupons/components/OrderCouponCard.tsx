import { appearance } from '@/src/constants/appearance';
import {
    useState,
} from "react";

import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import {
    applyCouponToOrder,
    removeCouponFromOrder,
} from "@/src/features/coupons/pos-coupon.service";

import type {
    AppliedOrderCoupon,
} from "@/src/features/coupons/pos-coupon.types";


interface OrderCouponCardProps {
  businessId: string;

  orderId: string;

  appliedCoupon:
    | AppliedOrderCoupon
    | null;

  disabled?: boolean;
  onSavingChange?: (saving: boolean) => void;
  onApplied: () => Promise<void>;

  onScanPress: () => void;
  onAlert: (title: string, message: string) => void;
}


export default function OrderCouponCard({
  businessId,
  orderId,
  appliedCoupon,
  onApplied,
  onScanPress,
  onAlert,
  disabled = false,
  onSavingChange,
}: OrderCouponCardProps) {
  /*
   * =====================================================
   * STATE
   * =====================================================
   */

  const [
    couponCode,
    setCouponCode,
  ] =
    useState("");

  const [
    applying,
    setApplying,
  ] =
    useState(false);


  /*
   * =====================================================
   * APPLY COUPON
   * =====================================================
   */

  async function handleApplyCoupon() {
    const value =
      couponCode.trim();

    if (!value) {
      onAlert(
        "Enter coupon",
        "Enter the coupon code first."
      );

      return;
    }

    if (disabled || applying) return;
    onSavingChange?.(true);
    try {
      setApplying(
        true
      );

      const result =
        await applyCouponToOrder({
          businessId,

          orderId,

          couponToken:
            value,
        });

      setCouponCode(
        ""
      );

      await onApplied();

      onAlert(
        "Coupon Applied",
        `${result.offerLabel}\nYou saved ₹${result.discountAmount.toFixed(
          2
        )}.`
      );
    } catch (
      error
    ) {
      console.error(
        "Coupon application failed:",
        error
      );

      onAlert(
        "Coupon Not Applied",
        error instanceof Error
          ? error.message
          : "Unable to apply this coupon."
      );
    } finally {
      onSavingChange?.(false);
      setApplying(
        false
      );
    }
  }


  async function handleRemoveCoupon() {
    if (disabled || applying) return;
    setApplying(true);
    onSavingChange?.(true);
    try {
      await removeCouponFromOrder({ businessId, orderId });
      await onApplied();
    } catch (error) {
      onAlert("Unable to remove coupon", error instanceof Error ? error.message : "Please retry.");
    } finally {
      setApplying(false);
      onSavingChange?.(false);
    }
  }

  /*
   * =====================================================
   * ALREADY APPLIED
   * =====================================================
   */

  if (
    appliedCoupon
  ) {
    return (
      <View
        style={
          styles.appliedCard
        }
      >
        <View
          style={
            styles.appliedHeader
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

          <View
            style={
              styles.appliedHeading
            }
          >
            <Text
              style={
                styles.appliedTitle
              }
            >
              Coupon Applied
            </Text>

            <Text
              style={
                styles.appliedCode
              }
            >
              {
                appliedCoupon.displayCode
              }
            </Text>
          </View>
        </View>

        <View
          style={
            styles.divider
          }
        />

        <Text
          style={
            styles.offerLabel
          }
        >
          {
            appliedCoupon.offerLabel
          }
        </Text>

        <View
          style={
            styles.savingRow
          }
        >
          <Text
            style={
              styles.savingLabel
            }
          >
            You save
          </Text>

          <Text
            style={
              styles.savingAmount
            }
          >
            -₹
            {appliedCoupon.discountAmount.toFixed(
              2
            )}
          </Text>
        </View>

        <Text
          style={
            styles.pendingText
          }
        >
          Coupon will be redeemed
          only after payment succeeds. Removing it keeps the customer linked to this bill.
        </Text>
        <Pressable accessibilityRole="button" disabled={disabled || applying} onPress={() => void handleRemoveCoupon()} style={[styles.scanButton, { marginTop: 12 }, (disabled || applying) && styles.disabled]}>
          {applying ? <ActivityIndicator color={appearance.gold} /> : <Text style={styles.scanTitle}>Remove coupon</Text>}
        </Pressable>
      </View>
    );
  }


  /*
   * =====================================================
   * APPLY UI
   * =====================================================
   */

  return (
    <View
      style={
        styles.card
      }
    >
      <Text
        style={
          styles.title
        }
      >
        Have a Coupon?
      </Text>

      <Text
        style={
          styles.subtitle
        }
      >
        Enter the coupon token or scan
        the customer's QR code.
      </Text>


      {/*
       * =================================================
       * MANUAL ENTRY
       * =================================================
       */}

      <View
        style={
          styles.inputContainer
        }
      >
        <TextInput
          value={
            couponCode
          }

          onChangeText={
            setCouponCode
          }

          placeholder="Enter coupon code"

          placeholderTextColor="#63766B"

          autoCapitalize="none"

          autoCorrect={
            false
          }

          editable={
            !applying && !disabled
          }

          returnKeyType="done"

          onSubmitEditing={() => {
            void handleApplyCoupon();
          }}

          style={
            styles.input
          }
        />
      </View>


      <Pressable
        disabled={
          disabled || applying ||
          !couponCode.trim()
        }

        onPress={() => {
          void handleApplyCoupon();
        }}

        style={[
          styles.applyButton,

          (
            disabled || applying ||
            !couponCode.trim()
          ) &&
            styles.disabled,
        ]}
      >
        {applying ? (
          <ActivityIndicator
            color={appearance.background}
          />
        ) : (
          <Text
            style={
              styles.applyButtonText
            }
          >
            Apply Coupon
          </Text>
        )}
      </Pressable>


      {/*
       * =================================================
       * OR
       * =================================================
       */}

      <View
        style={
          styles.orRow
        }
      >
        <View
          style={
            styles.orLine
          }
        />

        <Text
          style={
            styles.orText
          }
        >
          OR
        </Text>

        <View
          style={
            styles.orLine
          }
        />
      </View>


      {/*
       * =================================================
       * QR SCAN
       * =================================================
       */}

      <Pressable
        disabled={
          disabled || applying
        }

        onPress={
          onScanPress
        }

        style={
          styles.scanButton
        }
      >
        <View
          style={
            styles.scanIcon
          }
        >
          <Text
            style={
              styles.scanIconText
            }
          >
            □
          </Text>
        </View>

        <View
          style={
            styles.scanContent
          }
        >
          <Text
            style={
              styles.scanTitle
            }
          >
            Scan Coupon QR
          </Text>

          <Text
            style={
              styles.scanSubtitle
            }
          >
            Scan customer's coupon
          </Text>
        </View>

        <Text
          style={
            styles.scanArrow
          }
        >
          ›
        </Text>
      </Pressable>
    </View>
  );
}


/*
 * =====================================================
 * STYLES
 * =====================================================
 */

const styles =
  StyleSheet.create({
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

    title: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        18,

      fontWeight: '400',
    },

    subtitle: {
      marginTop:
        5,

      color:
        appearance.muted,

      fontSize:
        11,

      lineHeight:
        17,
    },

    inputContainer: {
      marginTop:
        18,

      borderRadius:
        14,

      backgroundColor:
        appearance.background,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    input: {
      height:
        52,

      paddingHorizontal:
        15,

      color:
        appearance.cream,

      fontSize:
        14,

      fontWeight:
        "600",
    },

    applyButton: {
      marginTop:
        12,

      minHeight:
        52,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        14,

      backgroundColor:
        appearance.gold,
    },

    applyButtonText: {
      color:
        appearance.background,

      fontSize:
        14,

      fontWeight:
        "800",
    },

    disabled: {
      opacity:
        0.35,
    },

    orRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      marginVertical:
        18,
    },

    orLine: {
      flex:
        1,

      height:
        1,

      backgroundColor:
        appearance.border,
    },

    orText: {
      marginHorizontal:
        12,

      color:
        "#64786C",

      fontSize:
        9,

      fontWeight:
        "700",

      letterSpacing:
        1,
    },

    scanButton: {
      minHeight:
        62,

      flexDirection:
        "row",

      alignItems:
        "center",

      paddingHorizontal:
        14,

      borderRadius:
        14,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    scanIcon: {
      width:
        38,

      height:
        38,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        11,

      backgroundColor:
        appearance.surface,
    },

    scanIconText: {
      color:
        appearance.gold,

      fontSize:
        23,

      fontWeight:
        "700",
    },

    scanContent: {
      flex:
        1,

      marginLeft:
        12,
    },

    scanTitle: {
      color:
        appearance.cream,

      fontSize:
        13,

      fontWeight:
        "700",
    },

    scanSubtitle: {
      marginTop:
        3,

      color:
        "#7F9287",

      fontSize:
        10,
    },

    scanArrow: {
      color:
        appearance.gold,

      fontSize:
        28,
    },


    /*
     * ===================================================
     * APPLIED
     * ===================================================
     */

    appliedCard: {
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
        "#4C8960",
    },

    appliedHeader: {
      flexDirection:
        "row",

      alignItems:
        "center",
    },

    successCircle: {
      width:
        38,

      height:
        38,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        19,

      backgroundColor:
        "#173E2A",

      borderWidth:
        1,

      borderColor:
        "#5BC77D",
    },

    successCheck: {
      color:
        "#5BC77D",

      fontSize:
        18,

      fontWeight:
        "900",
    },

    appliedHeading: {
      marginLeft:
        12,
    },

    appliedTitle: {
      color:
        "#75D397",

      fontSize:
        14,

      fontWeight:
        "800",
    },

    appliedCode: {
      marginTop:
        2,

      color:
        appearance.muted,

      fontSize:
        10,

      fontWeight:
        "600",
    },

    divider: {
      height:
        1,

      marginVertical:
        15,

      backgroundColor:
        appearance.border,
    },

    offerLabel: {
      color:
        appearance.cream,

      fontSize:
        17,

      fontWeight:
        "700",
    },

    savingRow: {
      flexDirection:
        "row",

      justifyContent:
        "space-between",

      alignItems:
        "center",

      marginTop:
        13,
    },

    savingLabel: {
      color:
        appearance.muted,

      fontSize:
        12,
    },

    savingAmount: {
      color:
        "#75D397",

      fontSize:
        18,

      fontWeight:
        "800",
    },

    pendingText: {
      marginTop:
        13,

      color:
        "#71877A",

      fontSize:
        9,

      lineHeight:
        14,
    },
  });