import { SHARED_CATALOG_ID } from "@/src/constants/business";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import {
  db,
} from "@/src/config/firebase";

import {
  mapCampaignDocument,
} from "@/src/features/campaigns/campaign.utils";

import {
  generateCouponIdentities,
  type GeneratedCouponIdentity,
} from "./coupon-generator";

import {
  BUSINESS_MAPS_URL,
} from "@/src/constants/business";

import type {
  GenerateCouponBatchInput,
} from "./coupon-batch.types";


const MAX_COUPONS_PER_WRITE_BATCH =
  400;


/*
 * =====================================================
 * CUSTOMER APP URL
 * =====================================================
 */

function getCustomerAppUrl(): string {

  const baseUrl =
    process.env
      .EXPO_PUBLIC_CUSTOMER_APP_URL;


  if (!baseUrl) {

    throw new Error(
      "Customer website URL is missing. Add EXPO_PUBLIC_CUSTOMER_APP_URL to .env."
    );
  }


  return baseUrl.replace(
    /\/+$/,
    ""
  );
}


/*
 * =====================================================
 * QR VALUE
 * =====================================================
 */

function buildQrValue(
  couponToken: string
): string {

  return `${getCustomerAppUrl()}/c/${encodeURIComponent(
    couponToken
  )}`;
}


/*
 * =====================================================
 * SPLIT ARRAY INTO WRITE-BATCH CHUNKS
 * =====================================================
 */

function splitIntoChunks<T>(
  items: T[],
  size: number
): T[][] {

  const chunks: T[][] =
    [];


  for (
    let index = 0;
    index < items.length;
    index += size
  ) {

    chunks.push(
      items.slice(
        index,
        index + size
      )
    );
  }


  return chunks;
}


/*
 * =====================================================
 * RESULT TYPES
 * =====================================================
 */

export interface GenerateCouponBatchResult {

  batchId: string;

  coupons:
    GeneratedCouponIdentity[];

  tokens: string[];
}


export interface DeleteCouponBatchResult {

  batchId: string;

  deletedCouponCount:
    number;
}


/*
 * =====================================================
 * GENERATE COUPON BATCH
 * =====================================================
 */

