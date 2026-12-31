import { CameraAccess } from "@/src/features/coupons/components/CameraAccess";
import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { appearance, radius, fontSize } from '@/src/constants/appearance';
import {
    useState,
} from "react";

import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";

import {
    router,
    useLocalSearchParams,
} from "expo-router";

import {
    SafeAreaView,
} from "react-native-safe-area-context";

import {
    CameraView,
    useCameraPermissions,
    type BarcodeScanningResult,
} from "expo-camera";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
    PERMISSIONS,
} from "@/src/constants/permissions";

import {
    useRole,
} from "@/src/features/members/useRole";

import {
    applyCouponToOrder,
} from "@/src/features/coupons/pos-coupon.service";

import {
    extractCouponToken,
} from "@/src/features/coupons/coupon-token.utils";


/*
 * =====================================================
 * SCANNER CONTENT
 * =====================================================
 */

function CouponScannerContent() {
  /*
   * ===================================================
   * BUSINESS
   * ===================================================
   */

  const {
    businessId,
  } = useRole();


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
   * CAMERA PERMISSION
   * ===================================================
   */

  const [
    permission,
    requestPermission,
  ] =
    useCameraPermissions();


  /*
   * ===================================================
   * STATE
   * ===================================================
   */

  const [
    scanned,
    setScanned,
  ] =
    useState(false);

  const [
    applying,
    setApplying,
  ] =
    useState(false);

  const [
    errorMessage,
    setErrorMessage,
  ] =
    useState<string | null>(
      null
    );


  /*
   * ===================================================
   * BACK
   * ===================================================
   */

  function handleBack() {
    router.back();
  }


  /*
   * ===================================================
   * SCAN RESULT
   * ===================================================
   */

  async function handleBarcodeScanned(
    result: BarcodeScanningResult
  ) {
    if (
      scanned ||
      applying
    ) {
      return;
    }

    if (
      !businessId ||
      !orderId
    ) {
      return;
    }

    /*
     * Stop repeated camera events immediately.
     */

    setScanned(
      true
    );

    setApplying(
      true
    );

    setErrorMessage(
      null
    );

    try {
      /*
       * QR may contain:
       *
       * raw token
       *
       * OR
       *
       * https://website.com/c/TOKEN
       *
       * extractCouponToken already handles both.
       */

      const couponToken =
        extractCouponToken(
          result.data
        );

      if (
        !couponToken
      ) {
        throw new Error(
          "This QR code is not a valid Flore D’Amore coupon."
        );
      }


      /*
       * =================================================
       * APPLY COUPON
       * =================================================
       */

      const appliedCoupon =
        await applyCouponToOrder({
          businessId,

          orderId,

          couponToken,
        });


      /*
       * Coupon is attached to order,
       * but NOT redeemed yet.
       */

      Alert.alert(
        "Coupon Applied",
        `${appliedCoupon.offerLabel}\nYou saved ₹${appliedCoupon.discountAmount.toFixed(
          2
        )}.`,
        [
          {
            text:
              "Continue",

            onPress: () => {
              router.back();
            },
          },
        ]
      );
    } catch (
      error
    ) {
      console.error(
        "Coupon QR scan failed:",
        error
      );

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to apply this coupon."
      );
    } finally {
      setApplying(
        false
      );
    }
  }


  /*
   * ===================================================
   * SCAN AGAIN
   * ===================================================
   */

  function handleScanAgain() {
    setErrorMessage(
      null
    );

    setScanned(
      false
    );
  }


  /*
   * ===================================================
   * CAMERA PERMISSION LOADING
   * ===================================================
   */

  if (!permission) {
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
            color={appearance.accent}
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Checking camera permission...
          </Text>
        </View>
      </SafeAreaView>
    );
  }


  /*
   * ===================================================
   * CAMERA PERMISSION DENIED
   * ===================================================
   */

  if (
    !permission.granted
  ) {
    return (
      <SafeAreaView style={styles.screen}>
        <CameraAccess canAskAgain={permission.canAskAgain} request={requestPermission} onBack={handleBack} />
      </SafeAreaView>
    );
  }

  /*
   * ===================================================
   * BUSINESS ERROR
   * ===================================================
   */

  if (
    !businessId ||
    !orderId
  ) {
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
              styles.errorTitle
            }
          >
            Scanner unavailable
          </Text>

          <Text
            style={
              styles.errorText
            }
          >
            Business or order
            information is missing.
          </Text>

          <Pressable
            onPress={
              handleBack
            }
            style={
              styles.secondaryButton
            }
          >
            <Text
              style={
                styles.secondaryButtonText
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
    <View
      style={
        styles.screen
      }
    >
      {/*
       * =================================================
       * CAMERA
       * =================================================
       */}

      <CameraView
        style={
          StyleSheet.absoluteFill
        }

        facing="back"

        barcodeScannerSettings={{
          barcodeTypes: [
            "qr",
          ],
        }}

        onBarcodeScanned={
          scanned
            ? undefined
            : handleBarcodeScanned
        }
      />


      {/*
       * =================================================
       * CAMERA DARK OVERLAY
       * =================================================
       */}

      <View
        pointerEvents="none"
        style={
          styles.cameraShade
        }
      />


      {/*
       * =================================================
       * SAFE AREA CONTENT
       * =================================================
       */}

      <SafeAreaView
        style={
          styles.overlay
        }
      >
        {/*
         * ===============================================
         * HEADER
         * ===============================================
         */}

        <View
          style={
            styles.header
          }
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={12}
            onPress={
              handleBack
            }
            style={
              styles.backButton
            }
          >
            <StaffIcon name="back" size={24} color={appearance.onAccent} />
          </Pressable>

          <Text
            style={
              styles.title
            }
          >
            Scan coupon
          </Text>

          <Text
            style={
              styles.subtitle
            }
          >
            Position the customer's
            coupon QR code inside
            the frame.
          </Text>
        </View>


        {/*
         * ===============================================
         * SCAN AREA
         * ===============================================
         */}

        <View
          style={
            styles.scannerArea
          }
        >
          <View
            style={
              styles.scanFrame
            }
          >
            {/*
             * TOP LEFT
             */}

            <View
              style={[
                styles.corner,
                styles.cornerTopLeft,
              ]}
            />

            {/*
             * TOP RIGHT
             */}

            <View
              style={[
                styles.corner,
                styles.cornerTopRight,
              ]}
            />

            {/*
             * BOTTOM LEFT
             */}

            <View
              style={[
                styles.corner,
                styles.cornerBottomLeft,
              ]}
            />

            {/*
             * BOTTOM RIGHT
             */}

            <View
              style={[
                styles.corner,
                styles.cornerBottomRight,
              ]}
            />

            {applying ? (
              <View
                style={
                  styles.processing
                }
              >
                <ActivityIndicator
                  size="large"
                  color={appearance.gold}
                />

                <Text
                  style={
                    styles.processingText
                  }
                >
                  Validating coupon...
                </Text>
              </View>
            ) : null}
          </View>

          {!errorMessage &&
          !applying ? (
            <Text
              style={
                styles.scanHint
              }
            >
              Hold steady while the
              QR code is scanned
            </Text>
          ) : null}
        </View>


        {/*
         * ===============================================
         * ERROR
         * ===============================================
         */}

        {errorMessage ? (
          <View
            style={
              styles.errorCard
            }
          >
            <Text
              style={
                styles.errorCardTitle
              }
            >
              Coupon Not Applied
            </Text>

            <Text
              style={
                styles.errorCardText
              }
            >
              {
                errorMessage
              }
            </Text>

            <Pressable
              onPress={
                handleScanAgain
              }
              style={
                styles.scanAgainButton
              }
            >
              <Text
                style={
                  styles.scanAgainText
                }
              >
                Scan Again
              </Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={
              styles.footerCard
            }
          >
            <Text
              style={
                styles.footerTitle
              }
            >
              QR Coupon
            </Text>

            <Text
              style={
                styles.footerText
              }
            >
              The discount is applied
              now. The coupon is only
              redeemed after payment
              succeeds.
            </Text>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}


/*
 * =====================================================
 * SCREEN
 * =====================================================
 */

export default function CouponScannerScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.UPDATE_ORDER
      }
    >
      <CouponScannerContent />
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

    overlay: {
      flex:
        1,

      paddingHorizontal:
        22,
    },

    cameraShade: {
      ...StyleSheet.absoluteFill,

      backgroundColor:
        appearance.cameraShade,
    },

    header: {
      backgroundColor: appearance.cameraPanel,
      padding: 14,
      borderRadius: radius.panel,
      paddingTop:
        12,
    },

    backButton: {
      alignSelf:
        "flex-start",

      paddingVertical:
        6,

      paddingRight:
        12,
    },

    title: {
      fontFamily: appearance.displayFont,
      marginTop:
        8,

      color:
        appearance.onAccent,

      fontSize: fontSize.title,

      fontWeight: '400',
    },

    subtitle: {
      marginTop:
        7,

      maxWidth:
        280,

      color:
        appearance.cream,

      fontSize: fontSize.caption,

      lineHeight:
        18,
    },

    scannerArea: {
      flex:
        1,

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    scanFrame: {
      width:
        250,

      height:
        250,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius: radius.sheet,

      backgroundColor:
        appearance.cameraFrame,
    },

    corner: {
      position:
        "absolute",

      width:
        44,

      height:
        44,

      borderColor:
        appearance.gold,
    },

    cornerTopLeft: {
      top:
        0,

      left:
        0,

      borderTopWidth:
        4,

      borderLeftWidth:
        4,

      borderTopLeftRadius:
        18,
    },

    cornerTopRight: {
      top:
        0,

      right:
        0,

      borderTopWidth:
        4,

      borderRightWidth:
        4,

      borderTopRightRadius:
        18,
    },

    cornerBottomLeft: {
      bottom:
        0,

      left:
        0,

      borderBottomWidth:
        4,

      borderLeftWidth:
        4,

      borderBottomLeftRadius:
        18,
    },

    cornerBottomRight: {
      right:
        0,

      bottom:
        0,

      borderRightWidth:
        4,

      borderBottomWidth:
        4,

      borderBottomRightRadius:
        18,
    },

    scanHint: {
      backgroundColor: appearance.cameraPanel,
      padding: 10,
      borderRadius: radius.small,
      marginTop:
        22,

      color:
        appearance.onAccent,

      fontSize: fontSize.caption,

      fontWeight:
        "600",

      textAlign:
        "center",
    },

    processing: {
      alignItems:
        "center",

      justifyContent:
        "center",

      paddingHorizontal:
        20,

      paddingVertical:
        20,

      borderRadius: radius.panel,

      backgroundColor:
        appearance.cameraPanel,
    },

    processingText: {
      marginTop:
        12,

      color:
        appearance.onAccent,

      fontSize: fontSize.caption,

      fontWeight:
        "700",
    },

    footerCard: {
      marginBottom:
        18,

      padding:
        16,

      borderRadius: radius.panel,

      backgroundColor:
        appearance.background,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    footerTitle: {
      color:
        appearance.text,

      fontSize: fontSize.caption,

      fontWeight:
        "800",
    },

    footerText: {
      marginTop:
        5,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

      lineHeight:
        15,
    },

    errorCard: {
      marginBottom:
        18,

      padding:
        18,

      borderRadius: radius.panel,

      backgroundColor:
        appearance.errorSurface,

      borderWidth:
        1,

      borderColor:
        appearance.error,
    },

    errorCardTitle: {
      color:
        appearance.error,

      fontSize: fontSize.detail,

      fontWeight:
        "800",
    },

    errorCardText: {
      marginTop:
        6,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

      lineHeight:
        17,
    },

    scanAgainButton: {
      marginTop:
        14,

      minHeight:
        48,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius: radius.control,

      backgroundColor:
        appearance.accent,
    },

    scanAgainText: {
      color:
        appearance.onAccent,

      fontSize: fontSize.caption,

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
        28,
    },

    loadingText: {
      marginTop:
        12,

      color:
        appearance.muted,

      fontSize: fontSize.caption,
    },

    errorTitle: {
      color:
        appearance.text,

      fontSize: fontSize.section,

      fontWeight:
        "800",
    },

    errorText: {
      marginTop:
        8,

      color:
        appearance.muted,

      fontSize: fontSize.caption,

      textAlign:
        "center",
    },

    secondaryButton: {
      marginTop:
        20,

      paddingHorizontal:
        22,

      paddingVertical:
        13,

      borderRadius: radius.control,

      backgroundColor:
        appearance.accent,
    },

    secondaryButtonText: {
      color:
        appearance.onAccent,

      fontWeight:
        "800",
    },
  });