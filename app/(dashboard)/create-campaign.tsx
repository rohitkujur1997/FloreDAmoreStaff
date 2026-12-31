import { WorkspaceHeader } from "@/src/components/WorkspaceHeader";
import { appearance, controls, layout, radius, space, fontSize } from '@/src/constants/appearance';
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
  ] = useState("");


  const [
    offerTitle,
    setOfferTitle,
  ] = useState("");


  const [
    offerDescription,
    setOfferDescription,
  ] = useState("");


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
  ] = useState("");


  const [
    minimumOrder,
    setMinimumOrder,
  ] = useState("");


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
      if (!discountValue) return "Enter a discount";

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


    if (!name.trim() || !offerTitle.trim() || !offerDescription.trim() || !discountValue.trim()) {
      Alert.alert("Missing details", "Enter a name, title, description and discount.");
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

        <WorkspaceHeader title="New offer or coupon" />


        <Text
          style={
            styles.sectionTitle
          }
        >
          Details
        </Text>


        <Text
          style={
            styles.label
          }
        >
          Name
        </Text>


        <TextInput accessibilityLabel="Name"
          value={
            name
          }
          onChangeText={
            setName
          }
          placeholder="e.g. Weekday coffee"
          placeholderTextColor={appearance.muted}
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


        <TextInput accessibilityLabel="Offer title"
          value={
            offerTitle
          }
          onChangeText={
            setOfferTitle
          }
          placeholder="e.g. 15% off coffee"
          placeholderTextColor={appearance.muted}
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


        <TextInput accessibilityLabel="Offer description"
          value={
            offerDescription
          }
          onChangeText={
            setOfferDescription
          }
          placeholder="Describe when the discount applies"
          placeholderTextColor={appearance.muted}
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


          <TextInput accessibilityLabel="Discount"
            value={
              discountValue
            }
            onChangeText={
              setDiscountValue
            }
            keyboardType="numeric"
            placeholder="25"
            placeholderTextColor={appearance.muted}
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


          <TextInput accessibilityLabel="Minimum order"
            value={
              minimumOrder
            }
            onChangeText={
              setMinimumOrder
            }
            keyboardType="numeric"
            placeholder="399"
            placeholderTextColor={appearance.muted}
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
                    color={appearance.onAccent}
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
      width: "100%", maxWidth: layout.page, alignSelf: "center",
      paddingHorizontal: space.gutter, paddingBottom: space.section,
    },

    sectionTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.text,
      fontSize: fontSize.item,
      fontWeight: '400',
      marginTop: 30,
      marginBottom: 15,
    },

    label: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      fontWeight: "600",
      marginBottom: 8,
    },

    input: { ...controls.field, marginBottom: 18, },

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
      borderRadius: radius.control,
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
      borderRadius: radius.control,
    },

    segmentActive: {
      backgroundColor:
        appearance.accent,
    },

    segmentText: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      fontWeight: "700",
    },

    segmentTextActive: {
      color: appearance.onAccent,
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
      borderRadius: radius.control,
      marginBottom: 18,
    },

    inputPrefix: {
      color: appearance.accent,
      fontSize: fontSize.body,
      fontWeight: "700",
      marginLeft: 15,
    },

    numericInput: {
      flex: 1,
      color: appearance.text,
      fontSize: fontSize.body,
      paddingHorizontal: 12,
      paddingVertical: 14,
    },

    helperText: {
      color: appearance.muted,
      fontSize: fontSize.caption,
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
      borderRadius: radius.control,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },

    validityButtonActive: {
      backgroundColor:
        appearance.accent,
      borderColor:
        appearance.accent,
    },

    validityText: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      fontWeight: "700",
    },

    validityTextActive: {
      color: appearance.onAccent,
    },

    summaryCard: {
      backgroundColor:
        appearance.surface,
      borderRadius: radius.panel,
      padding: 18,
      marginTop: 28,
    },

    summaryTitle: {
      color: appearance.text,
      fontSize: fontSize.body,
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
      fontSize: fontSize.caption,
    },

    summaryValue: {
      color: appearance.text,
      fontSize: fontSize.caption,
      fontWeight: "700",
    },

    createButton: {
      height: 56,
      alignItems:
        "center",
      justifyContent:
        "center",
      backgroundColor:
        appearance.accent,
      borderRadius: radius.control,
      marginTop: 26,
    },

    createButtonText: {
      color: appearance.onAccent,
      fontSize: fontSize.body,
      fontWeight: "800",
    },

    disabledButton: {
      opacity: 0.5,
    },

    footerNote: {
      color: appearance.muted,
      fontSize: fontSize.caption,
      lineHeight: 18,
      textAlign: "center",
      marginTop: 13,
    },
  });