import type {
  Timestamp,
} from "firebase/firestore";


export type CampaignStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "ended"
  | "cancelled";


export type DiscountType =
  | "percentage"
  | "flat";


export type CampaignAudience =
  | "public"
  | "private";


export interface Campaign {

  id: string;

  businessId: string;

  name: string;

  offerTitle: string;

  offerDescription: string;

  audience: CampaignAudience;

  discountType: DiscountType;

  discountValue: number;

  minimumOrder: number;

  validFrom: Timestamp;

  validUntil: Timestamp;

  status: CampaignStatus;

  createdBy: string;

  createdAt: Timestamp | null;

  updatedAt: Timestamp | null;
}


export interface CreateCampaignInput {

  businessId: string;

  name: string;

  offerTitle: string;

  offerDescription: string;

  audience: CampaignAudience;

  discountType: DiscountType;

  discountValue: number;

  minimumOrder: number;

  validFrom: Date;

  validUntil: Date;

  createdBy: string;
}