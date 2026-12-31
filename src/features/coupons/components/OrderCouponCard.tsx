import { appearance, radius, fontSize } from '@/src/constants/appearance';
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
          {applying ? <ActivityIndicator color={appearance.accent} /> : <Text style={styles.scanTitle}>Remove coupon</Text>}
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

          placeholderTextColor={appearance.muted}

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
            color={appearance.onAccent}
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

      borderRadius: radius.panel,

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
        appearance.text,

      fontSize: fontSize.item,

      fontWeight: '400',
    },

    subtitle: {
      marginTop:
        5,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

      lineHeight:
        17,
    },

    inputContainer: {
      marginTop:
        18,

      borderRadius: radius.control,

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
        appearance.text,

      fontSize: fontSize.detail,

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

      borderRadius: radius.control,

      backgroundColor:
        appearance.accent,
    },

    applyButtonText: {
      color:
        appearance.onAccent,

      fontSize: fontSize.detail,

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
        appearance.muted,

      fontSize: fontSize.caption,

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

      borderRadius: radius.control,

      backgroundColor:
        appearance.surfaceRaised,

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

      borderRadius: radius.control,

      backgroundColor:
        appearance.surface,
    },

    scanIconText: {
      color:
        appearance.accent,

      fontSize: fontSize.section,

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
        appearance.text,

      fontSize: fontSize.caption,

      fontWeight:
        "700",
    },

    scanSubtitle: {
      marginTop:
        3,

      color:
        appearance.muted,

      fontSize: fontSize.caption,
    },

    scanArrow: {
      color:
        appearance.accent,

      fontSize: fontSize.title,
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

      borderRadius: radius.panel,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.success,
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
        appearance.surfaceRaised,

      borderWidth:
        1,

      borderColor:
        appearance.success,
    },

    successCheck: {
      color:
        appearance.success,

      fontSize: fontSize.item,

      fontWeight:
        "900",
    },

    appliedHeading: {
      marginLeft:
        12,
    },

    appliedTitle: {
      color:
        appearance.success,

      fontSize: fontSize.detail,

      fontWeight:
        "800",
    },

    appliedCode: {
      marginTop:
        2,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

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
        appearance.text,

      fontSize: fontSize.body,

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

      fontSize: fontSize.caption,
    },

    savingAmount: {
      color:
        appearance.success,

      fontSize: fontSize.item,

      fontWeight:
        "800",
    },

    pendingText: {
      marginTop:
        13,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

      lineHeight:
        14,
    },
  });