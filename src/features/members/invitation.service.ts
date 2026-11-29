import { collection, doc, getDocs, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { auth, db } from "@/src/config/firebase";
import { getCafeBranches } from "@/src/features/branches/branch.service";
import type { BusinessInvitation } from "./invitation.types";

export interface CreateInvitationInput {
  businessId: string;
  name: string;
  email: string;
  role: "manager" | "staff";
  createdBy: string;
}

function mapInvitation(id: string, data: Record<string, unknown>): BusinessInvitation {
  if (typeof data.businessId !== "string" || typeof data.name !== "string" || typeof data.email !== "string"
    || !["manager", "staff"].includes(String(data.role)) || !["pending", "accepted", "cancelled"].includes(String(data.status))
    || typeof data.createdBy !== "string") throw new Error("Invitation data is invalid.");
  return { id, businessId: data.businessId, name: data.name, email: data.email,
    role: data.role as BusinessInvitation["role"], status: data.status as BusinessInvitation["status"],
    createdBy: data.createdBy, acceptedBy: typeof data.acceptedBy === "string" ? data.acceptedBy : null };
}

export async function getPendingBusinessInvitations(businessId: string): Promise<BusinessInvitation[]> {
  const snapshot = await getDocs(query(collection(db, "businesses", businessId, "invitations"), where("status", "==", "pending")));
  return snapshot.docs.map(entry => mapInvitation(entry.id, entry.data())).sort((a, b) => a.name.localeCompare(b.name));
}

export async function createBusinessInvitation(input: CreateInvitationInput): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== input.createdBy) throw new Error("Sign in as the owner before inviting an employee.");
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || name.length > 100) throw new Error("Enter an employee name of up to 100 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Enter a valid employee email.");
  if (!["manager", "staff"].includes(input.role)) throw new Error("Choose manager or staff.");
  const members = await getDocs(query(collection(db, "businesses", input.businessId, "members"), where("email", "==", email)));
  if (!members.empty) throw new Error("This employee already belongs to the branch. Edit their existing employee profile instead.");
  // Check legacy random-ID invitations before writing a deterministic ID.
  if (await findPendingInvitation(input.businessId, email)) throw new Error("A pending invitation already exists. Share it from Pending invitations.");
  const reference = doc(db, "businesses", input.businessId, "invitations", encodeURIComponent(email));
  await runTransaction(db, async transaction => {
    const previous = await transaction.get(reference);
    if (previous.exists() && previous.data().status !== "cancelled") throw new Error("An invitation already exists for this email. Refresh the employee list.");
    transaction.set(reference, {
      businessId: input.businessId, name, email, role: input.role, status: "pending",
      createdBy: input.createdBy, createdAt: serverTimestamp(), acceptedBy: null, acceptedAt: null,
    });
  });
}

export async function findPendingInvitation(businessId: string, email: string): Promise<BusinessInvitation | null> {
  const snapshot = await getDocs(query(collection(db, "businesses", businessId, "invitations"),
    where("email", "==", email.trim().toLowerCase()), where("status", "==", "pending")));
  const first = [...snapshot.docs].sort((a, b) =>
    (b.get("createdAt")?.toMillis?.() ?? 0) - (a.get("createdAt")?.toMillis?.() ?? 0)
  )[0];
  return first ? mapInvitation(first.id, first.data()) : null;
}

export async function findPendingInvitationAcrossBranches(email: string): Promise<BusinessInvitation | null> {
  // Query known active branches rather than a collection group, which requires
  // different rules/indexes and could include unrelated invitation collections.
  const branches = await getCafeBranches();
  const invitations = await Promise.all(branches.map(branch => findPendingInvitation(branch.businessId, email)));
  return invitations.find(Boolean) ?? null;
}

export async function cancelBusinessInvitation(businessId: string, invitationId: string): Promise<void> {
  const reference = doc(db, "businesses", businessId, "invitations", invitationId);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists() || snapshot.data().status !== "pending") throw new Error("This invitation is no longer pending. Refresh the list.");
    transaction.update(reference, { status: "cancelled" });
  });
}

export async function claimBusinessInvitation(businessId: string, invitationId: string, uid: string, authenticatedEmail: string): Promise<void> {
  if (auth.currentUser?.uid !== uid || !auth.currentUser.emailVerified) throw new Error("Verify your email before activating employee access.");
  if (auth.currentUser.email?.trim().toLowerCase() !== authenticatedEmail.trim().toLowerCase()) throw new Error("This invitation belongs to another account or branch.");
  const invitationReference = doc(db, "businesses", businessId, "invitations", invitationId);
  const memberReference = doc(db, "businesses", businessId, "members", uid);
  await runTransaction(db, async transaction => {
    const invitationSnapshot = await transaction.get(invitationReference);
    const memberSnapshot = await transaction.get(memberReference);
    if (!invitationSnapshot.exists()) throw new Error("Invitation no longer exists.");
    const invitation = mapInvitation(invitationSnapshot.id, invitationSnapshot.data());
    const email = authenticatedEmail.trim().toLowerCase();
    if (invitation.businessId !== businessId || invitation.email.toLowerCase() !== email) throw new Error("This invitation belongs to another account or branch.");
    if (memberSnapshot.exists()) {
      if (invitation.status === "accepted" && invitation.acceptedBy === uid && memberSnapshot.data().invitationId === invitationId) return;
      throw new Error("A staff profile already exists for this account. Contact the owner to update it.");
    }
    if (invitation.status !== "pending") throw new Error("This invitation is no longer pending.");
    transaction.set(memberReference, {
      uid, businessId, invitationId, name: invitation.name, email, role: invitation.role, active: true,
      createdBy: invitation.createdBy, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    transaction.update(invitationReference, { status: "accepted", acceptedBy: uid, acceptedAt: serverTimestamp() });
  });
}
