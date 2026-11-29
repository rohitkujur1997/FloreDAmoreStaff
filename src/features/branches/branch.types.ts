import type { Timestamp } from "firebase/firestore";

export interface CafeBranch {
  id: string;
  businessId: string;
  name: string;
  address: string | null;
  active: boolean;
  createdAt: Timestamp | null;
}
