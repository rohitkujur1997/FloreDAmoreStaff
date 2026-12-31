import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance, controls, layout, radius, space, fontSize } from '@/src/constants/appearance';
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
            tintColor={appearance.accent}
          />
        }
      >
        <WorkspaceHeader title="Redemption history" />

        {loading ? (
          <View
            style={
              styles.loading
            }
          >
            <ActivityIndicator
              size="large"
              color={appearance.accent}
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
      width: "100%", maxWidth: layout.page, alignSelf: "center",
      paddingHorizontal: space.gutter, paddingBottom: space.section,
    },

    loading: {
      paddingVertical: 60,
    },

    messageCard: { paddingVertical: space.xl, gap: space.xs },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.text,
      fontSize: fontSize.item,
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

    card: { ...controls.divider, paddingVertical: space.lg, gap: space.xs },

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
        appearance.surfaceRaised,

      alignItems:
        "center",

      justifyContent:
        "center",
    },

    checkText: {
      color: appearance.success,
      fontSize: fontSize.section,
      fontWeight: "800",
    },

    offer: {
      color: appearance.text,
      fontSize: fontSize.body,
      fontWeight: "700",
    },

    token: {
      color: appearance.accent,
      fontSize: fontSize.caption,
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
      fontSize: fontSize.caption,
    },

    value: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      fontWeight: "600",
    },
  });