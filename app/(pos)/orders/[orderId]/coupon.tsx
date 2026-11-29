import { appearance } from '@/src/constants/appearance';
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
            color={appearance.gold}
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
      <SafeAreaView
        style={
          styles.screen
        }
      >
        <View
          style={
            styles.permissionContainer
          }
        >
          <Pressable
            onPress={
              handleBack
            }
          >
            <Text
              style={
                styles.back
              }
            >
              ‹ Back
            </Text>
          </Pressable>

          <View
            style={
              styles.permissionContent
            }
          >
            <View
              style={
                styles.permissionIcon
              }
            >
              <Text
                style={
                  styles.permissionIconText
                }
              >
                QR
              </Text>
            </View>

            <Text
              style={
                styles.permissionTitle
              }
            >
              Camera Permission Required
            </Text>

            <Text
              style={
                styles.permissionText
              }
            >
              Camera access is required
              to scan customer coupon QR
              codes.
            </Text>

            <Pressable
              onPress={() => {
                void requestPermission();
              }}
              style={
                styles.permissionButton
              }
            >
              <Text
                style={
                  styles.permissionButtonText
                }
              >
                Allow Camera
              </Text>
            </Pressable>
          </View>
        </View>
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
          <Pressable
            onPress={
              handleBack
            }
            style={
              styles.backButton
            }
          >
            <Text
              style={
                styles.back
              }
            >
              ‹ Back
            </Text>
          </Pressable>

          <Text
            style={
              styles.brand
            }
          >
            FLORE D’AMORE
          </Text>

          <Text
            style={
              styles.title
            }
          >
            Scan Coupon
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
        "rgba(7, 28, 18, 0.34)",
    },

    header: {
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

    back: {
      color:
        appearance.gold,

      fontSize:
        16,

      fontWeight:
        "700",
    },

    brand: {
      marginTop:
        18,

      color:
        appearance.gold,

      fontSize:
        11,

      fontWeight:
        "700",

      letterSpacing:
        2.4,
    },

    title: {
      fontFamily: appearance.displayFont,
      marginTop:
        8,

      color:
        appearance.cream,

      fontSize:
        30,

      fontWeight: '400',
    },

    subtitle: {
      marginTop:
        7,

      maxWidth:
        280,

      color:
        "#CBD4CE",

      fontSize:
        12,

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

      borderRadius:
        24,

      backgroundColor:
        "rgba(7, 28, 18, 0.10)",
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
      marginTop:
        22,

      color:
        appearance.cream,

      fontSize:
        11,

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

      borderRadius:
        16,

      backgroundColor:
        "rgba(7, 28, 18, 0.88)",
    },

    processingText: {
      marginTop:
        12,

      color:
        appearance.cream,

      fontSize:
        12,

      fontWeight:
        "700",
    },

    footerCard: {
      marginBottom:
        18,

      padding:
        16,

      borderRadius:
        16,

      backgroundColor:
        "rgba(16, 43, 30, 0.94)",

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    footerTitle: {
      color:
        appearance.cream,

      fontSize:
        13,

      fontWeight:
        "800",
    },

    footerText: {
      marginTop:
        5,

      color:
        appearance.muted,

      fontSize:
        10,

      lineHeight:
        15,
    },

    errorCard: {
      marginBottom:
        18,

      padding:
        18,

      borderRadius:
        16,

      backgroundColor:
        "rgba(16, 43, 30, 0.97)",

      borderWidth:
        1,

      borderColor:
        "#9D5F5F",
    },

    errorCardTitle: {
      color:
        "#EFA0A0",

      fontSize:
        14,

      fontWeight:
        "800",
    },

    errorCardText: {
      marginTop:
        6,

      color:
        "#D1BBB8",

      fontSize:
        11,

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

      borderRadius:
        13,

      backgroundColor:
        appearance.gold,
    },

    scanAgainText: {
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
        28,
    },

    loadingText: {
      marginTop:
        12,

      color:
        appearance.muted,

      fontSize:
        12,
    },

    permissionContainer: {
      flex:
        1,

      paddingHorizontal:
        22,

      paddingTop:
        16,
    },

    permissionContent: {
      flex:
        1,

      alignItems:
        "center",

      justifyContent:
        "center",

      paddingBottom:
        80,
    },

    permissionIcon: {
      width:
        70,

      height:
        70,

      alignItems:
        "center",

      justifyContent:
        "center",

      borderRadius:
        22,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,
    },

    permissionIconText: {
      color:
        appearance.gold,

      fontSize:
        22,

      fontWeight:
        "900",
    },

    permissionTitle: {
      marginTop:
        20,

      color:
        appearance.cream,

      fontSize:
        20,

      fontWeight:
        "800",

      textAlign:
        "center",
    },

    permissionText: {
      marginTop:
        8,

      maxWidth:
        280,

      color:
        appearance.muted,

      fontSize:
        12,

      lineHeight:
        18,

      textAlign:
        "center",
    },

    permissionButton: {
      marginTop:
        22,

      minWidth:
        190,

      minHeight:
        52,

      alignItems:
        "center",

      justifyContent:
        "center",

      paddingHorizontal:
        22,

      borderRadius:
        14,

      backgroundColor:
        appearance.gold,
    },

    permissionButtonText: {
      color:
        appearance.background,

      fontSize:
        14,

      fontWeight:
        "800",
    },

    errorTitle: {
      color:
        appearance.cream,

      fontSize:
        21,

      fontWeight:
        "800",
    },

    errorText: {
      marginTop:
        8,

      color:
        appearance.muted,

      fontSize:
        12,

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

      borderRadius:
        13,

      backgroundColor:
        appearance.gold,
    },

    secondaryButtonText: {
      color:
        appearance.background,

      fontWeight:
        "800",
    },
  });