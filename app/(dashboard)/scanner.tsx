import { appearance } from '@/src/constants/appearance';
import { couponMatchesBranch } from "@/src/constants/business";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";

import {
  router,
} from "expo-router";

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useCallback,
  useMemo,
  useState,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  extractCouponToken,
} from "@/src/features/coupons/coupon-token.utils";

import {
  getCouponByDisplayCode,
  getCouponByToken,
  redeemCoupon,
} from "@/src/features/coupons/coupon.service";

import type {
  Coupon,
} from "@/src/features/coupons/coupon.types";

import {
  useRole,
} from "@/src/features/members/useRole";


type ScannerMode =
  | "scanning"
  | "loading"
  | "preview"
  | "redeeming"
  | "success"
  | "error";


/*
 * =====================================================
 * COUPON AVAILABILITY
 * =====================================================
 */

function getCouponAvailability(
  coupon: Coupon
) {

  /*
   * =====================================================
   * REDEEMED / LIMIT REACHED
   * =====================================================
   */

  if (
    coupon.status ===
      "redeemed"
    ||
    coupon.redemptionCount >=
      coupon.maximumRedemptions
  ) {

    return {
      valid: false,

      message:
        "This coupon has already been redeemed.",
    };
  }


  /*
   * =====================================================
   * DISABLED
   * =====================================================
   */

  if (
    coupon.status ===
    "disabled"
  ) {

    return {
      valid: false,

      message:
        "This coupon has been disabled.",
    };
  }


  /*
   * =====================================================
   * STATUS
   * =====================================================
   */

  if (
    coupon.status !==
    "active"
  ) {

    return {
      valid: false,

      message:
        "This coupon is not active.",
    };
  }


  /*
   * =====================================================
   * DATE VALIDATION
   * =====================================================
   */

  const now =
    Date.now();


  if (
    coupon.validFrom &&
    coupon.validFrom.toMillis() >
      now
  ) {

    return {
      valid: false,

      message:
        "This coupon is not active yet.",
    };
  }


  if (
    coupon.expiresAt &&
    coupon.expiresAt.toMillis() <
      now
  ) {

    return {
      valid: false,

      message:
        "This coupon has expired.",
    };
  }


  /*
   * =====================================================
   * VALID
   * =====================================================
   */

  return {
    valid: true,

    message:
      "Coupon is valid and ready to redeem.",
  };
}


/*
 * =====================================================
 * FORMAT EXPIRY DATE
 * =====================================================
 */

function formatDate(
  coupon: Coupon
): string {

  if (
    !coupon.expiresAt
  ) {

    return "No expiry";
  }


  return coupon.expiresAt
    .toDate()
    .toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
}


/*
 * =====================================================
 * NORMALIZE DISPLAY CODE
 * =====================================================
 */

function normalizeDisplayCode(
  value: string
): string {

  return value
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}


/*
 * =====================================================
 * SCANNER CONTENT
 * =====================================================
 */