export async function generateCouponBatch(
  input: GenerateCouponBatchInput,

  onProgress?: (
    generated: number,
    total: number
  ) => void
): Promise<GenerateCouponBatchResult> {


  input = { ...input, businessId: SHARED_CATALOG_ID };

  /*
   * =====================================================
   * INPUT VALIDATION
   * =====================================================
   */

  if (
    !Number.isInteger(
      input.quantity
    )
    ||
    input.quantity <= 0
  ) {

    throw new Error(
      "Coupon quantity must be greater than 0."
    );
  }


  if (
    input.quantity > 1000
  ) {

    throw new Error(
      "You can generate a maximum of 1000 coupons at a time."
    );
  }


  if (
    !input.businessId
  ) {

    throw new Error(
      "Business information is unavailable."
    );
  }


  if (
    !input.campaignId
  ) {

    throw new Error(
      "Campaign is required."
    );
  }


  if (
    !input.createdBy
  ) {

    throw new Error(
      "Creator information is unavailable."
    );
  }


  /*
   * =====================================================
   * LOAD CAMPAIGN
   * =====================================================
   */

  const campaignReference =
    doc(
      db,
      "businesses",
      input.businessId,
      "campaigns",
      input.campaignId
    );


  const campaignSnapshot =
    await getDoc(
      campaignReference
    );


  if (
    !campaignSnapshot.exists()
  ) {

    throw new Error(
      "Campaign not found."
    );
  }


  const campaign =
    mapCampaignDocument(
      campaignSnapshot.id,
      campaignSnapshot.data()
    );


  if (campaign.audience !== "private") throw new Error("Only Coupons can be used to generate coupons. Offers are public.");

  /*
   * =====================================================
   * CAMPAIGN OWNERSHIP
   * =====================================================
   */

  if (
    campaign.businessId !==
    input.businessId
  ) {

    throw new Error(
      "This campaign belongs to another business."
    );
  }


  /*
   * =====================================================
   * CAMPAIGN STATUS
   * =====================================================
   */

  if (
    campaign.status !==
    "active"
  ) {

    throw new Error(
      "Only active campaigns can generate coupons."
    );
  }


  /*
   * =====================================================
   * CAMPAIGN DATE VALIDATION
   * =====================================================
   */

  const now =
    Date.now();


  if (
    campaign.validFrom
      .toMillis() >
    now
  ) {

    throw new Error(
      "This campaign has not started yet."
    );
  }


  if (
    campaign.validUntil
      .toMillis() <
    now
  ) {

    throw new Error(
      "This campaign has already ended."
    );
  }


  /*
   * =====================================================
   * CREATE BATCH RECORD
   * =====================================================
   */

  const batchReference =
    doc(
      collection(
        db,
        "businesses",
        input.businessId,
        "batches"
      )
    );


  const batchId =
    batchReference.id;


  await setDoc(
    batchReference,
    {

      businessId:
        input.businessId,

      campaignId:
        campaign.id,

      campaignName:
        campaign.name,

      quantity:
        input.quantity,

      generatedCount:
        0,

      status:
        "generating",

      createdBy:
        input.createdBy,

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp(),

      completedAt:
        null,
    }
  );


  /*
   * =====================================================
   * GENERATE UNIQUE IDENTITIES
   * =====================================================
   */

  const couponIdentities =
    generateCouponIdentities(
      input.quantity
    );


  const couponChunks =
    splitIntoChunks(
      couponIdentities,
      MAX_COUPONS_PER_WRITE_BATCH
    );


  let generatedCount =
    0;


  try {

    /*
     * ===================================================
     * WRITE COUPONS IN CHUNKS
     * ===================================================
     */

    for (
      const chunk
      of couponChunks
    ) {

      const firestoreBatch =
        writeBatch(
          db
        );


      for (
        const couponIdentity
        of chunk
      ) {

        const {
          token,
          displayCode,
        } =
          couponIdentity;


        const couponReference =
          doc(
            db,
            "coupons",
            token
          );


        /*
         * ===============================================
         * COUPON SNAPSHOT
         * ===============================================
         *
         * Important:
         *
         * The campaign values are copied into the coupon.
         *
         * If the campaign is edited later, already-created
         * coupons do not unexpectedly change.
         * ===============================================
         */

        firestoreBatch.set(
          couponReference,
          {

            /*
             * ===========================================
             * OWNERSHIP / SOURCE
             * ===========================================
             */

            businessId:
              input.businessId,

            campaignId:
              campaign.id,

            batchId,

            /*
             * Flyer coupons are not assigned to a
             * customer account.
             */

            customerId:
              null,

            source:
              "flyer",


            /*
             * ===========================================
             * OFFER SNAPSHOT
             * ===========================================
             */

            offerLabel:
              campaign.offerTitle,

            minimumOrderAmount:
              campaign.minimumOrder,

            terms:
              campaign.offerDescription,

            mapsUrl:
              BUSINESS_MAPS_URL,

            discountType:
              campaign.discountType,

            discountValue:
              campaign.discountValue,


            /*
             * ===========================================
             * REDEMPTION
             * ===========================================
             */

            maximumRedemptions:
              1,

            redemptionCount:
              0,

            status:
              "active",

            redeemedAt:
              null,

            redeemedBy:
              null,


            /*
             * ===========================================
             * VALIDITY
             * ===========================================
             */

            validFrom:
              campaign.validFrom,

            expiresAt:
              campaign.validUntil,


            /*
             * ===========================================
             * IDENTIFICATION
             * ===========================================
             */

            displayCode,

            qrValue:
              buildQrValue(
                token
              ),


            /*
             * ===========================================
             * AUDIT
             * ===========================================
             */

            createdBy:
              input.createdBy,

            createdAt:
              serverTimestamp(),

            updatedAt:
              serverTimestamp(),
          }
        );
      }


      /*
       * =================================================
       * COMMIT CURRENT CHUNK
       * =================================================
       */

      await firestoreBatch
        .commit();


      generatedCount +=
        chunk.length;


      /*
       * =================================================
       * UPDATE BATCH PROGRESS
       * =================================================
       */

      await updateDoc(
        batchReference,
        {

          generatedCount,

          updatedAt:
            serverTimestamp(),
        }
      );


      /*
       * =================================================
       * UI PROGRESS
       * =================================================
       */

      onProgress?.(
        generatedCount,
        input.quantity
      );
    }


    /*
     * ===================================================
     * GENERATION COMPLETE
     * ===================================================
     */

    await updateDoc(
      batchReference,
      {

        generatedCount:
          input.quantity,

        status:
          "completed",

        completedAt:
          serverTimestamp(),

        updatedAt:
          serverTimestamp(),
      }
    );


    return {

      batchId,

      coupons:
        couponIdentities,

      tokens:
        couponIdentities.map(
          (
            coupon
          ) =>
            coupon.token
        ),
    };

  } catch (
    error
  ) {

    /*
     * ===================================================
     * MARK BATCH FAILED
     * ===================================================
     */

    try {

      await updateDoc(
        batchReference,
        {

          generatedCount,

          status:
            "failed",

          updatedAt:
            serverTimestamp(),
        }
      );

    } catch (
      batchUpdateError
    ) {

      console.error(
        "Unable to mark coupon batch as failed:",
        batchUpdateError
      );
    }


    throw error;
  }
}


