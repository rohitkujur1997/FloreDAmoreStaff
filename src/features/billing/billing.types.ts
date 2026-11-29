import type {
    Timestamp,
} from "firebase/firestore";

export type PaymentMethod =
  | "cash"
  | "upi"
  | "card";

export interface PosPayment {
  id: string;

  businessId: string;

  orderId: string;

  orderNumber: number;

  amount: number;

  method: PaymentMethod;

  receivedBy: string;

  createdAt: Timestamp | null;
}