function ScannerContent() {

  const {
    member,
    businessId,
  } = useRole();


  /*
   * =====================================================
   * CAMERA
   * =====================================================
   */

  const [
    permission,
    requestPermission,
  ] =
    useCameraPermissions();


  /*
   * =====================================================
   * SCREEN STATE
   * =====================================================
   */

  const [
    mode,
    setMode,
  ] =
    useState<ScannerMode>(
      "scanning"
    );


  const [
    coupon,
    setCoupon,
  ] =
    useState<Coupon | null>(
      null
    );


  const [
    errorMessage,
    setErrorMessage,
  ] =
    useState<string | null>(
      null
    );


  /*
   * =====================================================
   * MANUAL CODE STATE
   * =====================================================
   */

  const [
    manualModalVisible,
    setManualModalVisible,
  ] =
    useState(false);


  const [
    manualCode,
    setManualCode,
  ] =
    useState("");


  const [
    manualError,
    setManualError,
  ] =
    useState<string | null>(
      null
    );


  const [
    manualLoading,
    setManualLoading,
  ] =
    useState(false);


  /*
   * =====================================================
   * AVAILABILITY
   * =====================================================
   */

  const availability =
    useMemo(
      () =>
        coupon
          ? getCouponAvailability(
              coupon
            )
          : null,
      [
        coupon,
      ]
    );


  /*
   * =====================================================
   * RESET
   * =====================================================
   */

  const resetScanner =
    useCallback(() => {

      setCoupon(
        null
      );

      setErrorMessage(
        null
      );

      setManualError(
        null
      );

      setManualCode(
        ""
      );

      setManualModalVisible(
        false
      );

      setMode(
        "scanning"
      );
    }, []);


  /*
   * =====================================================
   * APPLY FOUND COUPON
   * =====================================================
   */

  const applyFoundCoupon =
    useCallback(
      (
        foundCoupon: Coupon
      ) => {

        if (
          businessId &&
          !couponMatchesBranch(foundCoupon.businessId, businessId)
        ) {

          throw new Error(
            "This coupon belongs to another business."
          );
        }


        setCoupon(
          foundCoupon
        );

        setErrorMessage(
          null
        );

        setMode(
          "preview"
        );
      },
      [
        businessId,
      ]
    );


  /*
   * =====================================================
   * QR SCAN
   * =====================================================
   */

  const handleScanned =
    useCallback(
      async (
        result:
          BarcodeScanningResult
      ) => {

        if (
          mode !==
          "scanning"
        ) {

          return;
        }


        setMode(
          "loading"
        );

        setErrorMessage(
          null
        );


        try {

          const token =
            extractCouponToken(
              result.data
            );


          if (
            !token
          ) {

            throw new Error(
              "This QR code is not a valid coupon."
            );
          }


          const foundCoupon =
            await getCouponByToken(
              token
            );


          if (
            !foundCoupon
          ) {

            throw new Error(
              "Coupon not found."
            );
          }


          applyFoundCoupon(
            foundCoupon
          );

        } catch (error) {

          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unable to read this coupon."
          );


          setMode(
            "error"
          );
        }
      },
      [
        applyFoundCoupon,
        mode,
      ]
    );


  /*
   * =====================================================
   * OPEN MANUAL ENTRY
   * =====================================================
   */

  const openManualEntry =
    useCallback(() => {

      setManualCode(
        ""
      );

      setManualError(
        null
      );

      setManualModalVisible(
        true
      );
    }, []);


  /*
   * =====================================================
   * MANUAL LOOKUP
   * =====================================================
   */

  const handleManualLookup =
    useCallback(
      async () => {

        const code =
          normalizeDisplayCode(
            manualCode
          );


        if (
          !code
        ) {

          setManualError(
            "Enter the coupon code."
          );

          return;
        }


        if (
          !businessId
        ) {

          setManualError(
            "Business information is unavailable."
          );

          return;
        }


        setManualLoading(
          true
        );

        setManualError(
          null
        );


        try {

          const foundCoupon =
            await getCouponByDisplayCode(
              code,
              businessId
            );


          if (
            !foundCoupon
          ) {

            throw new Error(
              "No coupon was found with this code."
            );
          }


          setManualModalVisible(
            false
          );

          setManualCode(
            ""
          );


          applyFoundCoupon(
            foundCoupon
          );

        } catch (error) {

          setManualError(
            error instanceof Error
              ? error.message
              : "Unable to find this coupon."
          );

        } finally {

          setManualLoading(
            false
          );
        }
      },
      [
        applyFoundCoupon,
        businessId,
        manualCode,
      ]
    );


  /*
   * =====================================================
   * REDEEM
   * =====================================================
   */

  const handleRedeem =
    useCallback(
      async () => {

        if (
          !coupon ||
          !businessId ||
          !member
        ) {

          return;
        }


        setMode(
          "redeeming"
        );


        try {

          await redeemCoupon({

            couponToken:
              coupon.token,

            businessId,

            member,
          });


          setCoupon(
            (
              current
            ) =>
              current
                ? {
                    ...current,

                    status:
                      "redeemed",

                    redemptionCount:
                      current.redemptionCount +
                      1,
                  }
                : null
          );


          setMode(
            "success"
          );

        } catch (error) {

          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unable to redeem this coupon."
          );


          setMode(
            "error"
          );
        }
      },
      [
        businessId,
        coupon,
        member,
      ]
    );


  /*
   * =====================================================
   * MANUAL ENTRY MODAL
   * =====================================================
   */

  const manualEntryModal =
    (
      <Modal
        visible={
          manualModalVisible
        }

        transparent

        animationType="fade"

        onRequestClose={() => {

          if (
            !manualLoading
          ) {

            setManualModalVisible(
              false
            );
          }
        }}
      >

        <View
          style={
            styles.modalBackdrop
          }
        >

          <View
            style={
              styles.manualCard
            }
          >

            <Text
              style={
                styles.manualEyebrow
              }
            >
              MANUAL LOOKUP
            </Text>


            <Text
              style={
                styles.manualTitle
              }
            >
              Enter coupon code
            </Text>


            <Text
              style={
                styles.manualDescription
              }
            >
              Use this if the customer's QR code cannot be scanned.
            </Text>


            <Text
              style={
                styles.manualInputLabel
              }
            >
              DISPLAY CODE
            </Text>


            <TextInput
              value={
                manualCode
              }

              onChangeText={(
                value
              ) => {

                setManualCode(
                  value.toUpperCase()
                );

                setManualError(
                  null
                );
              }}

              placeholder="FDA-XXXX-XXXX"

              placeholderTextColor="#68756D"

              autoCapitalize="characters"

              autoCorrect={
                false
              }

              keyboardType="default"

              returnKeyType="search"

              editable={
                !manualLoading
              }

              maxLength={
                20
              }

              onSubmitEditing={() => {

                void handleManualLookup();
              }}

              style={
                styles.manualInput
              }
            />


            {
              manualError
                ? (
                    <View
                      style={
                        styles.manualErrorBox
                      }
                    >

                      <Text
                        style={
                          styles.manualErrorText
                        }
                      >
                        {
                          manualError
                        }
                      </Text>

                    </View>
                  )
                : null
            }


            <Pressable
              disabled={
                manualLoading
              }

              onPress={() =>
                void handleManualLookup()
              }

              style={[
                styles.manualFindButton,

                manualLoading &&
                  styles.disabledButton,
              ]}
            >

              {
                manualLoading
                  ? (
                      <ActivityIndicator
                        color={appearance.background}
                      />
                    )
                  : (
                      <Text
                        style={
                          styles.primaryButtonText
                        }
                      >
                        Find coupon
                      </Text>
                    )
              }

            </Pressable>


            <Pressable
              disabled={
                manualLoading
              }

              onPress={() => {

                setManualModalVisible(
                  false
                );

                setManualError(
                  null
                );
              }}

              style={
                styles.manualCancelButton
              }
            >

              <Text
                style={
                  styles.manualCancelText
                }
              >
                Cancel
              </Text>

            </Pressable>

          </View>

        </View>

      </Modal>
    );


  /*
   * =====================================================
   * CAMERA PERMISSION LOADING
   * =====================================================
   */

  if (
    !permission
  ) {

    return (
      <>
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

        {
          manualEntryModal
        }
      </>
    );
  }


  /*
   * =====================================================
   * CAMERA PERMISSION DENIED
   * =====================================================
   */

  if (
    !permission.granted
  ) {

    return (
      <>
        <View
          style={
            styles.center
          }
        >

          <View
            style={
              styles.cameraPermissionIcon
            }
          >

            <Text
              style={
                styles.cameraPermissionText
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
            Camera permission required
          </Text>


          <Text
            style={
              styles.permissionDescription
            }
          >
            Allow camera access to scan customer coupon QR codes, or enter the coupon code manually.
          </Text>


          <Pressable
            onPress={
              requestPermission
            }

            style={
              styles.primaryButton
            }
          >

            <Text
              style={
                styles.primaryButtonText
              }
            >
              Allow camera
            </Text>

          </Pressable>


          <Pressable
            onPress={
              openManualEntry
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
              Enter coupon code
            </Text>

          </Pressable>


          <Pressable
            onPress={() =>
              router.back()
            }

            style={
              styles.linkButton
            }
          >

            <Text
              style={
                styles.linkText
              }
            >
              Go back
            </Text>

          </Pressable>

        </View>

        {
          manualEntryModal
        }
      </>
    );
  }


  /*
   * =====================================================
   * CAMERA SCANNER
   * =====================================================
   */

  if (
    mode ===
      "scanning"
    ||
    mode ===
      "loading"
  ) {

    return (
      <>
        <View
          style={
            styles.camera
          }
        >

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
              mode ===
              "scanning"
                ? handleScanned
                : undefined
            }
          />


          <View
            style={
              styles.overlay
            }
          >

            <View
              style={
                styles.scannerHeader
              }
            >

              <Pressable
                onPress={() =>
                  router.back()
                }
              >

                <Text
                  style={
                    styles.scannerBack
                  }
                >
                  ‹ Back
                </Text>

              </Pressable>


              <Text
                style={
                  styles.scannerHeading
                }
              >
                Scan Coupon
              </Text>


              <View
                style={{
                  width: 50,
                }}
              />

            </View>


            <View
              style={
                styles.scanBox
              }
            />


            <View
              style={
                styles.scannerBottom
              }
            >

              <View
                style={
                  styles.scanInstruction
                }
              >

                {
                  mode ===
                  "loading"
                    ? (
                        <>
                          <ActivityIndicator
                            color={appearance.background}
                          />

                          <Text
                            style={
                              styles.scanInstructionText
                            }
                          >
                            Checking coupon...
                          </Text>
                        </>
                      )
                    : (
                        <Text
                          style={
                            styles.scanInstructionText
                          }
                        >
                          Place the customer's QR code inside the frame
                        </Text>
                      )
                }

              </View>


              {
                mode ===
                "scanning"
                  ? (
                      <>
                        <Text
                          style={
                            styles.cantScanText
                          }
                        >
                          Can't scan the QR?
                        </Text>


                        <Pressable
                          onPress={
                            openManualEntry
                          }

                          style={
                            styles.manualButton
                          }
                        >

                          <Text
                            style={
                              styles.manualButtonText
                            }
                          >
                            Enter coupon code
                          </Text>

                        </Pressable>
                      </>
                    )
                  : null
              }

            </View>

          </View>

        </View>

        {
          manualEntryModal
        }
      </>
    );
  }


  /*
   * =====================================================
   * SUCCESS
   * =====================================================
   */

  if (
    mode ===
    "success"
  ) {

    return (
      <>
        <View
          style={
            styles.center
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
              styles.resultTitle
            }
          >
            Coupon Redeemed
          </Text>


          <Text
            style={
              styles.successOffer
            }
          >
            {
              coupon?.offerLabel
            }
          </Text>


          <View
            style={
              styles.successCard
            }
          >

            <Text
              style={
                styles.smallLabel
              }
            >
              COUPON
            </Text>


            <Text
              style={
                styles.token
              }
            >
              {
                coupon?.displayCode
              }
            </Text>


            <Text
              style={
                styles.successDescription
              }
            >
              Redemption successfully recorded.
            </Text>

          </View>


          <Pressable
            onPress={
              resetScanner
            }

            style={
              styles.primaryButton
            }
          >

            <Text
              style={
                styles.primaryButtonText
              }
            >
              Redeem another coupon
            </Text>

          </Pressable>


          <Pressable
            onPress={() =>
              router.replace(
                "/dashboard"
              )
            }

            style={
              styles.linkButton
            }
          >

            <Text
              style={
                styles.linkText
              }
            >
              Dashboard
            </Text>

          </Pressable>

        </View>

        {
          manualEntryModal
        }
      </>
    );
  }


  /*
   * =====================================================
   * ERROR
   * =====================================================
   */

  if (
    mode ===
      "error"
    ||
    !coupon
  ) {

    return (
      <>
        <View
          style={
            styles.center
          }
        >

          <View
            style={
              styles.errorCircle
            }
          >

            <Text
              style={
                styles.errorIcon
              }
            >
              !
            </Text>

          </View>


          <Text
            style={
              styles.resultTitle
            }
          >
            Coupon unavailable
          </Text>


          <Text
            style={
              styles.errorText
            }
          >
            {
              errorMessage
            }
          </Text>


          <Pressable
            onPress={
              resetScanner
            }

            style={
              styles.primaryButton
            }
          >

            <Text
              style={
                styles.primaryButtonText
              }
            >
              Scan again
            </Text>

          </Pressable>


          <Pressable
            onPress={
              openManualEntry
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
              Enter coupon code
            </Text>

          </Pressable>

        </View>

        {
          manualEntryModal
        }
      </>
    );
  }


  /*
   * =====================================================
   * COUPON PREVIEW
   * =====================================================
   */

  return (
    <>
      <ScrollView
        contentContainerStyle={
          styles.preview
        }
      >

        <Pressable
          onPress={
            resetScanner
          }
        >

          <Text
            style={
              styles.previewBack
            }
          >
            ‹ Scan another
          </Text>

        </Pressable>


        <Text
          style={
            styles.eyebrow
          }
        >
          COUPON VERIFICATION
        </Text>


        <Text
          style={
            styles.previewTitle
          }
        >
          Review coupon
        </Text>


        <View
          style={
            styles.couponCard
          }
        >

          <View
            style={
              styles.couponTop
            }
          >

            <Text
              style={
                styles.brand
              }
            >
              FLORE D’AMORE
            </Text>


            <View
              style={[
                styles.statusBadge,

                availability?.valid
                  ? styles.validBadge
                  : styles.invalidBadge,
              ]}
            >

              <Text
                style={
                  styles.statusText
                }
              >
                {
                  availability?.valid
                    ? "VALID"
                    : "INVALID"
                }
              </Text>

            </View>

          </View>


          <Text
            style={
              styles.offerTitle
            }
          >
            {
              coupon.offerLabel
            }
          </Text>


          {
            coupon.minimumOrderAmount >
            0
              ? (
                  <Text
                    style={
                      styles.offerDescription
                    }
                  >
                    On orders above ₹
                    {
                      coupon.minimumOrderAmount.toLocaleString(
                        "en-IN"
                      )
                    }
                  </Text>
                )
              : null
          }


          <View
            style={
              styles.divider
            }
          />


          <View
            style={
              styles.detailRow
            }
          >

            <Text
              style={
                styles.detailLabel
              }
            >
              Coupon
            </Text>


            <Text
              style={
                styles.detailValue
              }
            >
              {
                coupon.displayCode
              }
            </Text>

          </View>


          <View
            style={
              styles.detailRow
            }
          >

            <Text
              style={
                styles.detailLabel
              }
            >
              Minimum order
            </Text>


            <Text
              style={
                styles.detailValue
              }
            >
              ₹
              {
                coupon.minimumOrderAmount.toLocaleString(
                  "en-IN"
                )
              }
            </Text>

          </View>


          <View
            style={
              styles.detailRow
            }
          >

            <Text
              style={
                styles.detailLabel
              }
            >
              Valid until
            </Text>


            <Text
              style={
                styles.detailValue
              }
            >
              {
                formatDate(
                  coupon
                )
              }
            </Text>

          </View>


          <View
            style={
              styles.detailRow
            }
          >

            <Text
              style={
                styles.detailLabel
              }
            >
              Usage
            </Text>


            <Text
              style={
                styles.detailValue
              }
            >
              {
                coupon.redemptionCount
              }
              /
              {
                coupon.maximumRedemptions
              }
            </Text>

          </View>


          {
            coupon.terms
              ? (
                  <>
                    <View
                      style={
                        styles.divider
                      }
                    />


                    <Text
                      style={
                        styles.termsLabel
                      }
                    >
                      OFFER TERMS
                    </Text>


                    <Text
                      style={
                        styles.termsText
                      }
                    >
                      {
                        coupon.terms
                      }
                    </Text>
                  </>
                )
              : null
          }


          <View
            style={
              availability?.valid
                ? styles.validMessage
                : styles.invalidMessage
            }
          >

            <Text
              style={
                styles.availabilityText
              }
            >
              {
                availability?.message
              }
            </Text>

          </View>

        </View>


        <Pressable
          disabled={
            !availability?.valid
            ||
            mode ===
              "redeeming"
          }

          onPress={() => {

            Alert.alert(
              "Confirm redemption",

              `Redeem ${coupon.displayCode}? This coupon cannot be used again.`,

              [
                {
                  text:
                    "Cancel",

                  style:
                    "cancel",
                },

                {
                  text:
                    "Redeem",

                  onPress:
                    () =>
                      void handleRedeem(),
                },
              ]
            );
          }}

          style={[
            styles.redeemButton,

            !availability?.valid
            &&
            styles.disabledButton,
          ]}
        >

          {
            mode ===
            "redeeming"
              ? (
                  <ActivityIndicator
                    color={appearance.background}
                  />
                )
              : (
                  <Text
                    style={
                      styles.primaryButtonText
                    }
                  >
                    Confirm redemption
                  </Text>
                )
          }

        </Pressable>


        <Text
          style={
            styles.warning
          }
        >
          Make sure the customer has met the offer conditions before redeeming.
        </Text>

      </ScrollView>

      {
        manualEntryModal
      }
    </>
  );
}


/*
 * =====================================================
 * SCREEN
 * =====================================================
 */

export default function ScannerScreen() {

  return (
    <PermissionGuard
      permission={
        PERMISSIONS.REDEEM_COUPON
      }
    >

      <SafeAreaView
        style={
          styles.screen
        }
      >

        <ScannerContent />

      </SafeAreaView>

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
      flex: 1,
      backgroundColor:
        appearance.background,
    },

    center: {
      flex: 1,
      justifyContent:
        "center",
      alignItems:
        "center",
      padding: 24,
    },

    loadingText: {
      color:
        "#B8C0BA",
      marginTop: 15,
    },

    camera: {
      flex: 1,
    },

    overlay: {
      flex: 1,
      justifyContent:
        "space-between",
      padding: 24,
    },

    scannerHeader: {
      flexDirection:
        "row",
      justifyContent:
        "space-between",
      alignItems:
        "center",
    },

    scannerBack: {
      color:
        "#FFFFFF",
      fontSize: 16,
      fontWeight:
        "700",
    },

    scannerHeading: {
      color:
        "#FFFFFF",
      fontSize: 18,
      fontWeight:
        "700",
    },

    scanBox: {
      width: 270,
      height: 270,
      alignSelf:
        "center",
      borderWidth: 4,
      borderColor:
        appearance.gold,
      borderRadius: 24,
    },

    scannerBottom: {
      gap: 12,
    },

    scanInstruction: {
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      backgroundColor:
        appearance.cream,
      padding: 16,
      borderRadius: 16,
    },

    scanInstructionText: {
      color:
        appearance.background,
      fontWeight:
        "700",
      textAlign:
        "center",
      marginLeft: 8,
    },

    cantScanText: {
      color:
        "#FFFFFF",
      fontSize: 13,
      fontWeight:
        "600",
      textAlign:
        "center",
      textShadowColor:
        "rgba(0,0,0,0.8)",
      textShadowOffset: {
        width: 0,
        height: 1,
      },
      textShadowRadius: 3,
    },

    manualButton: {
      height: 50,
      alignItems:
        "center",
      justifyContent:
        "center",
      borderWidth: 1,
      borderColor:
        appearance.gold,
      backgroundColor:
        "rgba(7,28,18,0.9)",
      borderRadius: 14,
    },

    manualButtonText: {
      color:
        appearance.gold,
      fontSize: 15,
      fontWeight:
        "800",
    },

    cameraPermissionIcon: {
      width: 80,
      height: 80,
      borderRadius: 40,
      borderWidth: 1,
      borderColor:
        appearance.gold,
      justifyContent:
        "center",
      alignItems:
        "center",
    },

    cameraPermissionText: {
      color:
        appearance.gold,
      fontSize: 22,
      fontWeight:
        "800",
    },

    permissionTitle: {
      color:
        appearance.cream,
      fontSize: 25,
      fontWeight:
        "700",
      marginTop: 24,
      textAlign:
        "center",
    },

    permissionDescription: {
      color:
        appearance.muted,
      fontSize: 15,
      lineHeight: 22,
      textAlign:
        "center",
      marginVertical: 12,
    },

    primaryButton: {
      width:
        "100%",
      height: 54,
      justifyContent:
        "center",
      alignItems:
        "center",
      backgroundColor:
        appearance.gold,
      borderRadius: 14,
      marginTop: 18,
    },

    primaryButtonText: {
      color:
        appearance.background,
      fontSize: 15,
      fontWeight:
        "800",
    },

    secondaryButton: {
      width:
        "100%",
      height: 54,
      justifyContent:
        "center",
      alignItems:
        "center",
      borderWidth: 1,
      borderColor:
        appearance.gold,
      borderRadius: 14,
      marginTop: 12,
    },

    secondaryButtonText: {
      color:
        appearance.gold,
      fontSize: 15,
      fontWeight:
        "800",
    },

    linkButton: {
      padding: 18,
    },

    linkText: {
      color:
        appearance.gold,
      fontWeight:
        "700",
    },

    successCircle: {
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor:
        "#173D2A",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    successCheck: {
      color:
        "#64CB87",
      fontSize: 45,
      fontWeight:
        "800",
    },

    resultTitle: {
      color:
        appearance.cream,
      fontSize: 28,
      fontWeight:
        "700",
      marginTop: 22,
      textAlign:
        "center",
    },

    successOffer: {
      color:
        appearance.gold,
      fontSize: 17,
      marginTop: 8,
      textAlign:
        "center",
    },

    successCard: {
      width:
        "100%",
      backgroundColor:
        appearance.surface,
      borderRadius: 18,
      padding: 18,
      marginTop: 25,
    },

    smallLabel: {
      color:
        appearance.muted,
      fontSize: 11,
    },

    token: {
      color:
        appearance.cream,
      fontSize: 19,
      fontWeight:
        "800",
      marginTop: 6,
    },

    successDescription: {
      color:
        appearance.muted,
      marginTop: 10,
    },

    errorCircle: {
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor:
        "#42201E",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    errorIcon: {
      color:
        "#FFCAC4",
      fontSize: 44,
      fontWeight:
        "800",
    },

    errorText: {
      color:
        "#FFCAC4",
      fontSize: 15,
      textAlign:
        "center",
      lineHeight: 22,
      marginTop: 12,
    },

    preview: {
      padding: 22,
      paddingBottom: 40,
    },

    previewBack: {
      color:
        appearance.gold,
      fontWeight:
        "700",
      paddingVertical: 10,
    },

    eyebrow: {
      color:
        appearance.gold,
      fontSize: 11,
      fontWeight:
        "700",
      letterSpacing: 2,
      marginTop: 18,
    },

    previewTitle: {
      color:
        appearance.cream,
      fontSize: 28,
      fontWeight:
        "700",
      marginTop: 8,
    },

    couponCard: {
      backgroundColor:
        appearance.surface,
      borderWidth: 1,
      borderColor:
        appearance.border,
      borderRadius: 22,
      padding: 20,
      marginTop: 22,
    },

    couponTop: {
      flexDirection:
        "row",
      justifyContent:
        "space-between",
      alignItems:
        "center",
    },

    brand: {
      color:
        appearance.gold,
      fontSize: 11,
      fontWeight:
        "700",
      letterSpacing: 1.7,
    },

    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
    },

    validBadge: {
      backgroundColor:
        "#173D2A",
    },

    invalidBadge: {
      backgroundColor:
        "#42201E",
    },

    statusText: {
      color:
        "#FFFFFF",
      fontSize: 10,
      fontWeight:
        "800",
    },

    offerTitle: {
      color:
        appearance.cream,
      fontSize: 29,
      fontWeight:
        "800",
      marginTop: 20,
    },

    offerDescription: {
      color:
        "#BFB5A5",
      fontSize: 15,
      marginTop: 7,
    },

    divider: {
      height: 1,
      backgroundColor:
        appearance.border,
      marginVertical: 20,
    },

    detailRow: {
      flexDirection:
        "row",
      justifyContent:
        "space-between",
      gap: 20,
      marginBottom: 13,
    },

    detailLabel: {
      color:
        appearance.muted,
      fontSize: 13,
    },

    detailValue: {
      flexShrink: 1,
      color:
        appearance.cream,
      fontSize: 13,
      fontWeight:
        "700",
      textAlign:
        "right",
    },

    termsLabel: {
      color:
        appearance.muted,
      fontSize: 10,
      fontWeight:
        "700",
      letterSpacing: 1.2,
    },

    termsText: {
      color:
        "#BFB5A5",
      fontSize: 13,
      lineHeight: 19,
      marginTop: 7,
    },

    validMessage: {
      backgroundColor:
        "#173D2A",
      borderRadius: 12,
      padding: 13,
      marginTop: 8,
    },

    invalidMessage: {
      backgroundColor:
        "#42201E",
      borderRadius: 12,
      padding: 13,
      marginTop: 8,
    },

    availabilityText: {
      color:
        appearance.cream,
      fontSize: 13,
      textAlign:
        "center",
    },

    redeemButton: {
      height: 56,
      justifyContent:
        "center",
      alignItems:
        "center",
      backgroundColor:
        appearance.gold,
      borderRadius: 14,
      marginTop: 22,
    },

    disabledButton: {
      opacity: 0.4,
    },

    warning: {
      color:
        appearance.muted,
      fontSize: 12,
      lineHeight: 18,
      textAlign:
        "center",
      marginTop: 12,
    },

    modalBackdrop: {
      flex: 1,
      justifyContent:
        "center",
      padding: 22,
      backgroundColor:
        "rgba(0,0,0,0.72)",
    },

    manualCard: {
      backgroundColor:
        appearance.surface,
      borderWidth: 1,
      borderColor:
        appearance.border,
      borderRadius: 24,
      padding: 22,
    },

    manualEyebrow: {
      color:
        appearance.gold,
      fontSize: 10,
      fontWeight:
        "800",
      letterSpacing: 1.8,
    },

    manualTitle: {
      color:
        appearance.cream,
      fontSize: 25,
      fontWeight:
        "800",
      marginTop: 8,
    },

    manualDescription: {
      color:
        appearance.muted,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 8,
    },

    manualInputLabel: {
      color:
        appearance.muted,
      fontSize: 10,
      fontWeight:
        "800",
      letterSpacing: 1.3,
      marginTop: 24,
      marginBottom: 8,
    },

    manualInput: {
      height: 58,
      backgroundColor:
        appearance.background,
      borderWidth: 1,
      borderColor:
        appearance.border,
      borderRadius: 14,
      paddingHorizontal: 16,
      color:
        appearance.cream,
      fontSize: 19,
      fontWeight:
        "800",
      letterSpacing: 1.2,
    },

    manualErrorBox: {
      backgroundColor:
        "#42201E",
      borderRadius: 10,
      padding: 11,
      marginTop: 10,
    },

    manualErrorText: {
      color:
        "#FFCAC4",
      fontSize: 13,
      lineHeight: 18,
    },

    manualFindButton: {
      height: 54,
      alignItems:
        "center",
      justifyContent:
        "center",
      backgroundColor:
        appearance.gold,
      borderRadius: 14,
      marginTop: 18,
    },

    manualCancelButton: {
      height: 48,
      alignItems:
        "center",
      justifyContent:
        "center",
      marginTop: 5,
    },

    manualCancelText: {
      color:
        appearance.gold,
      fontSize: 14,
      fontWeight:
        "700",
    },
  });