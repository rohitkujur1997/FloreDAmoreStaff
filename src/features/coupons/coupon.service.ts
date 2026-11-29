import { couponMatchesBranch, SHARED_CATALOG_ID } from "@/src/constants/business";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";

import {
  db,
} from "@/src/config/firebase";

import type {
  BusinessMember,
} from "@/src/features/members/member.types";

import type {
  Coupon,
} from "./coupon.types";

import {
  mapCouponDocument,
} from "./coupon.utils";


/*
 * =====================================================
 * GET COUPON BY TOKEN
 * =====================================================
 */

export async function getCouponByToken(
  couponToken: string
): Promise<Coupon | null> {

  const token =
    couponToken.trim();


  if (!token) {

    throw new Error(
      "Coupon token is required."
    );
  }


  const couponReference =
    doc(
      db,
      "coupons",
      token
    );


  const couponSnapshot =
    await getDoc(
      couponReference
    );


  if (
    !couponSnapshot.exists()
  ) {

    return null;
  }


  return mapCouponDocument(
    couponSnapshot.id,
    couponSnapshot.data()
  );
}


/*
 * =====================================================
 * GET COUPON BY DISPLAY CODE
 * =====================================================
 */

export async function getCouponByDisplayCode(
  displayCode: string,
  businessId: string
): Promise<Coupon | null> {

  const code =
    displayCode
      .trim()
      .replace(/\s+/g, "")
      .toUpperCase();


  if (!code) {

    throw new Error(
      "Coupon code is required."
    );
  }


  if (!businessId) {

    throw new Error(
      "Business information is unavailable."
    );
  }


  const couponsReference =
    collection(
      db,
      "coupons"
    );


  const couponQuery =
    query(
      couponsReference,

      where(
        "businessId",
        "in",
        [...new Set([businessId, SHARED_CATALOG_ID])]
      ),

      where(
        "displayCode",
        "==",
        code
      ),

      limit(1)
    );


  const couponSnapshot =
    await getDocs(
      couponQuery
    );


  if (
    couponSnapshot.empty
  ) {

    return null;
  }


  const couponDocument =
    couponSnapshot.docs[0];


  return mapCouponDocument(
    couponDocument.id,
    couponDocument.data()
  );
}


/*
 * =====================================================
 * REDEEM COUPON INPUT
 * =====================================================
 */

interface RedeemCouponInput {

  couponToken: string;

  businessId: string;

  member: BusinessMember;
}


/*
 * =====================================================
 * REDEEM COUPON
 * =====================================================
 */

export async function redeemCoupon({
  couponToken,
  businessId,
  member,
}: RedeemCouponInput): Promise<void> {

  const token =
    couponToken.trim();


  /*
   * =====================================================
   * BASIC INPUT VALIDATION
   * =====================================================
   */

  if (!token) {

    throw new Error(
      "Coupon token is required."
    );
  }


  if (!businessId) {

    throw new Error(
      "Business information is unavailable."
    );
  }


  if (!member.active) {

    throw new Error(
      "Your staff account is disabled."
    );
  }


  if (
    member.businessId !==
    businessId
  ) {

    throw new Error(
      "Your account does not belong to this business."
    );
  }


  /*
   * =====================================================
   * REFERENCES
   * =====================================================
   */

  const couponReference =
    doc(
      db,
      "coupons",
      token
    );


  const redemptionReference =
    doc(
      db,
      "businesses",
      businessId,
      "redemptions",
      token
    );


  /*
   * =====================================================
   * TRANSACTION
   * =====================================================
   */

  await runTransaction(
    db,

    async (
      transaction
    ) => {

      /*
       * =================================================
       * READS
       * =================================================
       */

      const couponSnapshot =
        await transaction.get(
          couponReference
        );


      const redemptionSnapshot =
        await transaction.get(
          redemptionReference
        );


      /*
       * =================================================
       * EXISTENCE VALIDATION
       * =================================================
       */

      if (
        !couponSnapshot.exists()
      ) {

        throw new Error(
          "This coupon does not exist."
        );
      }


      if (
        redemptionSnapshot.exists()
      ) {

        throw new Error(
          "This coupon has already been redeemed."
        );
      }


      const coupon =
        mapCouponDocument(
          couponSnapshot.id,
          couponSnapshot.data()
        );


      /*
       * =================================================
       * BUSINESS VALIDATION
       * =================================================
       */

      if (
        !coupon.businessId
      ) {

        throw new Error(
          "This coupon is missing business information."
        );
      }


      if (
        !couponMatchesBranch(coupon.businessId, businessId)
      ) {

        throw new Error(
          "This coupon belongs to another business."
        );
      }


      /*
       * =================================================
       * STATUS VALIDATION
       * =================================================
       */

      if (
        coupon.status ===
        "redeemed"
      ) {

        throw new Error(
          "This coupon has already been redeemed."
        );
      }


      if (
        coupon.redemptionCount >=
        coupon.maximumRedemptions
      ) {

        throw new Error(
          "This coupon has already reached its redemption limit."
        );
      }


      if (
        coupon.status ===
        "disabled"
      ) {

        throw new Error(
          "This coupon has been disabled."
        );
      }


      if (
        coupon.status !==
        "active"
      ) {

        throw new Error(
          "This coupon is not active."
        );
      }


      /*
       * =================================================
       * DATE VALIDATION
       * =================================================
       */

      const now =
        Date.now();


      if (
        coupon.validFrom &&
        coupon.validFrom.toMillis() >
          now
      ) {

        throw new Error(
          "This coupon is not active yet."
        );
      }


      if (
        coupon.expiresAt &&
        coupon.expiresAt.toMillis() <
          now
      ) {

        throw new Error(
          "This coupon has expired."
        );
      }


      /*
       * =================================================
       * NEW REDEMPTION COUNT
       * =================================================
       */

      const nextRedemptionCount =
        coupon.redemptionCount + 1;


      /*
       * =================================================
       * WRITE #1 — UPDATE COUPON
       * =================================================
       */

      transaction.update(
        couponReference,
        {

          redemptionCount:
            nextRedemptionCount,

          status:
            "redeemed",

          redeemedBusinessId: businessId,

          redeemedBy:
            member.uid,

          redeemedAt:
            serverTimestamp(),

          updatedAt:
            serverTimestamp(),
        }
      );


      /*
       * =================================================
       * WRITE #2 — REDEMPTION AUDIT
       * =================================================
       */

      transaction.set(
        redemptionReference,
        {

          couponToken:
            token,

          businessId,

          campaignId:
            coupon.campaignId,

          batchId:
            coupon.batchId,

          displayCode:
            coupon.displayCode,

          offerLabel:
            coupon.offerLabel,

          minimumOrderAmount:
            coupon.minimumOrderAmount,

          redeemedBy:
            member.uid,

          redeemedAt:
            serverTimestamp(),

          createdAt:
            serverTimestamp(),

          source:
            "staff_app",
        }
      );
    }
  );
}