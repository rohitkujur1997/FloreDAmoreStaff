import { collection, doc, getDocFromServer, getDocs, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import { auth, db } from '@/src/config/firebase';
export const ACCOUNT_PAUSED_MESSAGE = 'Your app access is paused because you requested account deletion. Contact the organization owner within 30 days to restore access. After that, the owner handles permanent deletion manually.';
export const RECOVERY_PERIOD_MS = 30 * 86400000;
export type AccountKind = "staff" | "customer";
const requestCollection = (kind: AccountKind) => kind === "customer" ? "customerAccountDeletions" : "staffAccountDeletions";
export interface PendingAccountDeletion { kind: AccountKind; uid: string; email: string; status: string; deleteAt: number; }
export async function isAccountPaused(uid: string): Promise<boolean | null> {
  let unknown = false;
  for (const kind of ['staff', 'customer'] as const) {
    try {
      const snapshot = await getDocFromServer(doc(db, requestCollection(kind), uid));
      if (snapshot.exists() && snapshot.data().status !== 'restored') return true;
    } catch (error) {
      // Compatibility for older rules; ordinary membership reads still enforce
      // server permissions, including account pauses.
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied') unknown = true;
      else throw error;
    }
  }
  return unknown ? null : false;
}
export async function requestAccountDeletion(businessId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Sign in before requesting account deletion.');
  const reference = doc(db, 'staffAccountDeletions', user.uid);
  await runTransaction(db, async transaction => {
    const previous = await transaction.get(reference);
    if (previous.exists() && previous.data().status === 'pending') return;
    transaction.set(reference, {
      uid: user.uid, businessId, email: user.email!.trim().toLowerCase(),
      status: 'pending', requestedAt: serverTimestamp(), restoredAt: null, restoredBy: null,
    });
  });
}
export async function listAccountDeletions(): Promise<PendingAccountDeletion[]> {
  const groups = await Promise.all((['staff', 'customer'] as const).map(async kind => {
    const snapshot = await getDocs(query(collection(db, requestCollection(kind)), where('status', '==', 'pending'))).catch(error => {
      // Existing deployments may not include customer request rules yet. Keep
      // the already-live staff recovery list working during that rollout.
      if (kind === 'customer' && error?.code === 'permission-denied') return { docs: [] };
      throw error;
    });
    return snapshot.docs.map(entry => ({ kind, uid: entry.id,
      email: entry.data().email || entry.data().phone || entry.id, status: entry.data().status,
      deleteAt: entry.data().requestedAt.toMillis() + RECOVERY_PERIOD_MS,
    }));
  }));
  return groups.flat().sort((a, b) => a.deleteAt - b.deleteAt);
}
export async function restoreAccount(uid: string, kind: AccountKind = "staff"): Promise<void> {
  const owner = auth.currentUser;
  if (!owner) throw new Error('Sign in as the organization owner.');
  await runTransaction(db, async transaction => {
    const reference = doc(db, requestCollection(kind), uid);
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists() || snapshot.data().status !== 'pending') throw new Error('This request is no longer pending. Refresh the list.');
    // The server independently enforces the deadline using request.time.
    transaction.update(reference, { status: 'restored', restoredAt: serverTimestamp(), restoredBy: owner.uid });
  });
}
