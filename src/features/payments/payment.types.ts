import type {
    Timestamp,
} from "firebase/firestore";


export type PaymentMethod =
  | "cash"
  | "upi"
  | "card";


export interface CafePayment {
  id: string;

  businessId: string;

  orderId: string;

  amount: number;

  method:
    PaymentMethod;

  collectedBy:
    string;

  createdAt:
    Timestamp | null;
}