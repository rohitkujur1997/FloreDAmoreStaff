export type InvitationStatus =
  | "pending"
  | "accepted"
  | "cancelled";

export interface BusinessInvitation {
  id: string;

  businessId: string;

  name: string;

  email: string;

  role:
    | "manager"
    | "staff";

  status: InvitationStatus;

  createdBy: string;

  acceptedBy:
    | string
    | null;
}