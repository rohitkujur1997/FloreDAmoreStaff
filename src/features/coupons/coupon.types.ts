import type {
  Timestamp,
} from "firebase/firestore";


export type CouponStatus =
  | "active"
  | "redeemed"
  | "disabled";


export interface Coupon {
  /*
   * Firestore document ID / private coupon token.
   */
  token: string;


  /*
   * Ownership.
   */
  businessId: string;
  customerId?: string | null;

  campaignId: string | null;

  batchId: string | null;


  /*
   * Customer-facing offer.
   */
  offerLabel: string;

  minimumOrderAmount: number;

  terms: string;

  mapsUrl: string;

  displayCode: string;


  /*
   * Redemption.
   */
  maximumRedemptions: number;

  redemptionCount: number;

  status: CouponStatus;


  /*
   * Dates.
   */
  validFrom: Timestamp | null;

  expiresAt: Timestamp | null;

  redeemedAt: Timestamp | null;

  redeemedBy: string | null;


  /*
   * QR.
   */
  qrValue: string | null;
}