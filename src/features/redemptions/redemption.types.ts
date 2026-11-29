import type {
    Timestamp,
} from "firebase/firestore";

export interface Redemption {
  id: string;

  couponToken: string;
  couponCode: string | null;
  orderId: string | null;
  orderNumber: number | null;
  customerId: string | null;
  businessId: string;

  campaignId: string | null;

  offerTitle: string;
  minimumOrder: number | null;

  redeemedBy: string;

  redeemedAt: Timestamp | null;
  createdAt: Timestamp | null;

  source: string;
}