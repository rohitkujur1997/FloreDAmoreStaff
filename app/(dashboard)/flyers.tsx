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
  View,
} from "react-native";

import {
  deleteCouponBatch,
} from "@/src/features/coupons/coupon-batch.service";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import * as ImagePicker from "expo-image-picker";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  useRole,
} from "@/src/features/members/useRole";

import {
  getBatchCoupons,
  getFlyerBatches,
} from "@/src/features/flyers/flyer.service";

import type {
  FlyerBatch,
  FlyerCoupon,
} from "@/src/features/flyers/flyer.types";

import type {
  FlyerTemplate,
  QrPlacement,
} from "@/src/features/flyers/flyer-template.types";

import {
  DEFAULT_FLYER_PRINT_SETTINGS,
  FLYER_PRINT_SIZES,
  resolveFlyerOrientation,
  type FlyerFitMode,
  type FlyerMarginMm,
  type FlyerOrientation,
  type FlyerPrintSettings,
  type FlyersPerPage,
} from "@/src/features/flyers/flyer-print.types";

import {
  createLocalFlyerTemplate,
  deleteFlyerTemplate,
  getSavedFlyerTemplate,
  saveFlyerTemplate,
} from "@/src/features/flyers/flyer-template.storage";

import {
  generateFlyerPdf,
  shareFlyerPdf,
} from "@/src/features/flyers/flyer-pdf.service";

import FlyerPreview from "@/src/features/flyers/components/FlyerPreview";

import QrPlacementEditor from "@/src/features/flyers/components/QrPlacementEditor";


const ORIENTATION_OPTIONS: FlyerOrientation[] = [
  "auto",
  "portrait",
  "landscape",
];

const FLYERS_PER_PAGE_OPTIONS: FlyersPerPage[] = [
  1,
  2,
  4,
];

const FIT_OPTIONS: FlyerFitMode[] = [
  "fill",
  "fit",
  "stretch",
];

const MARGIN_OPTIONS: FlyerMarginMm[] = [
  0,
  3,
  5,
];


