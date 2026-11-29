import type { ServiceError } from "@/src/utils/service-error";
import type { Permission } from "@/src/constants/permissions";
import type { UserRole } from "@/src/constants/roles";

import type { BusinessMember } from "./member.types";

export interface RoleContextValue {
  member: BusinessMember | null;
  role: UserRole | null;
  businessId: string | null;

  isLoadingMember: boolean;
  memberError: string | null;
  serviceError: ServiceError | null;

  hasPermission: (permission: Permission) => boolean;
  refreshMember: () => Promise<void>;
}