import type { DocumentData } from "firebase/firestore";

import {
    USER_ROLES,
    type UserRole,
} from "@/src/constants/roles";

import type { BusinessMember } from "./member.types";

export function isUserRole(value: unknown): value is UserRole {
  return (
    value === USER_ROLES.OWNER ||
    value === USER_ROLES.MANAGER ||
    value === USER_ROLES.STAFF
  );
}

export function mapMemberDocument(
  data: DocumentData
): BusinessMember {
  if (
    typeof data.uid !== "string" ||
    typeof data.businessId !== "string" ||
    typeof data.name !== "string" ||
    typeof data.email !== "string" ||
    typeof data.active !== "boolean" ||
    !isUserRole(data.role)
  ) {
    throw new Error("The staff profile is invalid.");
  }

  return {
    uid: data.uid,
    businessId: data.businessId,
    name: data.name,
    email: data.email,
    role: data.role,
    active: data.active,
    createdAt: data.createdAt ?? null,
    createdBy:
      typeof data.createdBy === "string"
        ? data.createdBy
        : null,
    updatedAt: data.updatedAt ?? null,
  };
}