function FlyersContent() {
  const {
    businessId,
  } = useRole();


  /*
   * =====================================================
   * TEMPLATE
   * =====================================================
   */

  const [
    template,
    setTemplate,
  ] =
    useState<FlyerTemplate | null>(
      null
    );

  const [
    editingPlacement,
    setEditingPlacement,
  ] =
    useState(false);

  const [
    draftPlacement,
    setDraftPlacement,
  ] =
    useState<QrPlacement | null>(
      null
    );

  const [
    loadingTemplate,
    setLoadingTemplate,
  ] =
    useState(true);


  /*
   * =====================================================
   * PRINT SETTINGS
   * =====================================================
   */

  const [
    printSettings,
    setPrintSettings,
  ] =
    useState<FlyerPrintSettings>({
      ...DEFAULT_FLYER_PRINT_SETTINGS,
    });


  /*
   * =====================================================
   * BATCH
   * =====================================================
   */

  const [
    batches,
    setBatches,
  ] =
    useState<FlyerBatch[]>(
      []
    );

  const [
    selectedBatch,
    setSelectedBatch,
  ] =
    useState<FlyerBatch | null>(
      null
    );

  const [
    coupons,
    setCoupons,
  ] =
    useState<FlyerCoupon[]>(
      []
    );

  const [
    selectedCouponIndex,
    setSelectedCouponIndex,
  ] =
    useState(0);

  const [
    loadingBatches,
    setLoadingBatches,
  ] =
    useState(true);

  const [
    loadingCoupons,
    setLoadingCoupons,
  ] =
    useState(false);

  const [
    deletingBatchId,
    setDeletingBatchId,
  ] =
    useState<string | null>(
      null
    );


  /*
   * =====================================================
   * PDF
   * =====================================================
   */

  const [
    generatingPdf,
    setGeneratingPdf,
  ] =
    useState(false);

  const [
    pdfUri,
    setPdfUri,
  ] =
    useState<string | null>(
      null
    );


  /*
   * =====================================================
   * DERIVED VALUES
   * =====================================================
   */

  const selectedCoupon =
    coupons[
      selectedCouponIndex
    ] ?? null;


  const estimatedPages =
    useMemo(
      () =>
        Math.ceil(
          coupons.length /
            printSettings.flyersPerPage
        ),

      [
        coupons.length,
        printSettings.flyersPerPage,
      ]
    );


  const resolvedPage =
    useMemo(
      () => {
        if (
          !template
        ) {
          return null;
        }

        return resolveFlyerOrientation(
          printSettings,
          template.imageWidth,
          template.imageHeight
        );
      },

      [
        printSettings,
        template,
      ]
    );


  /*
   * =====================================================
   * LOAD SAVED TEMPLATE
   * =====================================================
   */

  useEffect(() => {
    async function loadTemplate() {
      try {
        setLoadingTemplate(
          true
        );

        setTemplate(null);
        setDraftPlacement(null);
        setEditingPlacement(false);
        setPdfUri(null);

        const saved = businessId
          ? await getSavedFlyerTemplate(businessId)
          : null;

        setTemplate(
          saved
        );
      } catch (error) {
        console.error(
          "Failed to load flyer template:",
          error
        );
      } finally {
        setLoadingTemplate(
          false
        );
      }
    }

    void loadTemplate();
  }, [businessId]);


  /*
   * =====================================================
   * LOAD BATCHES
   * =====================================================
   */

  useEffect(() => {
    async function loadBatches() {
      if (
        !businessId
      ) {
        setLoadingBatches(
          false
        );

        return;
      }

      try {
        setLoadingBatches(
          true
        );

        // Do not display a previous branch's batch while this branch loads.
        setBatches([]);
        setSelectedBatch(null);
        setCoupons([]);
        setSelectedCouponIndex(0);
        setPdfUri(null);

        const result =
          await getFlyerBatches(
            businessId
          );

        setBatches(
          result
        );
      } catch (error) {
        console.error(
          "Failed to load batches:",
          error
        );

        Alert.alert(
          "Unable to load batches",

          error instanceof Error
            ? error.message
            : "Please try again."
        );
      } finally {
        setLoadingBatches(
          false
        );
      }
    }

    void loadBatches();
  }, [
    businessId,
  ]);


  /*
   * =====================================================
   * UPLOAD TEMPLATE
   * =====================================================
   */

  async function chooseTemplate() {
    if (
      generatingPdf
    ) {
      return;
    }

    try {
      // The system photo picker grants access only to the selected artwork.
      const result =
        await ImagePicker.launchImageLibraryAsync(
          {
            mediaTypes: [
              "images",
            ],

            allowsEditing:
              false,

            quality:
              1,
          }
        );

      if (
        result.canceled ||
        !result.assets[0]
      ) {
        return;
      }

      const asset =
        result.assets[0];

      if (
        !asset.width ||
        !asset.height
      ) {
        throw new Error(
          "Unable to determine flyer image dimensions."
        );
      }

      const mimeType =
        asset.mimeType ??
        "image/jpeg";

      if (
        template
      ) {
        if (businessId) {
          await deleteFlyerTemplate(businessId);
        }
      }

      if (!businessId) {
        throw new Error("Choose a branch before creating a flyer.");
      }

      const newTemplate =
        await createLocalFlyerTemplate(
          businessId,
          {
            sourceUri:
              asset.uri,

            imageWidth:
              asset.width,

            imageHeight:
              asset.height,

            mimeType,

            name:
              "Flore D'Amore Flyer",
          }
        );

      setTemplate(
        newTemplate
      );

      setDraftPlacement(
        newTemplate.qrPlacement
      );

      setEditingPlacement(
        true
      );

      setPdfUri(
        null
      );
    } catch (error) {
      console.error(
        "Flyer selection failed:",
        error
      );

      Alert.alert(
        "Unable to use flyer",

        error instanceof Error
          ? error.message
          : "Please try another image."
      );
    }
  }


  /*
   * =====================================================
   * EDIT QR POSITION
   * =====================================================
   */

  function beginPlacementEditing() {
    if (
      !template
    ) {
      return;
    }

    setDraftPlacement({
      ...template.qrPlacement,
    });

    setEditingPlacement(
      true
    );
  }


  function cancelPlacementEditing() {
    setEditingPlacement(
      false
    );

    setDraftPlacement(
      null
    );
  }


  async function savePlacement() {
    if (
      !template ||
      !draftPlacement
    ) {
      return;
    }

    const updated: FlyerTemplate = {
      ...template,

      qrPlacement:
        draftPlacement,

      updatedAt:
        new Date().toISOString(),
    };

    try {
      if (!businessId) {
        throw new Error("Choose a branch before saving a flyer.");
      }

      await saveFlyerTemplate(
        businessId,
        updated
      );

      setTemplate(
        updated
      );

      setEditingPlacement(
        false
      );

      setDraftPlacement(
        null
      );

      setPdfUri(
        null
      );

      Alert.alert(
        "Template saved",

        "QR placement and size have been saved."
      );
    } catch (error) {
      console.error(
        "Failed to save QR placement:",
        error
      );

      Alert.alert(
        "Unable to save template",

        "Please try again."
      );
    }
  }


  /*
   * =====================================================
   * REMOVE TEMPLATE
   * =====================================================
   */

  function confirmRemoveTemplate() {
    Alert.alert(
      "Remove flyer template?",

      "You can upload another flyer afterwards.",

      [
        {
          text:
            "Cancel",

          style:
            "cancel",
        },

        {
          text:
            "Remove",

          style:
            "destructive",

          onPress: () => {
            void removeTemplate();
          },
        },
      ]
    );
  }


  async function removeTemplate() {
    try {
      if (!businessId) {
        return;
      }

      await deleteFlyerTemplate(businessId);

      setTemplate(
        null
      );

      setDraftPlacement(
        null
      );

      setEditingPlacement(
        false
      );

      setPdfUri(
        null
      );

      setSelectedBatch(
        null
      );

      setCoupons(
        []
      );

      setSelectedCouponIndex(
        0
      );
    } catch (error) {
      console.error(
        "Failed to delete template:",
        error
      );

      Alert.alert(
        "Unable to remove template",

        "Please try again."
      );
    }
  }


  /*
   * =====================================================
   * SELECT BATCH
   * =====================================================
   */

  async function selectBatch(
    batch:
      FlyerBatch
  ) {
    if (
      !businessId ||
      loadingCoupons ||
      generatingPdf
    ) {
      return;
    }

    try {
      setSelectedBatch(
        batch
      );

      setLoadingCoupons(
        true
      );

      setCoupons(
        []
      );

      setSelectedCouponIndex(
        0
      );

      setPdfUri(
        null
      );

      const result =
        await getBatchCoupons(
          businessId,
          batch.id
        );

      setCoupons(
        result
      );

      if (
        result.length === 0
      ) {
        Alert.alert(
          "No coupons found",

          "This batch doesn't contain coupons."
        );
      }
    } catch (error) {
      console.error(
        "Failed to load coupons:",
        error
      );

      Alert.alert(
        "Unable to load coupons",

        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setLoadingCoupons(
        false
      );
    }
  }

  /*
  * =====================================================
  * DELETE COUPON BATCH
  * =====================================================
  */

  function confirmDeleteBatch(
    batch: FlyerBatch
  ) {
    if (
      deletingBatchId ||
      generatingPdf
    ) {
      return;
    }


    Alert.alert(
      "Delete coupon batch?",

      `This will permanently delete this batch and all ${batch.generatedCount} generated coupon${
        batch.generatedCount === 1
          ? ""
          : "s"
      }.

  Any printed QR codes from this batch will stop working.`,

      [
        {
          text:
            "Cancel",

          style:
            "cancel",
        },

        {
          text:
            "Delete",

          style:
            "destructive",

          onPress: () => {
            void handleDeleteBatch(
              batch
            );
          },
        },
      ]
    );
  }


  async function handleDeleteBatch(
    batch: FlyerBatch
  ) {
    if (
      !businessId ||
      deletingBatchId ||
      generatingPdf
    ) {
      return;
    }


    try {
      setDeletingBatchId(
        batch.id
      );


      const result =
        await deleteCouponBatch(
          businessId,
          batch.id
        );


      /*
      * Remove deleted batch from
      * the visible list.
      */
      setBatches(
        (
          current
        ) =>
          current.filter(
            (
              item
            ) =>
              item.id !==
              batch.id
          )
      );


      /*
      * If the deleted batch was
      * currently selected, clear
      * all related screen state.
      */
      if (
        selectedBatch?.id ===
        batch.id
      ) {
        setSelectedBatch(
          null
        );

        setCoupons(
          []
        );

        setSelectedCouponIndex(
          0
        );

        setPdfUri(
          null
        );
      }


      Alert.alert(
        "Batch deleted",

        `${result.deletedCouponCount} coupon${
          result.deletedCouponCount === 1
            ? ""
            : "s"
        } and the batch were permanently deleted.`
      );
    } catch (error) {
      console.error(
        "Coupon batch deletion failed:",
        error
      );


      Alert.alert(
        "Unable to delete batch",

        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setDeletingBatchId(
        null
      );
    }
  }

  /*
   * =====================================================
   * COUPON PREVIEW
   * =====================================================
   */

  function previousCoupon() {
    setSelectedCouponIndex(
      (
        current
      ) =>
        Math.max(
          current - 1,
          0
        )
    );
  }


  function nextCoupon() {
    setSelectedCouponIndex(
      (
        current
      ) =>
        Math.min(
          current + 1,
          coupons.length - 1
        )
    );
  }


  /*
   * =====================================================
   * PRINT SETTINGS
   * =====================================================
   */

  function updatePrintSettings(
    updates:
      Partial<FlyerPrintSettings>
  ) {
    if (
      generatingPdf
    ) {
      return;
    }

    setPrintSettings(
      (
        current
      ) => ({
        ...current,

        ...updates,
      })
    );

    /*
     * Existing PDF no longer matches
     * the new print configuration.
     */
    setPdfUri(
      null
    );
  }


  /*
   * =====================================================
   * PDF
   * =====================================================
   */

  async function handleGeneratePdf() {
    if (
      !template
    ) {
      Alert.alert(
        "Flyer required",

        "Upload and configure a flyer template first."
      );

      return;
    }

    if (
      coupons.length === 0
    ) {
      Alert.alert(
        "Coupons required",

        "Select a completed coupon batch."
      );

      return;
    }

    try {
      setGeneratingPdf(
        true
      );

      setPdfUri(
        null
      );

      const result =
        await generateFlyerPdf(
          coupons,
          template,
          printSettings
        );

      setPdfUri(
        result.uri
      );

      Alert.alert(
        "PDF ready",

        `${result.couponCount} flyers generated across ${result.pageCount} PDF page${
          result.pageCount === 1
            ? ""
            : "s"
        }.`,

        [
          {
            text:
              "Close",

            style:
              "cancel",
          },

          {
            text:
              "Share PDF",

            onPress: () => {
              void handleSharePdf(
                result.uri
              );
            },
          },
        ]
      );
    } catch (error) {
      console.error(
        "PDF generation failed:",
        error
      );

      Alert.alert(
        "PDF generation failed",

        error instanceof Error
          ? error.message
          : "Unable to create PDF."
      );
    } finally {
      setGeneratingPdf(
        false
      );
    }
  }


  async function handleSharePdf(
    uri?: string
  ) {
    const finalUri =
      uri ??
      pdfUri;

    if (
      !finalUri
    ) {
      Alert.alert(
        "PDF unavailable",

        "Generate the PDF first."
      );

      return;
    }

    try {
      await shareFlyerPdf(
        finalUri
      );
    } catch (error) {
      console.error(
        "PDF sharing failed:",
        error
      );

      Alert.alert(
        "Unable to share PDF",

        error instanceof Error
          ? error.message
          : "Please try again."
      );
    }
  }


  /*
   * =====================================================
   * QR PLACEMENT CALLBACK
   * =====================================================
   */

  const handlePlacementChange =
    useCallback(
      (
        placement:
          QrPlacement
      ) => {
        setDraftPlacement(
          placement
        );
      },

      []
    );


  /*
   * =====================================================
   * RENDER
   * =====================================================
   */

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

        showsVerticalScrollIndicator={
          false
        }

        keyboardShouldPersistTaps="handled"
      >
        {/* BACK */}

        <Pressable
          disabled={
            generatingPdf
          }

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


        {/* HEADER */}

        <Text
          style={
            styles.eyebrow
          }
        >
          FLYERS
        </Text>


        <Text
          style={
            styles.title
          }
        >
          Flyer Generator
        </Text>


        <Text
          style={
            styles.subtitle
          }
        >
          Upload your finished flyer,
          select the QR area, choose a
          coupon batch and configure the
          printable page layout.
        </Text>


        {/* =================================================
            STEP 1 — TEMPLATE
        ================================================= */}

        <Text
          style={
            styles.sectionTitle
          }
        >
          1. Flyer Template
        </Text>


        {loadingTemplate ? (
          <View
            style={
              styles.loadingRow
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
              Loading template...
            </Text>
          </View>
        ) : null}


        {!loadingTemplate &&
        !template ? (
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
              Upload your flyer
            </Text>

            <Text
              style={
                styles.emptyDescription
              }
            >
              Choose your final JPG or
              PNG artwork. The original
              design is preserved.
            </Text>

            <Pressable
              onPress={() =>
                void chooseTemplate()
              }

              style={
                styles.primarySmallButton
              }
            >
              <Text
                style={
                  styles.primarySmallButtonText
                }
              >
                Choose Flyer Image
              </Text>
            </Pressable>
          </View>
        ) : null}


        {template &&
        !editingPlacement ? (
          <View
            style={
              styles.templateCard
            }
          >
            <Text
              style={
                styles.templateName
              }
            >
              {
                template.name
              }
            </Text>

            <Text
              style={
                styles.templateSize
              }
            >
              Original image:{" "}
              {
                template.imageWidth
              }
              {" × "}
              {
                template.imageHeight
              }
              {" px"}
            </Text>


            <View
              style={
                styles.templateActions
              }
            >
              <Pressable
                disabled={
                  generatingPdf
                }

                onPress={
                  beginPlacementEditing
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
                  Edit QR Position
                </Text>
              </Pressable>


              <Pressable
                disabled={
                  generatingPdf
                }

                onPress={() =>
                  void chooseTemplate()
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
                  Replace Flyer
                </Text>
              </Pressable>
            </View>


            <Pressable
              disabled={
                generatingPdf
              }

              onPress={
                confirmRemoveTemplate
              }
            >
              <Text
                style={
                  styles.removeText
                }
              >
                Remove template
              </Text>
            </Pressable>
          </View>
        ) : null}


        {/* QR PLACEMENT EDITOR */}

        {template &&
        editingPlacement &&
        draftPlacement ? (
          <View
            style={
              styles.editorCard
            }
          >
            <Text
              style={
                styles.editorTitle
              }
            >
              Select QR Area
            </Text>

            <Text
              style={
                styles.editorDescription
              }
            >
              Drag the QR box over the
              existing QR area. Resize it
              using the gold corner or the
              size controls.
            </Text>


            <QrPlacementEditor
              template={
                template
              }

              placement={
                draftPlacement
              }

              onChange={
                handlePlacementChange
              }
            />


            <View
              style={
                styles.editorButtons
              }
            >
              <Pressable
                onPress={
                  cancelPlacementEditing
                }

                style={
                  styles.cancelButton
                }
              >
                <Text
                  style={
                    styles.cancelText
                  }
                >
                  Cancel
                </Text>
              </Pressable>


              <Pressable
                onPress={() =>
                  void savePlacement()
                }

                style={
                  styles.saveButton
                }
              >
                <Text
                  style={
                    styles.saveButtonText
                  }
                >
                  Save Position
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}


        {/* =================================================
            STEP 2 — COUPON BATCH
        ================================================= */}

        {template &&
        !editingPlacement ? (
          <>
            <Text
              style={
                styles.sectionTitle
              }
            >
              2. Coupon Batch
            </Text>


            {loadingBatches ? (
              <View
                style={
                  styles.loadingRow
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
                  Loading batches...
                </Text>
              </View>
            ) : null}


            {!loadingBatches &&
            batches.length === 0 ? (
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
                  No completed batches
                </Text>

                <Text
                  style={
                    styles.emptyDescription
                  }
                >
                  Generate coupons first,
                  then return here to build
                  the printable PDF.
                </Text>
              </View>
            ) : null}


            <View
              style={
                styles.batchList
              }
            >
              {batches.map(
                (
                  batch
                ) => {
                  const selected =
                    selectedBatch?.id ===
                    batch.id;

                  return (
                    <View
                      key={
                        batch.id
                      }

                      style={[
                        styles.batchCard,

                        selected &&
                          styles.batchCardSelected,
                      ]}
                    >
                      <Pressable
                        disabled={
                          loadingCoupons ||
                          generatingPdf ||
                          deletingBatchId !==
                            null
                        }

                        onPress={() =>
                          void selectBatch(
                            batch
                          )
                        }

                        style={
                          styles.batchSelectArea
                        }
                      >
                        <View
                          style={
                            styles.batchMain
                          }
                        >
                          <Text
                            style={
                              styles.batchName
                            }
                          >
                            {
                              batch.campaignName
                            }
                          </Text>

                          <Text
                            style={
                              styles.batchInfo
                            }
                          >
                            {
                              batch.generatedCount
                            }{" "}
                            coupons
                          </Text>
                        </View>


                        {selected &&
                        loadingCoupons ? (
                          <ActivityIndicator
                            size="small"
                            color={appearance.gold}
                          />
                        ) : (
                          <Text
                            style={
                              styles.arrow
                            }
                          >
                            ›
                          </Text>
                        )}
                      </Pressable>


                      <View
                        style={
                          styles.batchDivider
                        }
                      />


                      <Pressable
                        disabled={
                          deletingBatchId !==
                            null ||
                          generatingPdf
                        }

                        onPress={() =>
                          confirmDeleteBatch(
                            batch
                          )
                        }

                        style={
                          styles.deleteBatchButton
                        }
                      >
                        {deletingBatchId ===
                        batch.id ? (
                          <View
                            style={
                              styles.deleteBatchLoading
                            }
                          >
                            <ActivityIndicator
                              size="small"
                              color="#E38B80"
                            />

                            <Text
                              style={
                                styles.deleteBatchText
                              }
                            >
                              Deleting...
                            </Text>
                          </View>
                        ) : (
                          <Text
                            style={
                              styles.deleteBatchText
                            }
                          >
                            Delete Batch & Coupons
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  );
                }
              )}
            </View>


            {loadingCoupons ? (
              <View
                style={
                  styles.loadingRow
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
                  Loading coupons...
                </Text>
              </View>
            ) : null}
          </>
        ) : null}


        {/* =================================================
            STEP 3 — FLYER PREVIEW
        ================================================= */}

        {template &&
        selectedCoupon &&
        !editingPlacement &&
        !loadingCoupons ? (
          <>
            <Text
              style={
                styles.sectionTitle
              }
            >
              3. Flyer Preview
            </Text>


            <Text
              style={
                styles.previewCount
              }
            >
              Flyer{" "}
              {
                selectedCouponIndex + 1
              }{" "}
              of{" "}
              {
                coupons.length
              }
            </Text>


            <ScrollView
              horizontal

              showsHorizontalScrollIndicator={
                false
              }

              contentContainerStyle={
                styles.previewScroll
              }
            >
              <FlyerPreview
                coupon={
                  selectedCoupon
                }

                template={
                  template
                }
              />
            </ScrollView>


            <View
              style={
                styles.navigation
              }
            >
              <Pressable
                disabled={
                  selectedCouponIndex ===
                    0 ||
                  generatingPdf
                }

                onPress={
                  previousCoupon
                }

                style={[
                  styles.navButton,

                  (
                    selectedCouponIndex ===
                      0 ||
                    generatingPdf
                  ) &&
                    styles.disabled,
                ]}
              >
                <Text
                  style={
                    styles.navText
                  }
                >
                  ‹ Previous
                </Text>
              </Pressable>


              <Pressable
                disabled={
                  selectedCouponIndex ===
                    coupons.length - 1 ||
                  generatingPdf
                }

                onPress={
                  nextCoupon
                }

                style={[
                  styles.navButton,

                  (
                    selectedCouponIndex ===
                      coupons.length - 1 ||
                    generatingPdf
                  ) &&
                    styles.disabled,
                ]}
              >
                <Text
                  style={
                    styles.navText
                  }
                >
                  Next ›
                </Text>
              </Pressable>
            </View>


            <View
              style={
                styles.qrInformation
              }
            >
              <Text
                style={
                  styles.qrInformationTitle
                }
              >
                QR Destination
              </Text>

              <Text
                selectable

                style={
                  styles.qrUrl
                }
              >
                {
                  selectedCoupon.qrValue
                }
              </Text>

              <Text
                style={
                  styles.displayCode
                }
              >
                {
                  selectedCoupon.displayCode
                }
              </Text>
            </View>


            {/* =================================================
                STEP 4 — PRINT SETUP
            ================================================= */}

            <Text
              style={
                styles.sectionTitle
              }
            >
              4. Print Setup
            </Text>


            <Text
              style={
                styles.printSizeHint
              }
            >
              Configure the actual PDF
              paper, orientation, layout,
              fitting and margins.
            </Text>


            {/* PAPER SIZE */}

            <Text
              style={
                styles.optionLabel
              }
            >
              PAPER SIZE
            </Text>


            <View
              style={
                styles.optionGrid
              }
            >
              {FLYER_PRINT_SIZES.map(
                (
                  size
                ) => {
                  const selected =
                    printSettings
                      .printSize
                      .key ===
                    size.key;

                  return (
                    <Pressable
                      key={
                        size.key
                      }

                      disabled={
                        generatingPdf
                      }

                      onPress={() =>
                        updatePrintSettings({
                          printSize:
                            size,
                        })
                      }

                      style={[
                        styles.optionButton,

                        selected &&
                          styles.optionButtonSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionButtonTitle,

                          selected &&
                            styles.optionButtonTitleSelected,
                        ]}
                      >
                        {
                          size.key
                        }
                      </Text>

                      <Text
                        style={
                          styles.optionButtonSubtitle
                        }
                      >
                        {
                          size.widthMm
                        }
                        {" × "}
                        {
                          size.heightMm
                        }
                        {" mm"}
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>


            {/* ORIENTATION */}

            <Text
              style={
                styles.optionLabel
              }
            >
              ORIENTATION
            </Text>


            <View
              style={
                styles.optionGrid
              }
            >
              {ORIENTATION_OPTIONS.map(
                (
                  orientation
                ) => {
                  const selected =
                    printSettings.orientation ===
                    orientation;

                  return (
                    <Pressable
                      key={
                        orientation
                      }

                      disabled={
                        generatingPdf
                      }

                      onPress={() =>
                        updatePrintSettings({
                          orientation,
                        })
                      }

                      style={[
                        styles.optionButton,

                        selected &&
                          styles.optionButtonSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionButtonTitle,

                          selected &&
                            styles.optionButtonTitleSelected,
                        ]}
                      >
                        {
                          capitalize(
                            orientation
                          )
                        }
                      </Text>

                      {orientation ===
                        "auto" &&
                      resolvedPage ? (
                        <Text
                          style={
                            styles.optionButtonSubtitle
                          }
                        >
                          Uses{" "}
                          {
                            resolvedPage.orientation
                          }
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                }
              )}
            </View>


            {/* FLYERS PER PAGE */}

            <Text
              style={
                styles.optionLabel
              }
            >
              FLYERS PER PAGE
            </Text>


            <View
              style={
                styles.optionGrid
              }
            >
              {FLYERS_PER_PAGE_OPTIONS.map(
                (
                  count
                ) => {
                  const selected =
                    printSettings.flyersPerPage ===
                    count;

                  return (
                    <Pressable
                      key={
                        count
                      }

                      disabled={
                        generatingPdf
                      }

                      onPress={() =>
                        updatePrintSettings({
                          flyersPerPage:
                            count,
                        })
                      }

                      style={[
                        styles.optionButton,

                        selected &&
                          styles.optionButtonSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionButtonTitle,

                          selected &&
                            styles.optionButtonTitleSelected,
                        ]}
                      >
                        {
                          count
                        }
                      </Text>

                      <Text
                        style={
                          styles.optionButtonSubtitle
                        }
                      >
                        {
                          count === 1
                            ? "flyer / page"
                            : "flyers / page"
                        }
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>


            {/* FIT */}

            <Text
              style={
                styles.optionLabel
              }
            >
              IMAGE FITTING
            </Text>


            <View
              style={
                styles.optionGrid
              }
            >
              {FIT_OPTIONS.map(
                (
                  fitMode
                ) => {
                  const selected =
                    printSettings.fitMode ===
                    fitMode;

                  return (
                    <Pressable
                      key={
                        fitMode
                      }

                      disabled={
                        generatingPdf
                      }

                      onPress={() =>
                        updatePrintSettings({
                          fitMode,
                        })
                      }

                      style={[
                        styles.optionButton,

                        selected &&
                          styles.optionButtonSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionButtonTitle,

                          selected &&
                            styles.optionButtonTitleSelected,
                        ]}
                      >
                        {
                          capitalize(
                            fitMode
                          )
                        }
                      </Text>

                      <Text
                        style={
                          styles.optionButtonSubtitle
                        }
                      >
                        {fitMode ===
                        "fill"
                          ? "Fill area"
                          : fitMode ===
                              "fit"
                            ? "Show full flyer"
                            : "Stretch to area"}
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>


            {/* MARGIN */}

            <Text
              style={
                styles.optionLabel
              }
            >
              PAGE MARGIN
            </Text>


            <View
              style={
                styles.optionGrid
              }
            >
              {MARGIN_OPTIONS.map(
                (
                  margin
                ) => {
                  const selected =
                    printSettings.marginMm ===
                    margin;

                  return (
                    <Pressable
                      key={
                        margin
                      }

                      disabled={
                        generatingPdf
                      }

                      onPress={() =>
                        updatePrintSettings({
                          marginMm:
                            margin,
                        })
                      }

                      style={[
                        styles.optionButton,

                        selected &&
                          styles.optionButtonSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionButtonTitle,

                          selected &&
                            styles.optionButtonTitleSelected,
                        ]}
                      >
                        {margin ===
                        0
                          ? "None"
                          : `${margin} mm`}
                      </Text>

                      <Text
                        style={
                          styles.optionButtonSubtitle
                        }
                      >
                        {margin ===
                        0
                          ? "Edge to edge PDF"
                          : "Page padding"}
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>


            {/* CURRENT CONFIGURATION */}

            <View
              style={
                styles.recommendationCard
              }
            >
              <Text
                style={
                  styles.recommendationEyebrow
                }
              >
                CURRENT LAYOUT
              </Text>

              <Text
                style={
                  styles.recommendationTitle
                }
              >
                {
                  printSettings
                    .printSize
                    .key
                }{" "}
                {
                  capitalize(
                    resolvedPage?.orientation ??
                      "portrait"
                  )
                }
              </Text>

              <Text
                style={
                  styles.recommendationText
                }
              >
                {
                  printSettings.flyersPerPage
                }{" "}
                flyer
                {
                  printSettings.flyersPerPage ===
                  1
                    ? ""
                    : "s"
                }{" "}
                per page •{" "}
                {
                  capitalize(
                    printSettings.fitMode
                  )
                }{" "}
                •{" "}
                {
                  printSettings.marginMm
                }{" "}
                mm margin
              </Text>


              <Text
                style={
                  styles.recommendationPages
                }
              >
                {
                  coupons.length
                }{" "}
                flyers →{" "}
                {
                  estimatedPages
                }{" "}
                PDF page
                {
                  estimatedPages ===
                  1
                    ? ""
                    : "s"
                }
              </Text>
            </View>


            {/* =================================================
                STEP 5 — PRINTABLE PDF
            ================================================= */}

            <Text
              style={
                styles.sectionTitle
              }
            >
              5. Printable PDF
            </Text>


            <View
              style={
                styles.pdfSummary
              }
            >
              <SummaryRow
                label="Flyers"
                value={`${coupons.length}`}
              />

              <SummaryRow
                label="PDF pages"
                value={`${estimatedPages}`}
              />

              <SummaryRow
                label="Paper"
                value={
                  `${printSettings.printSize.key} ` +
                  `${capitalize(
                    resolvedPage?.orientation ??
                      "portrait"
                  )}`
                }
              />

              <SummaryRow
                label="Page size"
                value={
                  resolvedPage
                    ? `${resolvedPage.widthMm} × ${resolvedPage.heightMm} mm`
                    : "-"
                }
              />

              <SummaryRow
                label="Layout"
                value={
                  `${printSettings.flyersPerPage} flyer${
                    printSettings.flyersPerPage ===
                    1
                      ? ""
                      : "s"
                  } / page`
                }
              />

              <SummaryRow
                label="Image"
                value={
                  capitalize(
                    printSettings.fitMode
                  )
                }
              />

              <SummaryRow
                label="Margin"
                value={
                  `${printSettings.marginMm} mm`
                }
              />

              <SummaryRow
                label="QR"
                value="Unique per flyer"
              />
            </View>


            {/* GENERATE */}

            <Pressable
              disabled={
                generatingPdf
              }

              onPress={() =>
                void handleGeneratePdf()
              }

              style={[
                styles.generateButton,

                generatingPdf &&
                  styles.disabled,
              ]}
            >
              {generatingPdf ? (
                <View
                  style={
                    styles.generatingRow
                  }
                >
                  <ActivityIndicator
                    color={appearance.background}
                  />

                  <Text
                    style={
                      styles.generateButtonText
                    }
                  >
                    Generating PDF...
                  </Text>
                </View>
              ) : (
                <Text
                  style={
                    styles.generateButtonText
                  }
                >
                  Generate Printable PDF
                </Text>
              )}
            </Pressable>


            {/* PDF READY */}

            {pdfUri ? (
              <>
                <View
                  style={
                    styles.pdfReadyCard
                  }
                >
                  <Text
                    style={
                      styles.pdfReadyTitle
                    }
                  >
                    PDF Ready
                  </Text>

                  <Text
                    style={
                      styles.pdfReadyDescription
                    }
                  >
                    {
                      coupons.length
                    }{" "}
                    unique flyers arranged
                    across{" "}
                    {
                      estimatedPages
                    }{" "}
                    PDF page
                    {
                      estimatedPages ===
                      1
                        ? ""
                        : "s"
                    }.
                  </Text>
                </View>


                <Pressable
                  disabled={
                    generatingPdf
                  }

                  onPress={() =>
                    void handleSharePdf()
                  }

                  style={
                    styles.shareButton
                  }
                >
                  <Text
                    style={
                      styles.shareText
                    }
                  >
                    Share PDF
                  </Text>
                </Pressable>
              </>
            ) : null}


            <Text
              style={
                styles.footerHint
              }
            >
              Use Actual Size / 100% scale
              when printing. A 0 mm PDF
              margin removes app-created
              borders, but the physical
              printer may still require a
              border unless it supports
              borderless printing.
            </Text>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}


/*
 * =======================================================
 * HELPERS
 * =======================================================
 */

function capitalize(
  value:
    string
): string {
  if (
    !value
  ) {
    return value;
  }

  return (
    value
      .charAt(0)
      .toUpperCase() +
    value.slice(1)
  );
}


interface SummaryRowProps {
  label:
    string;

  value:
    string;
}


function SummaryRow({
  label,
  value,
}: SummaryRowProps) {
  return (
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
        {
          label
        }
      </Text>

      <Text
        style={
          styles.summaryValue
        }
      >
        {
          value
        }
      </Text>
    </View>
  );
}


/*
 * =======================================================
 * SCREEN
 * =======================================================
 */

export default function FlyersScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.GENERATE_FLYER
      }
    >
      <FlyersContent />
    </PermissionGuard>
  );
}


/*
 * =======================================================
 * STYLES
 * =======================================================
 */

const styles =
  StyleSheet.create({
    screen: {
      flex:
        1,

      backgroundColor:
        appearance.background,
    },


    container: {
      padding:
        22,

      paddingBottom:
        70,
    },


    /*
     * HEADER
     */

    back: {
      color:
        appearance.gold,

      fontSize:
        16,

      fontWeight:
        "700",

      paddingVertical:
        10,
    },


    eyebrow: {
      color:
        appearance.gold,

      fontSize:
        11,

      fontWeight:
        "700",

      letterSpacing:
        2,

      marginTop:
        17,
    },


    title: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        30,

      fontWeight: '400',

      marginTop:
        8,
    },


    subtitle: {
      color:
        appearance.muted,

      fontSize:
        14,

      lineHeight:
        21,

      marginTop:
        7,
    },


    sectionTitle: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        19,

      fontWeight: '400',

      marginTop:
        28,

      marginBottom:
        13,
    },


    /*
     * LOADING
     */

    loadingRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      paddingVertical:
        10,
    },


    loadingText: {
      color:
        appearance.muted,

      fontSize:
        12,

      marginLeft:
        9,
    },


    /*
     * TEMPLATE
     */

    emptyCard: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      borderRadius:
        16,

      padding:
        22,

      alignItems:
        "center",
    },


    emptyTitle: {
      fontFamily: appearance.displayFont,
      color:
        appearance.cream,

      fontSize:
        17,

      fontWeight: '400',
    },


    emptyDescription: {
      color:
        appearance.muted,

      fontSize:
        13,

      lineHeight:
        19,

      textAlign:
        "center",

      marginTop:
        7,
    },


    primarySmallButton: {
      backgroundColor:
        appearance.gold,

      borderRadius:
        12,

      paddingHorizontal:
        18,

      paddingVertical:
        12,

      marginTop:
        18,
    },


    primarySmallButtonText: {
      color:
        appearance.background,

      fontWeight:
        "800",
    },


    templateCard: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      borderRadius:
        16,

      padding:
        18,
    },


    templateName: {
      color:
        appearance.cream,

      fontSize:
        16,

      fontWeight:
        "800",
    },


    templateSize: {
      color:
        appearance.muted,

      fontSize:
        12,

      marginTop:
        5,
    },


    templateActions: {
      flexDirection:
        "row",

      gap:
        9,

      marginTop:
        16,
    },


    outlineButton: {
      flex:
        1,

      borderWidth:
        1,

      borderColor:
        appearance.gold,

      borderRadius:
        12,

      alignItems:
        "center",

      paddingVertical:
        11,

      paddingHorizontal:
        8,
    },


    outlineButtonText: {
      color:
        appearance.gold,

      fontSize:
        12,

      fontWeight:
        "700",

      textAlign:
        "center",
    },


    removeText: {
      color:
        "#B46B62",

      fontSize:
        12,

      textAlign:
        "center",

      marginTop:
        15,
    },


    /*
     * EDITOR
     */

    editorCard: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.gold,

      borderRadius:
        16,

      padding:
        16,
    },


    editorTitle: {
      color:
        appearance.cream,

      fontSize:
        17,

      fontWeight:
        "800",
    },


    editorDescription: {
      color:
        appearance.muted,

      fontSize:
        12,

      lineHeight:
        18,

      marginTop:
        5,

      marginBottom:
        14,
    },


    editorButtons: {
      flexDirection:
        "row",

      gap:
        10,

      marginTop:
        16,
    },


    cancelButton: {
      flex:
        1,

      borderWidth:
        1,

      borderColor:
        "#51635A",

      borderRadius:
        12,

      alignItems:
        "center",

      paddingVertical:
        12,
    },


    cancelText: {
      color:
        appearance.muted,

      fontWeight:
        "700",
    },


    saveButton: {
      flex:
        1,

      backgroundColor:
        appearance.gold,

      borderRadius:
        12,

      alignItems:
        "center",

      paddingVertical:
        12,
    },


    saveButtonText: {
      color:
        appearance.background,

      fontWeight:
        "800",
    },


    /*
     * BATCH
     */

    batchList: {
      gap:
        10,
    },


    batchCard: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      borderRadius:
        15,

      overflow:
        "hidden",
    },

    batchSelectArea: {
      flexDirection:
        "row",

      alignItems:
        "center",

      padding:
        16,
    },


    batchDivider: {
      height:
        1,

      backgroundColor:
        appearance.border,

      marginHorizontal:
        16,
    },


    deleteBatchButton: {
      minHeight:
        44,

      alignItems:
        "center",

      justifyContent:
        "center",

      paddingVertical:
        11,

      paddingHorizontal:
        16,
    },


    deleteBatchText: {
      color:
        "#E38B80",

      fontSize:
        12,

      fontWeight:
        "700",
    },


    deleteBatchLoading: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap:
        8,
    },

    batchCardSelected: {
      borderColor:
        appearance.gold,

      backgroundColor:
        appearance.surfaceRaised,
    },


    batchMain: {
      flex:
        1,
    },


    batchName: {
      color:
        appearance.cream,

      fontSize:
        15,

      fontWeight:
        "700",
    },


    batchInfo: {
      color:
        appearance.muted,

      fontSize:
        12,

      marginTop:
        4,
    },


    arrow: {
      color:
        appearance.gold,

      fontSize:
        27,
    },


    /*
     * PREVIEW
     */

    previewCount: {
      color:
        appearance.muted,

      fontSize:
        12,

      marginBottom:
        2,
    },


    previewScroll: {
      paddingTop:
        12,

      paddingBottom:
        5,
    },


    navigation: {
      flexDirection:
        "row",

      gap:
        10,

      marginTop:
        18,
    },


    navButton: {
      flex:
        1,

      alignItems:
        "center",

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.gold,

      borderRadius:
        13,

      paddingVertical:
        13,
    },


    navText: {
      color:
        appearance.gold,

      fontWeight:
        "700",
    },


    disabled: {
      opacity:
        0.35,
    },


    qrInformation: {
      backgroundColor:
        appearance.surface,

      borderRadius:
        14,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      padding:
        15,

      marginTop:
        16,
    },


    qrInformationTitle: {
      color:
        appearance.cream,

      fontWeight:
        "700",
    },


    qrUrl: {
      color:
        appearance.muted,

      fontSize:
        11,

      lineHeight:
        17,

      marginTop:
        6,
    },


    displayCode: {
      color:
        appearance.gold,

      fontSize:
        14,

      fontWeight:
        "800",

      marginTop:
        10,
    },


    /*
     * PRINT SETUP
     */

    printSizeHint: {
      color:
        appearance.muted,

      fontSize:
        12,

      lineHeight:
        18,

      marginTop:
        -5,

      marginBottom:
        5,
    },


    optionLabel: {
      color:
        appearance.muted,

      fontSize:
        10,

      fontWeight:
        "800",

      letterSpacing:
        1.5,

      marginTop:
        19,

      marginBottom:
        9,
    },


    optionGrid: {
      flexDirection:
        "row",

      flexWrap:
        "wrap",

      gap:
        9,
    },


    optionButton: {
      flexGrow:
        1,

      flexBasis:
        "30%",

      minHeight:
        68,

      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      borderRadius:
        13,

      paddingVertical:
        12,

      paddingHorizontal:
        9,

      alignItems:
        "center",

      justifyContent:
        "center",
    },


    optionButtonSelected: {
      borderColor:
        appearance.gold,

      backgroundColor:
        appearance.surfaceRaised,
    },


    optionButtonTitle: {
      color:
        appearance.cream,

      fontSize:
        14,

      fontWeight:
        "800",

      textAlign:
        "center",
    },


    optionButtonTitleSelected: {
      color:
        appearance.gold,
    },


    optionButtonSubtitle: {
      color:
        appearance.muted,

      fontSize:
        10,

      lineHeight:
        14,

      marginTop:
        4,

      textAlign:
        "center",
    },


    recommendationCard: {
      marginTop:
        20,

      padding:
        16,

      borderRadius:
        15,

      borderWidth:
        1,

      borderColor:
        appearance.gold,

      backgroundColor:
        appearance.surfaceRaised,
    },


    recommendationEyebrow: {
      color:
        appearance.gold,

      fontSize:
        9,

      fontWeight:
        "800",

      letterSpacing:
        1.4,
    },


    recommendationTitle: {
      color:
        appearance.cream,

      fontSize:
        18,

      fontWeight:
        "800",

      marginTop:
        6,
    },


    recommendationText: {
      color:
        "#AEB9B1",

      fontSize:
        12,

      lineHeight:
        18,

      marginTop:
        4,
    },


    recommendationPages: {
      color:
        appearance.gold,

      fontSize:
        12,

      fontWeight:
        "800",

      marginTop:
        10,
    },


    /*
     * PDF
     */

    pdfSummary: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        appearance.border,

      borderRadius:
        15,

      padding:
        16,
    },


    summaryRow: {
      flexDirection:
        "row",

      justifyContent:
        "space-between",

      alignItems:
        "center",

      paddingVertical:
        6,
    },


    summaryLabel: {
      color:
        appearance.muted,

      fontSize:
        12,
    },


    summaryValue: {
      flex:
        1,

      color:
        appearance.cream,

      fontSize:
        12,

      fontWeight:
        "700",

      textAlign:
        "right",

      marginLeft:
        15,
    },


    generateButton: {
      height:
        56,

      backgroundColor:
        appearance.gold,

      borderRadius:
        14,

      alignItems:
        "center",

      justifyContent:
        "center",

      marginTop:
        20,

      paddingHorizontal:
        14,
    },


    generateButtonText: {
      color:
        appearance.background,

      fontSize:
        15,

      fontWeight:
        "800",

      textAlign:
        "center",
    },


    generatingRow: {
      flexDirection:
        "row",

      alignItems:
        "center",

      gap:
        10,
    },


    pdfReadyCard: {
      backgroundColor:
        appearance.surface,

      borderWidth:
        1,

      borderColor:
        "#3A7651",

      borderRadius:
        14,

      padding:
        15,

      marginTop:
        14,
    },


    pdfReadyTitle: {
      color:
        appearance.cream,

      fontSize:
        14,

      fontWeight:
        "800",
    },


    pdfReadyDescription: {
      color:
        appearance.muted,

      fontSize:
        12,

      lineHeight:
        18,

      marginTop:
        4,
    },


    shareButton: {
      height:
        52,

      borderWidth:
        1,

      borderColor:
        appearance.gold,

      borderRadius:
        14,

      alignItems:
        "center",

      justifyContent:
        "center",

      marginTop:
        11,
    },


    shareText: {
      color:
        appearance.gold,

      fontSize:
        15,

      fontWeight:
        "800",
    },


    footerHint: {
      color:
        "#73827A",

      textAlign:
        "center",

      fontSize:
        11,

      lineHeight:
        17,

      marginTop:
        13,

      paddingHorizontal:
        8,
    },
  });
