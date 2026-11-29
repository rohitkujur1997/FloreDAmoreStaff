import type { Timestamp } from "firebase/firestore";

import type { UserRole } from "@/src/constants/roles";

export interface BusinessMember {
  uid: string;
  businessId: string;

  name: string;
  email: string;
  role: UserRole;

  active: boolean;

  createdAt: Timestamp | null;
  createdBy: string | null;
  updatedAt: Timestamp | null;
}

export interface BusinessMemberInput {
  uid: string;
  businessId: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}