/*
 * =====================================================
 * DELETE COUPON BATCH
 * =====================================================
 */

export async function deleteCouponBatch(
  businessId: string,
  batchId: string
): Promise<DeleteCouponBatchResult> {
  businessId = SHARED_CATALOG_ID;


  /*
   * =====================================================
   * INPUT VALIDATION
   * =====================================================
   */

  if (
    !businessId
  ) {

    throw new Error(
      "Business information is unavailable."
    );
  }


  if (
    !batchId
  ) {

    throw new Error(
      "Coupon batch is required."
    );
  }


  /*
   * =====================================================
   * 1. LOAD BATCH
   * =====================================================
   */

  const batchReference =
    doc(
      db,
      "businesses",
      businessId,
      "batches",
      batchId
    );


  const batchSnapshot =
    await getDoc(
      batchReference
    );


  if (
    !batchSnapshot.exists()
  ) {

    throw new Error(
      "Coupon batch not found."
    );
  }


  const batchData =
    batchSnapshot.data();


  if (
    batchData.businessId !==
    businessId
  ) {

    throw new Error(
      "This batch does not belong to this business."
    );
  }


  /*
   * =====================================================
   * 2. LOAD COUPONS
   * =====================================================
   */

  const couponsReference =
    collection(
      db,
      "coupons"
    );


  const couponsQuery =
    query(
      couponsReference,

      where(
        "businessId",
        "==",
        businessId
      ),

      where(
        "batchId",
        "==",
        batchId
      )
    );


  const couponsSnapshot =
    await getDocs(
      couponsQuery
    );


  /*
   * =====================================================
   * 3. PROTECT USED COUPONS
   * =====================================================
   */

  const hasUsedCoupon =
    couponsSnapshot.docs.some(
      (
        couponDocument
      ) => {

        const data =
          couponDocument.data();


        return (

          data.status ===
            "redeemed"

          ||

          (
            typeof data.redemptionCount ===
              "number"

            &&

            data.redemptionCount >
              0
          )
        );
      }
    );


  if (
    hasUsedCoupon
  ) {

    throw new Error(
      "This batch cannot be deleted because one or more coupons have already been redeemed."
    );
  }


  /*
   * =====================================================
   * 4. DELETE UNUSED COUPONS
   * =====================================================
   */

  let deletedCouponCount =
    0;


  /*
   * We deliberately keep individual deletes here.
   *
   * Your Firestore rules validate each coupon deletion,
   * and batches can contain up to 1000 coupons.
   */

  for (
    const couponDocument
    of couponsSnapshot.docs
  ) {

    await deleteDoc(
      couponDocument.ref
    );


    deletedCouponCount +=
      1;
  }


  /*
   * =====================================================
   * 5. DELETE BATCH LAST
   * =====================================================
   */

  await deleteDoc(
    batchReference
  );


  return {

    batchId,

    deletedCouponCount,
  };
}