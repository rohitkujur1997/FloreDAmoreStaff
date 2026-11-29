import type {
  Timestamp,
} from "firebase/firestore";

export type CouponBatchStatus =
  | "generating"
  | "completed"
  | "failed";

export interface CouponBatch {
  id: string;

  businessId: string;

  campaignId: string;
  campaignName: string;

  quantity: number;
  generatedCount: number;

  status: CouponBatchStatus;

  createdBy: string;

  createdAt: Timestamp | null;
  completedAt: Timestamp | null;
}

export interface GenerateCouponBatchInput {
  businessId: string;

  campaignId: string;

  quantity: number;

  createdBy: string;
}