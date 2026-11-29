import type {
    Timestamp,
} from "firebase/firestore";

export type CouponDiscountType =
  | "percentage"
  | "flat";

export interface PosCouponDocument {
  token: string;

  businessId: string;

  campaignId: string;

  displayCode: string;

  offerLabel: string;

  minimumOrderAmount: number;

  status: string;

  redemptionCount: number;

  maximumRedemptions: number;

  validFrom: Timestamp;

  expiresAt: Timestamp;
}

export interface PosCouponCampaign {
  discountType:
    CouponDiscountType;

  discountValue:
    number;

  minimumOrder:
    number;

  offerTitle:
    string;
}

export interface AppliedOrderCoupon {
  /** Saved before discount so removal restores the exact original total. */
  originalTaxTotal?: number;
  token: string;

  campaignId: string;

  displayCode: string;

  offerLabel: string;

  discountType:
    CouponDiscountType;

  discountValue:
    number;

  discountAmount:
    number;
}

export interface CouponValidationResult {
  coupon:
    PosCouponDocument;

  campaign:
    PosCouponCampaign;

  appliedCoupon:
    AppliedOrderCoupon;

  discountAmount:
    number;

  grandTotal:
    number;
}