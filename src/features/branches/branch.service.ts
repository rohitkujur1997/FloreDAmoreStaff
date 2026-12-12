import { cachedRead } from "@/src/features/offline/local-data";
import { collection, doc, getDocFromServer, getDocsFromServer, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/src/config/firebase";
import { BUSINESS_ID } from "@/src/constants/business";
import type { CafeBranch } from "./branch.types";

const ORGANIZATION_ID = BUSINESS_ID;

function branchFromData(id: string, data: Record<string, unknown>): CafeBranch {
  return { id, businessId: typeof data.businessId === "string" ? data.businessId : id, name: typeof data.name === "string" ? data.name : id, address: typeof data.address === "string" ? data.address : null, active: data.active !== false, createdAt: (data.createdAt as CafeBranch["createdAt"]) ?? null };
}

export async function getCafeBranches(): Promise<CafeBranch[]> {
  const branches = await cachedRead("branches", async () => {
    const snapshot = await getDocsFromServer(collection(db, "organizations", ORGANIZATION_ID, "branches"));
    return snapshot.docs.map(item => branchFromData(item.id, item.data()));
  });
  // Keep the original testing café reachable in staff builds, even if hidden
  // or inactive in the customer branch directory. Membership still gates access.
  const primary = branches.find(branch => branch.businessId === BUSINESS_ID);
  return [{ id: BUSINESS_ID, businessId: BUSINESS_ID, name: "Flore D'Amore", address: primary?.address ?? null, active: true, createdAt: primary?.createdAt ?? null }, ...branches.filter(branch => branch.businessId !== BUSINESS_ID && branch.active)]
    .sort((a, b) => a.businessId === BUSINESS_ID ? -1 : b.businessId === BUSINESS_ID ? 1 : a.name.localeCompare(b.name));
}

export async function createCafeBranch(input: { id: string; name: string; address?: string; ownerId: string; ownerName: string; ownerEmail: string }): Promise<void> {
  const id = input.id.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const name = input.name.trim();
  if (!id || !name) throw new Error("Enter a branch name.");
  await setDoc(doc(db, "organizations", ORGANIZATION_ID, "branches", id), { id, businessId: id, name, address: input.address?.trim() || null, active: true, createdBy: input.ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await setDoc(doc(db, "businesses", id, "members", input.ownerId), { uid: input.ownerId, businessId: id, name: input.ownerName, email: input.ownerEmail, role: "owner", active: true, createdBy: input.ownerId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

// Resolve the recorded order branch, including archived branches, without using current selection.
export async function getReceiptBranchName(businessId: string): Promise<string> {
  if (businessId === BUSINESS_ID) return "Flore D'Amore (Test branch)";
  const name = await cachedRead(`receipt-branch/${businessId}`, async () => {
    const snapshot = await getDocFromServer(doc(db, "organizations", ORGANIZATION_ID, "branches", businessId));
    return snapshot.data()?.name ?? null;
  }).catch(async () => (await getCafeBranches()).find(branch => branch.businessId === businessId)?.name);
  return typeof name === "string" && name.trim() ? name.trim() : businessId;
}
