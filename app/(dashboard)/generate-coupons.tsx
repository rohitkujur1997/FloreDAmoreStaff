import { appearance } from '@/src/constants/appearance';
import { getCouponRecipients, sendPersonalCoupons, type CouponRecipient } from "@/src/features/coupons/personal-coupon.service";
import {
  router,
} from "expo-router";

import {
  ActivityIndicator,
  Alert,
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
  useEffect,
  useMemo,
  useState,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  getCampaigns,
} from "@/src/features/campaigns/campaign.service";

import type {
  Campaign,
} from "@/src/features/campaigns/campaign.types";

import {
  generateCouponBatch,
} from "@/src/features/coupons/coupon-batch.service";

import {
  useRole,
} from "@/src/features/members/useRole";

const QUANTITY_OPTIONS = [
  50,
  100,
  250,
  500,
];

function GenerateCouponsContent() {
  const {
    member,
    businessId,
  } = useRole();

  const [delivery, setDelivery] = useState<"print" | "all" | "single">("print");
  const [customers, setCustomers] = useState<CouponRecipient[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<CouponRecipient | null>(null);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerError, setCustomerError] = useState<string | null>(null);
  async function loadCustomers() {
    setLoadingCustomers(true); setCustomerError(null);
    try { setCustomers(await getCouponRecipients()); }
    catch (error) { setCustomerError(error instanceof Error ? error.message : "Unable to load customers."); }
    finally { setLoadingCustomers(false); }
  }
  useEffect(() => { if (delivery !== "print") void loadCustomers(); }, [delivery]);

  const [
    campaigns,
    setCampaigns,
  ] = useState<Campaign[]>(
    []
  );

  const [
    selectedCampaignId,
    setSelectedCampaignId,
  ] = useState<
    string | null
  >(null);

  const [
    quantity,
    setQuantity,
  ] = useState(100);

  const [
    customQuantity,
    setCustomQuantity,
  ] = useState("");

  const [
    useCustomQuantity,
    setUseCustomQuantity,
  ] = useState(false);

  const [
    loadingCampaigns,
    setLoadingCampaigns,
  ] = useState(true);

  const [
    generating,
    setGenerating,
  ] = useState(false);

  const [
    generatedCount,
    setGeneratedCount,
  ] = useState(0);

  const [
    generatedTotal,
    setGeneratedTotal,
  ] = useState(0);

  useEffect(() => {
    async function load() {
      if (!businessId) {
        return;
      }

      try {
        setLoadingCampaigns(
          true
        );

        const result =
          await getCampaigns(
            businessId
          );

        const activeCampaigns =
          result.filter(
            (campaign) =>
              campaign.status === "active" && campaign.audience === "private" && campaign.validFrom.toMillis() <= Date.now() && campaign.validUntil.toMillis() > Date.now()
          );

        setCampaigns(
          activeCampaigns
        );

        if (
          activeCampaigns.length >
            0
        ) {
          setSelectedCampaignId(
            activeCampaigns[0].id
          );
        }
      } catch (error) {
        Alert.alert(
          "Unable to load campaigns",
          error instanceof Error
            ? error.message
            : "Please try again."
        );
      } finally {
        setLoadingCampaigns(
          false
        );
      }
    }

    void load();
  }, [businessId]);

  const selectedCampaign =
    useMemo(
      () =>
        campaigns.find(
          (campaign) =>
            campaign.id ===
            selectedCampaignId
        ) ?? null,
      [
        campaigns,
        selectedCampaignId,
      ]
    );

  const finalQuantity =
    useMemo(() => {
      if (delivery === "all") return customers.length;
      if (delivery === "single") return selectedCustomer ? 1 : 0;
      if (
        useCustomQuantity
      ) {
        return Number(
          customQuantity
        );
      }

      return quantity;
    }, [
      delivery, customers.length, selectedCustomer,
      customQuantity,
      quantity,
      useCustomQuantity,
    ]);

  async function handleGenerate() {
    if (
      !member ||
      !businessId
    ) {
      Alert.alert(
        "Profile unavailable",
        "Your staff profile is unavailable."
      );

      return;
    }

    if (
      !selectedCampaign
    ) {
      Alert.alert(
        "Coupon required",
        "Choose an active Coupon first."
      );

      return;
    }

    if (
      !Number.isInteger(
        finalQuantity
      ) ||
      finalQuantity <= 0
    ) {
      Alert.alert(
        "Invalid quantity",
        "Enter a valid coupon quantity."
      );

      return;
    }

    if (
      delivery === "print" && finalQuantity > 1000
    ) {
      Alert.alert(
        "Too many coupons",
        "Generate a maximum of 1000 coupons in one batch."
      );

      return;
    }

    Alert.alert(
      "Generate coupons?",
      delivery === "print" ? `Generate ${finalQuantity} printable coupons for "${selectedCampaign.name}"?` : `Send "${selectedCampaign.name}" to ${finalQuantity} customer account(s)? Each customer receives one private coupon in My Coupons. Already assigned customers are skipped.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Generate",
          onPress: () => {
            void startGeneration();
          },
        },
      ]
    );
  }

  async function startGeneration() {
    if (
      !member ||
      !businessId ||
      !selectedCampaign
    ) {
      return;
    }

    try {
      setGenerating(
        true
      );

      setGeneratedCount(
        0
      );

      setGeneratedTotal(
        finalQuantity
      );

      if (delivery !== "print") {
        const result = await sendPersonalCoupons({ campaignId: selectedCampaign.id, createdBy: member.uid, customerIds: delivery === "all" ? customers.map(customer => customer.id) : selectedCustomer ? [selectedCustomer.id] : [], onProgress: (done, total) => { setGeneratedCount(done); setGeneratedTotal(total); } });
        Alert.alert("Personal coupons ready", `${result.sent} sent to My Coupons. ${result.alreadyAssigned} already assigned and skipped.`);
        return;
      }

      const result =
        await generateCouponBatch(
          {
            businessId,

            campaignId:
              selectedCampaign.id,

            quantity:
              finalQuantity,

            createdBy:
              member.uid,
          },

          (
            generated,
            total
          ) => {
            setGeneratedCount(
              generated
            );

            setGeneratedTotal(
              total
            );
          }
        );

      setGeneratedCount(
        finalQuantity
      );

      Alert.alert(
        "Coupons generated",
        `${finalQuantity} unique coupons are ready.`,
        [
          {
            text:
              "Generate More",

            onPress: () => {
              setGeneratedCount(
                0
              );

              setGeneratedTotal(
                0
              );
            },
          },
          {
            text:
              "Done",

            onPress: () => {
              router.replace(
                "/dashboard"
              );
            },
          },
        ]
      );

      console.log(
        "Generated coupon batch:",
        result.batchId
      );
    } catch (error) {
      console.error(
        "Coupon generation failed:",
        error
      );

      Alert.alert(
        "Generation failed",
        error instanceof Error
          ? error.message
          : "Unable to generate coupons."
      );
    } finally {
      setGenerating(
        false
      );
    }
  }

  const progress =
    generatedTotal > 0
      ? generatedCount /
        generatedTotal
      : 0;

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
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          onPress={() =>
            router.back()
          }
          disabled={
            generating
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
          COUPONS
        </Text>

        <Text
          style={
            styles.title
          }
        >
          Generate Coupons
        </Text>

        <Text
          style={
            styles.subtitle
          }
        >
          Generate from an active Coupon, shared across all branches.
        </Text>

        <Text
          style={
            styles.sectionTitle
          }
        >
          Choose Coupon
        </Text>

        {loadingCampaigns ? (
          <View
            style={
              styles.loadingCampaigns
            }
          >
            <ActivityIndicator
              color={appearance.gold}
            />

            <Text
              style={
                styles.loadingText
              }
            >
              Loading Coupons...
            </Text>
          </View>
        ) : null}

        {!loadingCampaigns &&
        campaigns.length === 0 ? (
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
              No active Coupons
            </Text>

            <Text
              style={
                styles.emptyDescription
              }
            >
              Create or activate a private
              Coupon before
              generating coupons.
            </Text>

            <Pressable
              onPress={() =>
                router.push(
                  "/campaigns"
                )
              }
              style={
                styles.outlineButton
              }
            >
              <Text
                style={
                  styles.outlineButtonText
                }
              >
                Open Offers & Coupons
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View
          style={
            styles.campaignList
          }
        >
          {campaigns.map(
            (campaign) => {
              const selected =
                campaign.id ===
                selectedCampaignId;

              return (
                <Pressable
                  key={
                    campaign.id
                  }
                  disabled={
                    generating
                  }
                  onPress={() =>
                    setSelectedCampaignId(
                      campaign.id
                    )
                  }
                  style={[
                    styles.campaignCard,

                    selected &&
                      styles.campaignCardSelected,
                  ]}
                >
                  <View
                    style={
                      styles.radioOuter
                    }
                  >
                    {selected ? (
                      <View
                        style={
                          styles.radioInner
                        }
                      />
                    ) : null}
                  </View>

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
                      {
                        campaign.name
                      }
                    </Text>

                    <Text
                      style={
                        styles.offer
                      }
                    >
                      {
                        campaign.offerTitle
                      }
                    </Text>

                    <Text
                      style={
                        styles.offerDescription
                      }
                    >
                      {
                        campaign.offerDescription
                      }
                    </Text>
                  </View>
                </Pressable>
              );
            }
          )}
        </View>

        {selectedCampaign ? (
          <View
            style={
              styles.selectedSummary
            }
          >
            <Text
              style={
                styles.summaryLabel
              }
            >
              SELECTED COUPON
            </Text>

            <Text
              style={
                styles.summaryOffer
              }
            >
              {
                selectedCampaign.offerTitle
              }
            </Text>

            <Text
              style={
                styles.summaryDescription
              }
            >
              {
                selectedCampaign.offerDescription
              }
            </Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Delivery</Text>
        <View style={styles.quantityGrid}>{([['print', 'Printable coupons'], ['all', 'All customers — personal'], ['single', 'One customer — personal']] as const).map(([value, label]) => <Pressable key={value} disabled={generating} onPress={() => setDelivery(value)} style={[styles.quantityButton, delivery === value && styles.quantityButtonSelected]}><Text style={[styles.quantityText, delivery === value && styles.quantityTextSelected]}>{label}</Text></Pressable>)}</View>
        {delivery !== "print" && <View style={styles.customContainer}>
          <Text style={styles.summaryDescription}>One private coupon per customer for this Coupon campaign, available in the customer app. Valid at every branch.</Text>
          {loadingCustomers && <ActivityIndicator color={appearance.gold} />}
          {customerError && <Text style={styles.summaryDescription}>{customerError}</Text>}
          <Pressable disabled={generating || loadingCustomers} onPress={() => void loadCustomers()}><Text style={styles.back}>Refresh customers ({customers.length})</Text></Pressable>
          {delivery === "single" && <>
            <TextInput accessibilityLabel="Search customer" value={customerSearch} onChangeText={value => { setCustomerSearch(value); setSelectedCustomer(null); }} editable={!generating} placeholder="Type customer name or email" placeholderTextColor={appearance.muted} style={styles.input} />
            {!selectedCustomer && customerSearch.trim().length > 0 && customers.filter(customer => `${customer.firstName} ${customer.lastName} ${customer.email}`.toLowerCase().includes(customerSearch.trim().toLowerCase())).slice(0, 20).map(customer => <Pressable key={customer.id} disabled={generating} onPress={() => { setSelectedCustomer(customer); setCustomerSearch(`${customer.firstName} ${customer.lastName}`.trim()); }} style={styles.campaignCard}><Text style={styles.campaignName}>{customer.firstName} {customer.lastName}{"\n"}{customer.email}</Text></Pressable>)}
            {selectedCustomer && <Text style={styles.summaryDescription}>Selected: {selectedCustomer.firstName} {selectedCustomer.lastName} · {selectedCustomer.email}</Text>}
          </>}
        </View>}
        {delivery === "print" && <>
        <Text
          style={
            styles.sectionTitle
          }
        >
          Number of coupons
        </Text>

        <View
          style={
            styles.quantityGrid
          }
        >
          {QUANTITY_OPTIONS.map(
            (option) => (
              <Pressable
                key={
                  option
                }
                disabled={
                  generating
                }
                onPress={() => {
                  setUseCustomQuantity(
                    false
                  );

                  setQuantity(
                    option
                  );
                }}
                style={[
                  styles.quantityButton,

                  !useCustomQuantity &&
                    quantity ===
                      option &&
                    styles.quantityButtonSelected,
                ]}
              >
                <Text
                  style={[
                    styles.quantityText,

                    !useCustomQuantity &&
                      quantity ===
                        option &&
                      styles.quantityTextSelected,
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            )
          )}

          <Pressable
            disabled={
              generating
            }
            onPress={() =>
              setUseCustomQuantity(
                true
              )
            }
            style={[
              styles.quantityButton,

              useCustomQuantity &&
                styles.quantityButtonSelected,
            ]}
          >
            <Text
              style={[
                styles.quantityText,

                useCustomQuantity &&
                  styles.quantityTextSelected,
              ]}
            >
              Custom
            </Text>
          </Pressable>
        </View>

        {useCustomQuantity ? (
          <View
            style={
              styles.customContainer
            }
          >
            <Text
              style={
                styles.inputLabel
              }
            >
              Custom quantity
            </Text>

            <TextInput
              value={
                customQuantity
              }
              editable={
                !generating
              }
              onChangeText={
                setCustomQuantity
              }
              keyboardType="number-pad"
              placeholder="Enter 1 - 1000"
              placeholderTextColor="#66756B"
              style={
                styles.input
              }
            />
          </View>
        ) : null}

        </>}

        <View
          style={
            styles.generationSummary
          }
        >
          <View
            style={
              styles.summaryRow
            }
          >
            <Text
              style={
                styles.rowLabel
              }
            >
              Coupon
            </Text>

            <Text
              style={
                styles.rowValue
              }
              numberOfLines={
                1
              }
            >
              {selectedCampaign
                ?.name ??
                "Not selected"}
            </Text>
          </View>

          <View
            style={
              styles.summaryRow
            }
          >
            <Text
              style={
                styles.rowLabel
              }
            >
              Coupons
            </Text>

            <Text
              style={
                styles.rowValue
              }
            >
              {Number.isFinite(
                finalQuantity
              )
                ? finalQuantity
                : 0}
            </Text>
          </View>

          <View
            style={
              styles.summaryRow
            }
          >
            <Text
              style={
                styles.rowLabel
              }
            >
              Unique QR
            </Text>

            <Text
              style={
                styles.rowValue
              }
            >
              One per coupon
            </Text>
          </View>
        </View>

        {generating ? (
          <View
            style={
              styles.progressCard
            }
          >
            <Text
              style={
                styles.progressTitle
              }
            >
              Generating coupons...
            </Text>

            <Text
              style={
                styles.progressCount
              }
            >
              {generatedCount} /{" "}
              {generatedTotal}
            </Text>

            <View
              style={
                styles.progressTrack
              }
            >
              <View
                style={[
                  styles.progressFill,

                  {
                    width:
                      `${Math.min(
                        progress *
                          100,
                        100
                      )}%`,
                  },
                ]}
              />
            </View>

            <Text
              style={
                styles.progressHint
              }
            >
              Keep this screen open
              until generation is
              complete.
            </Text>
          </View>
        ) : null}

        <Pressable
          disabled={
            generating ||
            !selectedCampaign || loadingCustomers || (delivery !== "print" && (!!customerError || finalQuantity === 0))
          }
          onPress={
            handleGenerate
          }
          style={[
            styles.generateButton,

            (
              generating ||
              !selectedCampaign
            ) &&
              styles.disabledButton,
          ]}
        >
          {generating ? (
            <ActivityIndicator
              color={appearance.background}
            />
          ) : (
            <Text
              style={
                styles.generateButtonText
              }
            >
              {delivery === "print" ? "Generate" : "Send"}{" "}
              {Number.isFinite(
                finalQuantity
              )
                ? finalQuantity
                : 0}{" "}
              Coupons
            </Text>
          )}
        </Pressable>

        <Text
          style={
            styles.footer
          }
        >
          Personal coupons appear only in the recipient’s account. Retries skip customers who already received this Coupon.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function GenerateCouponsScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.GENERATE_COUPONS
      }
    >
      <GenerateCouponsContent />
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
      paddingBottom: 50,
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

    sectionTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 19,
      fontWeight: '400',
      marginTop: 30,
      marginBottom: 14,
    },

    loadingCampaigns: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 20,
    },

    loadingText: {
      color: appearance.muted,
      fontSize: 14,
      marginLeft: 10,
    },

    campaignList: {
      gap: 11,
    },

    campaignCard: {
      flexDirection: "row",
      alignItems: "center",

      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 17,
      padding: 16,
    },

    campaignCardSelected: {
      borderColor:
        appearance.gold,

      backgroundColor:
        appearance.surfaceRaised,
    },

    radioOuter: {
      width: 22,
      height: 22,
      borderRadius: 11,

      borderWidth: 2,
      borderColor:
        appearance.gold,

      alignItems:
        "center",

      justifyContent:
        "center",

      marginRight: 13,
    },

    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor:
        appearance.gold,
    },

    campaignName: {
      color: appearance.cream,
      fontSize: 15,
      fontWeight: "700",
    },

    offer: {
      color: appearance.gold,
      fontSize: 13,
      fontWeight: "700",
      marginTop: 5,
    },

    offerDescription: {
      color: appearance.muted,
      fontSize: 12,
      marginTop: 3,
    },

    selectedSummary: {
      backgroundColor:
        appearance.surface,

      borderRadius: 17,
      padding: 17,
      marginTop: 16,
    },

    summaryLabel: {
      color: appearance.muted,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1.4,
    },

    summaryOffer: {
      color: appearance.cream,
      fontSize: 21,
      fontWeight: "800",
      marginTop: 8,
    },

    summaryDescription: {
      color: "#BBAF9E",
      fontSize: 13,
      marginTop: 5,
    },

    quantityGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },

    quantityButton: {
      minWidth: 75,
      alignItems: "center",

      borderWidth: 1,
      borderColor:
        appearance.border,

      backgroundColor:
        appearance.surface,

      borderRadius: 13,
      paddingHorizontal: 16,
      paddingVertical: 13,
    },

    quantityButtonSelected: {
      backgroundColor:
        appearance.gold,

      borderColor:
        appearance.gold,
    },

    quantityText: {
      color: "#B9C1BB",
      fontSize: 14,
      fontWeight: "700",
    },

    quantityTextSelected: {
      color: appearance.background,
    },

    customContainer: {
      marginTop: 17,
    },

    inputLabel: {
      color: "#D7CCBB",
      fontSize: 13,
      fontWeight: "600",
      marginBottom: 8,
    },

    input: {
      height: 54,

      backgroundColor:
        appearance.background,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 14,

      color: "#FFFFFF",
      fontSize: 16,
      paddingHorizontal: 15,
    },

    generationSummary: {
      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.border,

      borderRadius: 18,
      padding: 17,
      marginTop: 28,
    },

    summaryRow: {
      flexDirection: "row",
      justifyContent:
        "space-between",
      alignItems: "center",
      marginVertical: 6,
    },

    rowLabel: {
      color: appearance.muted,
      fontSize: 13,
    },

    rowValue: {
      flex: 1,
      color: appearance.cream,
      fontSize: 13,
      fontWeight: "700",
      textAlign: "right",
      marginLeft: 20,
    },

    progressCard: {
      backgroundColor:
        appearance.surface,

      borderWidth: 1,
      borderColor:
        appearance.gold,

      borderRadius: 18,
      padding: 18,
      marginTop: 22,
    },

    progressTitle: {
      color: appearance.cream,
      fontSize: 16,
      fontWeight: "700",
    },

    progressCount: {
      color: appearance.gold,
      fontSize: 13,
      fontWeight: "700",
      marginTop: 6,
    },

    progressTrack: {
      height: 9,

      backgroundColor:
        appearance.border,

      borderRadius: 5,
      overflow: "hidden",
      marginTop: 14,
    },

    progressFill: {
      height: "100%",
      backgroundColor:
        appearance.gold,
    },

    progressHint: {
      color: appearance.muted,
      fontSize: 11,
      marginTop: 11,
    },

    generateButton: {
      height: 56,

      alignItems:
        "center",

      justifyContent:
        "center",

      backgroundColor:
        appearance.gold,

      borderRadius: 14,
      marginTop: 24,
    },

    generateButtonText: {
      color: appearance.background,
      fontSize: 15,
      fontWeight: "800",
    },

    disabledButton: {
      opacity: 0.45,
    },

    footer: {
      color: "#7E8D83",
      fontSize: 12,
      lineHeight: 18,
      textAlign: "center",
      marginTop: 13,
    },

    emptyCard: {
      alignItems: "center",

      backgroundColor:
        appearance.surface,

      borderRadius: 18,
      padding: 24,
    },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 18,
      fontWeight: '400',
    },

    emptyDescription: {
      color: appearance.muted,
      fontSize: 13,
      lineHeight: 20,
      textAlign: "center",
      marginTop: 7,
    },

    outlineButton: {
      borderWidth: 1,
      borderColor:
        appearance.gold,

      borderRadius: 13,
      paddingHorizontal: 18,
      paddingVertical: 12,
      marginTop: 18,
    },

    outlineButtonText: {
      color: appearance.gold,
      fontWeight: "700",
    },
  });