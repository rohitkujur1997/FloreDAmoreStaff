import { appearance } from '@/src/constants/appearance';
import {
  router,
  useFocusEffect,
} from "expo-router";

import {
  ActivityIndicator,
  Alert,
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
  useState,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  deleteCampaign,
  getCampaigns,
  updateCampaignStatus,
} from "@/src/features/campaigns/campaign.service";

import type {
  Campaign,
} from "@/src/features/campaigns/campaign.types";

import {
  useRole,
} from "@/src/features/members/useRole";

function formatCampaignDate(
  campaign: Campaign
): string {
  return campaign.validUntil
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

function CampaignsContent() {
  const {
    businessId,
    hasPermission,
  } = useRole();

  const [
    campaigns,
    setCampaigns,
  ] = useState<Campaign[]>(
    []
  );

  const [
    loading,
    setLoading,
  ] = useState(
    true
  );

  const [
    refreshing,
    setRefreshing,
  ] = useState(
    false
  );

  const [
    error,
    setError,
  ] = useState<string | null>(
    null
  );

  const loadCampaigns =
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
          const result =
            await getCampaigns(
              businessId
            );

          setCampaigns(
            result
          );
        } catch (loadError) {
          console.error(
            loadError
          );

          setError(
            "Unable to load campaigns."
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

  useFocusEffect(
    useCallback(() => {
      void loadCampaigns();
    }, [
      loadCampaigns,
    ])
  );

  async function toggleCampaign(
    campaign: Campaign
  ) {
    if (!businessId) {
      return;
    }

    const nextStatus =
      campaign.status ===
      "active"
        ? "paused"
        : "active";

    try {
      await updateCampaignStatus(
        businessId,
        campaign.id,
        nextStatus
      );

      setCampaigns(
        (current) =>
          current.map(
            (item) =>
              item.id ===
              campaign.id
                ? {
                    ...item,
                    status:
                      nextStatus,
                  }
                : item
          )
      );
    } catch (statusError) {
      Alert.alert(
        "Unable to update campaign",

        statusError instanceof
        Error
          ? statusError.message
          : "Please try again."
      );
    }
  }

  /*
  * Delete
  */

  function confirmDeleteCampaign(
    campaign: Campaign
  ) {
    Alert.alert(
      "Delete campaign?",
      `"${campaign.name}" will be permanently deleted.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: () => {
            void handleDeleteCampaign(
              campaign
            );
          },
        },
      ]
    );
  }


  async function handleDeleteCampaign(
    campaign: Campaign
  ) {
    if (!businessId) {
      return;
    }

    try {
      await deleteCampaign(
        businessId,
        campaign.id
      );

      setCampaigns(
        (current) =>
          current.filter(
            (item) =>
              item.id !==
              campaign.id
          )
      );

      Alert.alert(
        "Campaign deleted",
        `"${campaign.name}" has been deleted.`
      );
    } catch (error) {
      console.error(
        "Delete campaign failed:",
        error
      );

      Alert.alert(
        "Unable to delete campaign",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    }
  }

  const canCreateCampaign =
    hasPermission(
      PERMISSIONS.CREATE_CAMPAIGN
    );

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
              void loadCampaigns(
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

        <View
          style={
            styles.header
          }
        >
          <View
            style={
              styles.headerText
            }
          >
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
              Offers & Coupons
            </Text>

            <Text
              style={
                styles.subtitle
              }
            >
              Shared across all branches. Offers are public; Coupons are issued privately.
            </Text>
          </View>

          {canCreateCampaign ? (
            <Pressable
              onPress={() =>
                router.push(
                  "/create-campaign"
                )
              }
              style={
                styles.addButton
              }
            >
              <Text
                style={
                  styles.addButtonText
                }
              >
                +
              </Text>
            </Pressable>
          ) : null}
        </View>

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
                styles.messageText
              }
            >
              {error}
            </Text>
          </View>
        ) : null}

        {!loading &&
        !error &&
        campaigns.length ===
          0 ? (
          <View
            style={
              styles.emptyCard
            }
          >
            <Text
              style={
                styles.emptyTitle
              }
            >
              No Offers or Coupons yet
            </Text>

            <Text
              style={
                styles.emptyDescription
              }
            >
              Create an Offer for everyone or a Coupon to issue privately.
            </Text>

            {canCreateCampaign ? (
              <Pressable
                onPress={() =>
                  router.push(
                    "/create-campaign"
                  )
                }
                style={
                  styles.emptyButton
                }
              >
                <Text
                  style={
                    styles.emptyButtonText
                  }
                >
                  Create Offer / Coupon
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View
          style={
            styles.list
          }
        >
          {campaigns.map(
            (campaign) => (
              <View
                key={
                  campaign.id
                }
                style={
                  styles.card
                }
              >
                <View
                  style={
                    styles.cardHeader
                  }
                >
                  <View
                    style={{
                      flex: 1,
                    }}
                  >
                    <Text
                      style={
                        styles.campaignName
                      }
                    >
                      {campaign.audience === "public" ? "Offer" : "Coupon"}: {campaign.name}
                    </Text>

                    <Text
                      style={
                        styles.offerTitle
                      }
                    >
                      {
                        campaign.offerTitle
                      }
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,

                      campaign.status ===
                        "active"
                        ? styles.activeBadge
                        : styles.pausedBadge,
                    ]}
                  >
                    <Text
                      style={
                        styles.statusText
                      }
                    >
                      {
                        campaign.status
                      }
                    </Text>
                  </View>
                </View>

                <Text
                  style={
                    styles.offerDescription
                  }
                >
                  {
                    campaign.offerDescription
                  }
                </Text>

                <View
                  style={
                    styles.divider
                  }
                />

                <View
                  style={
                    styles.row
                  }
                >
                  <Text
                    style={
                      styles.rowLabel
                    }
                  >
                    Discount
                  </Text>

                  <Text
                    style={
                      styles.rowValue
                    }
                  >
                    {campaign.discountType ===
                    "percentage"
                      ? `${campaign.discountValue}%`
                      : `₹${campaign.discountValue}`}
                  </Text>
                </View>

                <View
                  style={
                    styles.row
                  }
                >
                  <Text
                    style={
                      styles.rowLabel
                    }
                  >
                    Minimum order
                  </Text>

                  <Text
                    style={
                      styles.rowValue
                    }
                  >
                    ₹
                    {
                      campaign.minimumOrder
                    }
                  </Text>
                </View>

                <View
                  style={
                    styles.row
                  }
                >
                  <Text
                    style={
                      styles.rowLabel
                    }
                  >
                    Valid until
                  </Text>

                  <Text
                    style={
                      styles.rowValue
                    }
                  >
                    {
                      `${campaign.audience === "public" ? "Offer" : "Coupon"} · ${formatCampaignDate(campaign)}`
                    }
                  </Text>
                </View>

                {canCreateCampaign ? (
                  <>
                    <Pressable
                      onPress={() =>
                        void toggleCampaign(
                          campaign
                        )
                      }
                      style={
                        styles.statusButton
                      }
                    >
                      <Text
                        style={
                          styles.statusButtonText
                        }
                      >
                        {campaign.status ===
                        "active"
                          ? "Pause"
                          : "Activate"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        confirmDeleteCampaign(
                          campaign
                        )
                      }
                      style={
                        styles.deleteButton
                      }
                    >
                      <Text
                        style={
                          styles.deleteButtonText
                        }
                      >
                        Delete
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            )
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function CampaignsScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_CAMPAIGNS
      }
    >
      <CampaignsContent />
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
      paddingBottom: 45,
    },

    back: {
      color: appearance.gold,
      fontSize: 16,
      fontWeight: "700",
      paddingVertical: 10,
    },

    header: {
      flexDirection: "row",
      alignItems:
        "flex-start",
      justifyContent:
        "space-between",
      marginTop: 15,
    },

    headerText: {
      flex: 1,
      paddingRight: 16,
    },

    eyebrow: {
      color: appearance.gold,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 2,
    },

    title: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 30,
      fontWeight: '400',
      marginTop: 8,
    },

    subtitle: {
      color: appearance.muted,
      fontSize: 14,
      lineHeight: 21,
      marginTop: 7,
    },

    addButton: {
      width: 46,
      height: 46,
      borderRadius: 23,

      backgroundColor:
        appearance.gold,

      justifyContent:
        "center",

      alignItems:
        "center",
    },

    addButtonText: {
      color: appearance.background,
      fontSize: 28,
      lineHeight: 30,
      fontWeight: "600",
    },

    loading: {
      paddingVertical: 65,
    },

    messageCard: {
      backgroundColor:
        appearance.surface,

      borderRadius: 18,
      padding: 24,
      marginTop: 28,
    },

    messageText: {
      color: appearance.muted,
      textAlign: "center",
    },

    emptyCard: {
      alignItems:
        "center",

      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 22,
      padding: 28,
      marginTop: 30,
    },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 20,
      fontWeight: '400',
    },

    emptyDescription: {
      color: appearance.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: "center",
      marginTop: 8,
    },

    emptyButton: {
      backgroundColor:
        appearance.gold,

      borderRadius: 13,

      paddingHorizontal: 20,
      paddingVertical: 13,
      marginTop: 20,
    },

    emptyButtonText: {
      color: appearance.background,
      fontWeight: "800",
    },

    list: {
      gap: 14,
      marginTop: 28,
    },

    card: {
      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 20,
      padding: 18,
    },

    cardHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    campaignName: {
      color: appearance.muted,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1,
    },

    offerTitle: {
      color: appearance.cream,
      fontSize: 20,
      fontWeight: "800",
      marginTop: 5,
    },

    offerDescription: {
      color: "#C1B7A7",
      fontSize: 13,
      marginTop: 8,
    },

    statusBadge: {
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },

    activeBadge: {
      backgroundColor:
        "#173D2A",
    },

    pausedBadge: {
      backgroundColor:
        "#493B20",
    },

    statusText: {
      color: appearance.cream,
      fontSize: 10,
      fontWeight: "800",
      textTransform:
        "uppercase",
    },

    divider: {
      height: 1,
      backgroundColor:
        appearance.border,
      marginVertical: 16,
    },

    row: {
      flexDirection: "row",
      justifyContent:
        "space-between",
      marginTop: 7,
    },

    rowLabel: {
      color: appearance.muted,
      fontSize: 12,
    },

    rowValue: {
      color: appearance.cream,
      fontSize: 12,
      fontWeight: "700",
    },

    statusButton: {
      alignItems:
        "center",

      justifyContent:
        "center",

      borderWidth: 1,
      borderColor:
        appearance.gold,

      borderRadius: 13,
      paddingVertical: 12,
      marginTop: 18,
    },

    statusButtonText: {
      color: appearance.gold,
      fontSize: 13,
      fontWeight: "700",
    },

    deleteButton: {
      alignItems:
        "center",

      justifyContent:
        "center",

      borderWidth: 1,

      borderColor:
        "#8F4C46",

      backgroundColor:
        "#2D1C19",

      borderRadius: 13,

      paddingVertical: 12,

      marginTop: 10,
    },


    deleteButtonText: {
      color:
        "#E38B80",

      fontSize: 13,

      fontWeight: "700",
    },
  });