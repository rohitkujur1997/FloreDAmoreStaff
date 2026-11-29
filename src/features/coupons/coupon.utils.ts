import {
  Timestamp,
  type DocumentData,
} from "firebase/firestore";

import type {
  Coupon,
  CouponStatus,
} from "./coupon.types";


function mapTimestamp(
  value: unknown
): Timestamp | null {

  return value instanceof Timestamp
    ? value
    : null;
}


function mapStatus(
  value: unknown,
  redemptionCount: number,
  maximumRedemptions: number
): CouponStatus {

  /*
   * =====================================================
   * REDEMPTION COUNT IS SOURCE OF TRUTH
   * =====================================================
   */

  if (
    maximumRedemptions > 0 &&
    redemptionCount >=
      maximumRedemptions
  ) {

    return "redeemed";
  }


  /*
   * =====================================================
   * CURRENT STATUSES
   * =====================================================
   */

  if (
    value === "redeemed"
  ) {

    return "redeemed";
  }


  if (
    value === "disabled"
  ) {

    return "disabled";
  }


  if (
    value === "active"
  ) {

    return "active";
  }


  /*
   * =====================================================
   * LEGACY EXPIRED STATUS
   * =====================================================
   *
   * Old Firestore coupons may still contain:
   *
   * status: "expired"
   *
   * We no longer store expiration as a status.
   * Expiry is calculated using expiresAt.
   *
   * Therefore old "expired" documents are mapped
   * back to active, and expiresAt decides whether
   * they are effectively expired.
   * =====================================================
   */

  if (
    value === "expired"
  ) {

    return "active";
  }


  return "active";
}


export function mapCouponDocument(
  documentId: string,
  data: DocumentData
): Coupon {

  const maximumRedemptions =
    typeof data.maximumRedemptions ===
    "number"
      ? data.maximumRedemptions
      : 1;


  const redemptionCount =
    typeof data.redemptionCount ===
    "number"
      ? data.redemptionCount
      : 0;


  return {

    /*
     * =====================================================
     * IDENTITY
     * =====================================================
     */

    customerId: typeof data.customerId === "string" ? data.customerId : null,

    token:
      documentId,


    businessId:
      typeof data.businessId ===
      "string"
        ? data.businessId
        : "",


    campaignId:
      typeof data.campaignId ===
      "string"
        ? data.campaignId
        : null,


    batchId:
      typeof data.batchId ===
      "string"
        ? data.batchId
        : null,


    /*
     * =====================================================
     * OFFER SNAPSHOT
     * =====================================================
     */

    offerLabel:
      typeof data.offerLabel ===
      "string"
        ? data.offerLabel
        : "Flore D'Amore Special Offer",


    minimumOrderAmount:
      typeof data.minimumOrderAmount ===
      "number"
        ? data.minimumOrderAmount
        : 0,


    terms:
      typeof data.terms ===
      "string"
        ? data.terms
        : "",


    mapsUrl:
      typeof data.mapsUrl ===
      "string"
        ? data.mapsUrl
        : "",


    displayCode:
      typeof data.displayCode ===
      "string"
        ? data.displayCode
        : documentId,


    /*
     * =====================================================
     * REDEMPTION
     * =====================================================
     */

    maximumRedemptions,

    redemptionCount,


    status:
      mapStatus(
        data.status,
        redemptionCount,
        maximumRedemptions
      ),


    /*
     * =====================================================
     * DATES
     * =====================================================
     */

    validFrom:
      mapTimestamp(
        data.validFrom
      ),


    expiresAt:
      mapTimestamp(
        data.expiresAt
      ),


    redeemedAt:
      mapTimestamp(
        data.redeemedAt
      ),


    redeemedBy:
      typeof data.redeemedBy ===
      "string"
        ? data.redeemedBy
        : null,


    /*
     * =====================================================
     * QR
     * =====================================================
     */

    qrValue:
      typeof data.qrValue ===
      "string"
        ? data.qrValue
        : null,
  };
}