import { getBusinessMembers } from "./member.service";
import { getPendingBusinessInvitations } from "./invitation.service";
import type { BusinessInvitation } from "./invitation.types";

export async function getTeamDirectory(businessId: string, canManageMembers: boolean) {
  const [members, invitations] = await Promise.all([
    getBusinessMembers(businessId),
    canManageMembers ? getPendingBusinessInvitations(businessId) : Promise.resolve<BusinessInvitation[]>([]),
  ]);
  return { members, invitations };
}
