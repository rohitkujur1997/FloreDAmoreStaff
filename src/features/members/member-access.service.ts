import { BUSINESS_ID } from "@/src/constants/business";
import { getBusinessMember } from "./member.service";
import type { BusinessMember } from "./member.types";

// Mirror the existing organization-owner rule without creating branch memberships.
export async function resolveBusinessMember(businessId: string, uid: string): Promise<BusinessMember | null> {
  const primary = await getBusinessMember(BUSINESS_ID, uid);
  if (businessId === BUSINESS_ID) return primary;
  if (primary?.uid === uid && primary.businessId === BUSINESS_ID && primary.active && primary.role === "owner") {
    return { ...primary, businessId };
  }
  return getBusinessMember(businessId, uid);
}
