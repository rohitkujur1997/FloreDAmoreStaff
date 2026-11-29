import { appearance } from '@/src/constants/appearance';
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
  useMemo,
  useState,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  createCampaign,
} from "@/src/features/campaigns/campaign.service";

import type {
  CampaignAudience,
  DiscountType,
} from "@/src/features/campaigns/campaign.types";

import {
  addDays,
} from "@/src/features/campaigns/campaign-date.utils";

import {
  useRole,
} from "@/src/features/members/useRole";


const validityOptions = [
  7,
  15,
  30,
  60,
  90,
];


function CreateCampaignContent() {

  const {
    member,
    businessId,
  } = useRole();


  const [
    name,
    setName,
  ] = useState(
    "Flyer Offer"
  );


  const [
    offerTitle,
    setOfferTitle,
  ] = useState(
    "Flat 25% Off"
  );


  const [
    offerDescription,
    setOfferDescription,
  ] = useState(
    "On orders above ₹399"
  );


  const [
    audience,
    setAudience,
  ] =
    useState<CampaignAudience>(
      "public"
    );


  const [
    discountType,
    setDiscountType,
  ] =
    useState<DiscountType>(
      "percentage"
    );


  const [
    discountValue,
    setDiscountValue,
  ] = useState(
    "25"
  );


  const [
    minimumOrder,
    setMinimumOrder,
  ] = useState(
    "399"
  );


  const [
    validityDays,
    setValidityDays,
  ] = useState(
    30
  );


  const [customValidity, setCustomValidity] = useState(false);
  const [customDays, setCustomDays] = useState("");
  const finalValidityDays = customValidity ? Number(customDays) : validityDays;

  const [
    isSaving,
    setIsSaving,
  ] = useState(
    false
  );


  const previewText =
    useMemo(() => {

      if (
        discountType ===
        "percentage"
      ) {

        return `FLAT ${discountValue || "0"}% OFF`;
      }


      return `₹${discountValue || "0"} OFF`;

    }, [
      discountType,
      discountValue,
    ]);


  async function handleCreate() {

    if (
      !member ||
      !businessId
    ) {

      Alert.alert(
        "Unable to create campaign",
        "Your business profile is unavailable."
      );

      return;
    }


    const parsedDiscount =
      Number(
        discountValue
      );


    const parsedMinimum =
      Number(
        minimumOrder
      );


    if (!Number.isInteger(finalValidityDays) || finalValidityDays < 1 || finalValidityDays > 3650) {
      Alert.alert("Invalid validity", "Enter a whole number of days from 1 to 3650."); return;
    }

    const startDate =
      new Date();


    const endDate =
      addDays(
        startDate,
        finalValidityDays
      );


    try {

      setIsSaving(
        true
      );


      await createCampaign({

        businessId,

        name,

        offerTitle,

        offerDescription,

        audience,

        discountType,

        discountValue:
          parsedDiscount,

        minimumOrder:
          parsedMinimum,

        validFrom:
          startDate,

        validUntil:
          endDate,

        createdBy:
          member.uid,
      });


      Alert.alert(
        audience === "public" ? "Offer created" : "Coupon created",
        "Ready to use across all branches.",
        [
          {
            text:
              "OK",

            onPress: () => {

              router.replace(
                "/campaigns"
              );
            },
          },
        ]
      );

    } catch (error) {

      Alert.alert(
        "Unable to create campaign",

        error instanceof Error
          ? error.message
          : "Please try again."
      );

    } finally {

      setIsSaving(
        false
      );
    }
  }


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
          CAMPAIGNS
        </Text>


        <Text
          style={
            styles.title
          }
        >
          Create Offer / Coupon
        </Text>


        <Text
          style={
            styles.subtitle
          }
        >
          Define the offer before generating unique coupons.
        </Text>


        <View
          style={
            styles.previewCard
          }
        >

          <Text
            style={
              styles.previewLabel
            }
          >
            OFFER PREVIEW
          </Text>


          <Text
            style={
              styles.previewOffer
            }
          >
            {previewText}
          </Text>


          <Text
            style={
              styles.previewDescription
            }
          >
            {
              offerDescription ||
              "Offer description"
            }
          </Text>

        </View>


        <Text
          style={
            styles.sectionTitle
          }
        >
          Offer / Coupon details
        </Text>


        <Text
          style={
            styles.label
          }
        >
          Name
        </Text>


        <TextInput
          value={
            name
          }
          onChangeText={
            setName
          }
          placeholder="August Flyer Offer"
          placeholderTextColor="#68756D"
          style={
            styles.input
          }
        />


        <Text
          style={
            styles.label
          }
        >
          Offer title
        </Text>


        <TextInput
          value={
            offerTitle
          }
          onChangeText={
            setOfferTitle
          }
          placeholder="Flat 25% Off"
          placeholderTextColor="#68756D"
          style={
            styles.input
          }
        />


        <Text
          style={
            styles.label
          }
        >
          Offer description
        </Text>


        <TextInput
          value={
            offerDescription
          }
          onChangeText={
            setOfferDescription
          }
          placeholder="On orders above ₹399"
          placeholderTextColor="#68756D"
          multiline
          style={[
            styles.input,
            styles.descriptionInput,
          ]}
        />


        <Text
          style={
            styles.sectionTitle
          }
        >
          Visibility
        </Text>


        <Text
          style={
            styles.helperText
          }
        >
          Offers are public in the customer app. Coupons are issued as printable or personal coupons. Both are shared across all branches.
        </Text>


        <View
          style={
            styles.segmentedControl
          }
        >

          <Pressable
            onPress={() =>
              setAudience(
                "public"
              )
            }
            style={[
              styles.segment,

              audience ===
                "public"
              &&
              styles.segmentActive,
            ]}
          >

            <Text
              style={[
                styles.segmentText,

                audience ===
                  "public"
                &&
                styles.segmentTextActive,
              ]}
            >
              Offer
            </Text>

          </Pressable>


          <Pressable
            onPress={() =>
              setAudience(
                "private"
              )
            }
            style={[
              styles.segment,

              audience ===
                "private"
              &&
              styles.segmentActive,
            ]}
          >

            <Text
              style={[
                styles.segmentText,

                audience ===
                  "private"
                &&
                styles.segmentTextActive,
              ]}
            >
              Coupon
            </Text>

          </Pressable>

        </View>


        <Text
          style={
            styles.sectionTitle
          }
        >
          Discount
        </Text>


        <View
          style={
            styles.segmentedControl
          }
        >

          <Pressable
            onPress={() =>
              setDiscountType(
                "percentage"
              )
            }
            style={[
              styles.segment,

              discountType ===
                "percentage"
              &&
              styles.segmentActive,
            ]}
          >

            <Text
              style={[
                styles.segmentText,

                discountType ===
                  "percentage"
                &&
                styles.segmentTextActive,
              ]}
            >
              Percentage
            </Text>

          </Pressable>


          <Pressable
            onPress={() =>
              setDiscountType(
                "flat"
              )
            }
            style={[
              styles.segment,

              discountType ===
                "flat"
              &&
              styles.segmentActive,
            ]}
          >

            <Text
              style={[
                styles.segmentText,

                discountType ===
                  "flat"
                &&
                styles.segmentTextActive,
              ]}
            >
              Flat amount
            </Text>

          </Pressable>

        </View>


        <Text
          style={
            styles.label
          }
        >
          {
            discountType ===
            "percentage"
              ? "Discount percentage"
              : "Discount amount"
          }
        </Text>


        <View
          style={
            styles.moneyInput
          }
        >

          <Text
            style={
              styles.inputPrefix
            }
          >
            {
              discountType ===
              "percentage"
                ? "%"
                : "₹"
            }
          </Text>


          <TextInput
            value={
              discountValue
            }
            onChangeText={
              setDiscountValue
            }
            keyboardType="numeric"
            placeholder="25"
            placeholderTextColor="#68756D"
            style={
              styles.numericInput
            }
          />

        </View>


        <Text
          style={
            styles.label
          }
        >
          Minimum order value
        </Text>


        <View
          style={
            styles.moneyInput
          }
        >

          <Text
            style={
              styles.inputPrefix
            }
          >
            ₹
          </Text>


          <TextInput
            value={
              minimumOrder
            }
            onChangeText={
              setMinimumOrder
            }
            keyboardType="numeric"
            placeholder="399"
            placeholderTextColor="#68756D"
            style={
              styles.numericInput
            }
          />

        </View>


        <Text
          style={
            styles.sectionTitle
          }
        >
          Validity
        </Text>


        <Text
          style={
            styles.helperText
          }
        >
          Starts immediately and is valid across all branches.
        </Text>


        <View
          style={
            styles.validityGrid
          }
        >

          {
            validityOptions.map(
              (
                days
              ) => (

                <Pressable
                  key={
                    days
                  }
                  onPress={() => { setCustomValidity(false); setValidityDays(days); }}
                  style={[
                    styles.validityButton,

                    !customValidity && validityDays ===
                      days
                    &&
                    styles.validityButtonActive,
                  ]}
                >

                  <Text
                    style={[
                      styles.validityText,

                      !customValidity && validityDays ===
                        days
                      &&
                      styles.validityTextActive,
                    ]}
                  >
                    {days} Days
                  </Text>

                </Pressable>
              )
            )
          }

        </View>


        <Pressable onPress={() => setCustomValidity(true)} style={[styles.validityButton, customValidity && styles.validityButtonActive]}><Text style={[styles.validityText, customValidity && styles.validityTextActive]}>Custom validity</Text></Pressable>
        {customValidity && <TextInput accessibilityLabel="Custom validity in days" value={customDays} onChangeText={setCustomDays} keyboardType="number-pad" placeholder="Number of days (1–3650)" placeholderTextColor={appearance.muted} style={styles.input} />}

        <View
          style={
            styles.summaryCard
          }
        >

          <Text
            style={
              styles.summaryTitle
            }
          >
            Summary
          </Text>


          <View
            style={
              styles.summaryRow
            }
          >

            <Text
              style={
                styles.summaryLabel
              }
            >
              Offer
            </Text>

            <Text
              style={
                styles.summaryValue
              }
            >
              {previewText}
            </Text>

          </View>


          <View
            style={
              styles.summaryRow
            }
          >

            <Text
              style={
                styles.summaryLabel
              }
            >
              Visibility
            </Text>

            <Text
              style={
                styles.summaryValue
              }
            >
              {
                audience ===
                "public"
                  ? "Offer"
                  : "Coupon"
              }
            </Text>

          </View>


          <View
            style={
              styles.summaryRow
            }
          >

            <Text
              style={
                styles.summaryLabel
              }
            >
              Minimum order
            </Text>

            <Text
              style={
                styles.summaryValue
              }
            >
              ₹
              {
                minimumOrder ||
                "0"
              }
            </Text>

          </View>


          <View
            style={
              styles.summaryRow
            }
          >

            <Text
              style={
                styles.summaryLabel
              }
            >
              Validity
            </Text>

            <Text
              style={
                styles.summaryValue
              }
            >
              {finalValidityDays || 0} days
            </Text>

          </View>

        </View>


        <Pressable
          onPress={
            handleCreate
          }
          disabled={
            isSaving
          }
          style={[
            styles.createButton,

            isSaving
            &&
            styles.disabledButton,
          ]}
        >

          {
            isSaving
              ? (
                  <ActivityIndicator
                    color={appearance.background}
                  />
                )
              : (
                  <Text
                    style={
                      styles.createButtonText
                    }
                  >
                    Create Offer / Coupon
                  </Text>
                )
          }

        </Pressable>


        <Text
          style={
            styles.footerNote
          }
        >
          Coupons are not generated yet. Generate them after creating the campaign.
        </Text>

      </ScrollView>

    </SafeAreaView>
  );
}


