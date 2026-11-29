import { appearance } from '@/src/constants/appearance';
import {
  router,
} from "expo-router";

import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  getRecentRedemptions,
} from "@/src/features/redemptions/redemption.service";

import type {
  Redemption,
} from "@/src/features/redemptions/redemption.types";

import {
  useRole,
} from "@/src/features/members/useRole";

function formatDate(
  redemption: Redemption
) {
  if (
    !redemption.redeemedAt
  ) {
    return "Recently";
  }

  return redemption.redeemedAt
    .toDate()
    .toLocaleString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    );
}

function RedemptionContent() {
  const {
    businessId,
    hasPermission,
  } = useRole();

  const [
    redemptions,
    setRedemptions,
  ] = useState<Redemption[]>(
    []
  );

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState<string | null>(
    null
  );

  const loadData =
    useCallback(
      async (
        refresh = false
      ) => {
        if (!businessId) {
          return;
        }

        refresh
          ? setRefreshing(true)
          : setLoading(true);

        setError(null);

        try {
          const results =
            await getRecentRedemptions(
              businessId
            );

          setRedemptions(
            results
          );
        } catch (
          loadError
        ) {
          console.error(
            loadError
          );

          setError(
            "Unable to load redemption history."
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [
        businessId,
      ]
    );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <SafeAreaView
      style={
        styles.screen
      }
    >
      <ScrollView
        contentContainerStyle={
          styles.container
        }
        refreshControl={
          <RefreshControl
            refreshing={
              refreshing
            }
            onRefresh={() =>
              void loadData(
                true
              )
            }
            tintColor={appearance.gold}
          />
        }
      >
        <Pressable
          onPress={() =>
            router.back()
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
            styles.eyebrow
          }
        >
          FLORE D’AMORE
        </Text>

        <Text
          style={
            styles.title
          }
        >
          Redemption History
        </Text>

        <Text
          style={
            styles.description
          }
        >
          Recently redeemed customer
          coupons.
        </Text>

        {loading ? (
          <View
            style={
              styles.loading
            }
          >
            <ActivityIndicator
              size="large"
              color={appearance.gold}
            />
          </View>
        ) : null}

        {!loading &&
        error ? (
          <View
            style={
              styles.messageCard
            }
          >
            <Text
              style={
                styles.message
              }
            >
              {error}
            </Text>
          </View>
        ) : null}

        {!loading &&
        !error &&
        redemptions.length ===
          0 ? (
          <View
            style={
              styles.messageCard
            }
          >
            <Text
              style={
                styles.emptyTitle
              }
            >
              No redemptions yet
            </Text>

            <Text
              style={
                styles.message
              }
            >
              Redeemed coupons will
              appear here.
            </Text>
          </View>
        ) : null}

        <View
          style={
            styles.list
          }
        >
          {redemptions.map(
            (
              redemption
            ) => (
              <View
                key={
                  redemption.id
                }
                style={
                  styles.card
                }
              >
                <View
                  style={
                    styles.cardTop
                  }
                >
                  <View
                    style={
                      styles.check
                    }
                  >
                    <Text
                      style={
                        styles.checkText
                      }
                    >
                      ✓
                    </Text>
                  </View>

                  <View
                    style={{
                      flex: 1,
                    }}
                  >
                    <Text
                      style={
                        styles.offer
                      }
                    >
                      {
                        redemption.offerTitle
                      }
                    </Text>

                    <Text
                      style={
                        styles.token
                      }
                    >
                      {
                        redemption.couponCode ? `Coupon: ${redemption.couponCode}` : "Coupon code unavailable"
                      }
                    </Text>
                  </View>
                </View>

                <View
                  style={
                    styles.divider
                  }
                />
                {redemption.orderId ? <Pressable accessibilityRole="link" style={{ paddingVertical: 12 }} onPress={() => router.push({ pathname: "/(pos)/orders/[orderId]", params: { orderId: redemption.orderId! } })}>
                  <Text style={styles.token}>View bill {redemption.orderNumber ? `#${redemption.orderNumber}` : ""} ›</Text>
                </Pressable> : <Text style={[styles.label, { marginBottom: 12 }]}>Standalone redemption · No linked bill</Text>}
                {redemption.customerId && hasPermission(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS) && <Pressable accessibilityRole="link" style={{ paddingVertical: 12 }} onPress={() => router.push({ pathname: "/(dashboard)/customers/[customerId]", params: { customerId: redemption.customerId! } })}>
                  <Text style={styles.token}>View linked customer analytics ›</Text>
                </Pressable>}


                <View
                  style={
                    styles.row
                  }
                >
                  <Text
                    style={
                      styles.label
                    }
                  >
                    Redeemed
                  </Text>

                  <Text
                    style={
                      styles.value
                    }
                  >
                    {
                      formatDate(
                        redemption
                      )
                    }
                  </Text>
                </View>
              </View>
            )
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function RedemptionsScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_REDEMPTIONS
      }
    >
      <RedemptionContent />
    </PermissionGuard>
  );
}

const styles =
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor:
        appearance.background,
    },

    container: {
      padding: 22,
      paddingBottom: 40,
    },

    back: {
      color: appearance.gold,
      fontSize: 16,
      fontWeight: "700",
      paddingVertical: 10,
    },

    eyebrow: {
      color: appearance.gold,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 2,
      marginTop: 17,
    },

    title: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 29,
      fontWeight: '400',
      marginTop: 8,
    },

    description: {
      color: appearance.muted,
      marginTop: 7,
    },

    loading: {
      paddingVertical: 60,
    },

    messageCard: {
      backgroundColor:
        appearance.surface,

      borderRadius: 18,
      padding: 24,
      marginTop: 25,
    },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 18,
      fontWeight: '400',
      textAlign: "center",
    },

    message: {
      color: appearance.muted,
      textAlign: "center",
      marginTop: 7,
    },

    list: {
      gap: 12,
      marginTop: 24,
    },

    card: {
      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 18,
      padding: 17,
    },

    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    check: {
      width: 42,
      height: 42,
      borderRadius: 21,

      backgroundColor:
        "#173D2A",

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    checkText: {
      color: "#64CB87",
      fontSize: 22,
      fontWeight: "800",
    },

    offer: {
      color: appearance.cream,
      fontSize: 16,
      fontWeight: "700",
    },

    token: {
      color: appearance.gold,
      fontSize: 12,
      marginTop: 4,
    },

    divider: {
      height: 1,
      backgroundColor:
        appearance.border,
      marginVertical: 14,
    },

    row: {
      flexDirection: "row",
      justifyContent:
        "space-between",
    },

    label: {
      color: appearance.muted,
      fontSize: 12,
    },

    value: {
      color: "#DED4C5",
      fontSize: 12,
      fontWeight: "600",
    },
  });