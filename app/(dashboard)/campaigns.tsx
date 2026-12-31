import { StaffIcon } from "@/src/components/navigation/StaffNavigation";
import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance, controls, layout, radius, space, textStyles, fontSize } from '@/src/constants/appearance';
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
            tintColor={appearance.accent}
          />
        }
      >
        <WorkspaceHeader title="Offers & coupons" action={canCreateCampaign && campaigns.length > 0 &&
          <Pressable accessibilityRole="button" accessibilityLabel="Create offer or coupon"
            onPress={() => router.push("/create-campaign")} style={styles.addButton}>
            <StaffIcon name="add" color={appearance.onAccent} size={22} />
          </Pressable>
        } />
        <Text style={textStyles.detail}>Offers are public. Coupons are issued privately. Both apply across branches.</Text>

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
              No offers or coupons yet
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
                  Create offer or coupon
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
      width: "100%", maxWidth: layout.page, alignSelf: "center",
      paddingHorizontal: space.gutter, paddingBottom: space.section,
    },

    addButton: {
      width: 46,
      height: 46,
      borderRadius: 23,

      backgroundColor:
        appearance.accent,

      justifyContent:
        "center",

      alignItems:
        "center",
    },


    loading: {
      paddingVertical: 65,
    },

    messageCard: {
      backgroundColor:
        appearance.surface,

      borderRadius: radius.panel,
      padding: 24,
      marginTop: 28,
    },

    messageText: {
      color: appearance.muted,
      textAlign: "center",
    },

    emptyCard: { paddingVertical: space.xl, alignItems: "flex-start" },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.text,
      fontSize: fontSize.item,
      fontWeight: '400',
    },


    emptyButton: {
      backgroundColor:
        appearance.accent,

      borderRadius: radius.control,

      paddingHorizontal: 20,
      paddingVertical: 13,
      marginTop: 20,
    },

    emptyButtonText: {
      color: appearance.onAccent,
      fontWeight: "800",
    },

    list: {
      gap: 14,
      marginTop: 28,
    },

    card: { ...controls.divider, paddingVertical: space.lg, gap: space.xs },

    cardHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    campaignName: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      fontWeight: "700",
      letterSpacing: 1,
    },

    offerTitle: {
      color: appearance.text,
      fontSize: fontSize.item,
      fontWeight: "800",
      marginTop: 5,
    },

    offerDescription: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      marginTop: 8,
    },

    statusBadge: {
      borderRadius: radius.panel,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },

    activeBadge: {
      backgroundColor:
        appearance.surfaceRaised,
    },

    pausedBadge: {
      backgroundColor:
        appearance.warningSurface,
    },

    statusText: {
      color: appearance.text,
      fontSize: fontSize.caption,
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
      fontSize: fontSize.caption,
    },

    rowValue: {
      color: appearance.text,
      fontSize: fontSize.caption,
      fontWeight: "700",
    },

    statusButton: {
      alignItems:
        "center",

      justifyContent:
        "center",

      borderWidth: 1,
      borderColor:
        appearance.accent,

      borderRadius: radius.control,
      paddingVertical: 12,
      marginTop: 18,
    },

    statusButtonText: {
      color: appearance.accent,
      fontSize: fontSize.caption,
      fontWeight: "700",
    },

    deleteButton: {
      alignItems:
        "center",

      justifyContent:
        "center",

      borderWidth: 1,

      borderColor:
        appearance.error,

      backgroundColor:
        appearance.errorSurface,

      borderRadius: radius.control,

      paddingVertical: 12,

      marginTop: 10,
    },


    deleteButtonText: {
      color:
        appearance.error,

      fontSize: fontSize.caption,

      fontWeight: "700",
    },
  });