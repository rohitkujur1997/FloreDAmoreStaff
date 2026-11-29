import type {
    Timestamp,
} from "firebase/firestore";

export type CafeTableStatus =
  | "available"
  | "occupied"
  | "billing";

export interface CafeTable {
  id: string;

  businessId: string;

  name: string;

  number: number;

  capacity: number;

  status: CafeTableStatus;

  activeOrderId:
    string | null;

  active: boolean;

  createdAt:
    Timestamp | null;

  updatedAt:
    Timestamp | null;
}