export default function CreateCampaignScreen() {

  return (
    <PermissionGuard
      permission={
        PERMISSIONS.CREATE_CAMPAIGN
      }
    >
      <CreateCampaignContent />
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
      marginTop: 16,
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
      marginTop: 8,
    },

    previewCard: {
      backgroundColor:
        appearance.surface,
      borderWidth: 1,
      borderColor:
        appearance.gold,
      borderRadius: 22,
      padding: 22,
      marginTop: 26,
    },

    previewLabel: {
      color: appearance.gold,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 1.8,
    },

    previewOffer: {
      color: appearance.cream,
      fontSize: 31,
      fontWeight: "800",
      marginTop: 13,
    },

    previewDescription: {
      color: "#C5BAAA",
      fontSize: 14,
      marginTop: 7,
    },

    sectionTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 19,
      fontWeight: '400',
      marginTop: 30,
      marginBottom: 15,
    },

    label: {
      color: "#D7CCBB",
      fontSize: 13,
      fontWeight: "600",
      marginBottom: 8,
    },

    input: {
      minHeight: 54,
      backgroundColor:
        appearance.background,
      borderWidth: 1,
      borderColor:
        appearance.border,
      borderRadius: 14,
      color: "#FFFFFF",
      fontSize: 15,
      paddingHorizontal: 15,
      marginBottom: 18,
    },

    descriptionInput: {
      minHeight: 90,
      textAlignVertical:
        "top",
      paddingTop: 15,
    },

    segmentedControl: {
      flexDirection: "row",
      backgroundColor:
        appearance.background,
      borderRadius: 14,
      padding: 4,
      marginBottom: 18,
    },

    segment: {
      flex: 1,
      alignItems:
        "center",
      justifyContent:
        "center",
      minHeight: 44,
      borderRadius: 11,
    },

    segmentActive: {
      backgroundColor:
        appearance.gold,
    },

    segmentText: {
      color: appearance.muted,
      fontSize: 13,
      fontWeight: "700",
    },

    segmentTextActive: {
      color: appearance.background,
    },

    moneyInput: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 54,
      backgroundColor:
        appearance.background,
      borderWidth: 1,
      borderColor:
        appearance.border,
      borderRadius: 14,
      marginBottom: 18,
    },

    inputPrefix: {
      color: appearance.gold,
      fontSize: 17,
      fontWeight: "700",
      marginLeft: 15,
    },

    numericInput: {
      flex: 1,
      color: "#FFFFFF",
      fontSize: 16,
      paddingHorizontal: 12,
      paddingVertical: 14,
    },

    helperText: {
      color: appearance.muted,
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 13,
    },

    validityGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },

    validityButton: {
      borderWidth: 1,
      borderColor:
        appearance.border,
      backgroundColor:
        appearance.surface,
      borderRadius: 13,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },

    validityButtonActive: {
      backgroundColor:
        appearance.gold,
      borderColor:
        appearance.gold,
    },

    validityText: {
      color: "#B9C1BB",
      fontSize: 13,
      fontWeight: "700",
    },

    validityTextActive: {
      color: appearance.background,
    },

    summaryCard: {
      backgroundColor:
        appearance.surface,
      borderRadius: 18,
      padding: 18,
      marginTop: 28,
    },

    summaryTitle: {
      color: appearance.cream,
      fontSize: 16,
      fontWeight: "700",
      marginBottom: 13,
    },

    summaryRow: {
      flexDirection: "row",
      justifyContent:
        "space-between",
      marginTop: 9,
    },

    summaryLabel: {
      color: appearance.muted,
      fontSize: 13,
    },

    summaryValue: {
      color: appearance.cream,
      fontSize: 13,
      fontWeight: "700",
    },

    createButton: {
      height: 56,
      alignItems:
        "center",
      justifyContent:
        "center",
      backgroundColor:
        appearance.gold,
      borderRadius: 14,
      marginTop: 26,
    },

    createButtonText: {
      color: appearance.background,
      fontSize: 16,
      fontWeight: "800",
    },

    disabledButton: {
      opacity: 0.5,
    },

    footerNote: {
      color: "#7E8D83",
      fontSize: 12,
      lineHeight: 18,
      textAlign: "center",
      marginTop: 13,
    },
  });