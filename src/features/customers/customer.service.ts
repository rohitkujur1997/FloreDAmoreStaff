import { cachedRead } from "@/src/features/offline/local-data";
import { cachePosDocuments, readPosDocument, runPosTransaction } from "@/src/features/offline/pos-store";
import { isTransient, shouldUseLocalData } from "@/src/features/offline/connectivity";
import { canEditOrderCustomer } from "../orders/order.utils";
import { SHARED_CATALOG_ID, couponMatchesBranch } from "@/src/constants/business";
import { collection, doc, getDocsFromServer, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { auth, db } from "@/src/config/firebase";
import { CUSTOMER_BILL_FIELDS, readBillCustomer, type BillCustomer, type CustomerBillField } from "./customer.types";

export async function getBillCustomers(businessId: string): Promise<BillCustomer[]> {
  const uid = auth.currentUser?.uid;
  return cachedRead(`customers/${businessId}`, async () => {
    const snapshot = await getDocsFromServer(query(collection(db, "customers"), where("businessId", "in", [...new Set([businessId, SHARED_CATALOG_ID])]), where("status", "==", "active")));
    if (uid) await cachePosDocuments(uid, snapshot.docs);
    return snapshot.docs.map(entry => readBillCustomer(entry.id, entry.data()))
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  });
}

export function subscribeBillCustomer(businessId: string, customerId: string, next: (customer: BillCustomer | null) => void, error: (error: Error) => void) {
  let active = true;
  const reference = doc(db, "customers", customerId);
  const uid = auth.currentUser?.uid;
  if (shouldUseLocalData()) {
    void getBillCustomer(businessId, customerId).then(
      value => { if (active) next(value); },
      problem => { if (active) error(problem); },
    );
  }
  const unsubscribe = onSnapshot(reference, snapshot => {
    if (snapshot.metadata.fromCache || auth.currentUser?.uid !== uid) return;
    const data = snapshot.data();
    next(data && couponMatchesBranch(data.businessId, businessId) && data.status === "active" ? readBillCustomer(snapshot.id, data) : null);
  }, problem => { if (!isTransient(problem)) error(problem); });
  return () => { active = false; unsubscribe(); };
}

// Fetch again for each receipt so a previous preview never freezes a customer's name.
export async function getBillCustomer(businessId: string, customerId: string): Promise<BillCustomer | null> {
  const data = await readPosDocument(doc(db, "customers", customerId));
  return data && couponMatchesBranch(data.businessId, businessId) && data.status === "active" ? readBillCustomer(customerId, data) : null;
}

export async function saveBillCustomer({ businessId, orderId, customerId, fields }: {
  businessId: string; orderId: string; customerId: string | null; fields: CustomerBillField[];
}) {
  if (customerId !== null && (!customerId.trim() || customerId.includes("/"))) throw new Error("Invalid customer.");
  if (fields.some(field => !CUSTOMER_BILL_FIELDS.includes(field)) || new Set(fields).size !== fields.length) throw new Error("Invalid customer display fields.");
  if (customerId && fields.length === 0) throw new Error("Select at least one customer detail to display.");
  const reference = doc(db, "businesses", businessId, "orders", orderId);
  await runPosTransaction(reference, async transaction => {
    const snapshot = await transaction.get(reference);
    const order = snapshot.data();
    if (!order || order.businessId !== businessId) throw new Error("Order not found.");
    if (!canEditOrderCustomer(order.status)) throw new Error("Customer details can only be changed before payment on an active order.");
    if (customerId) {
      const customer = (await transaction.get(doc(db, "customers", customerId))).data();
      if (!customer || !couponMatchesBranch(customer.businessId, businessId) || customer.status !== "active") throw new Error("This customer is no longer available. Please choose another customer.");
    }
    transaction.update(reference, { customerId, customerDisplayFields: customerId ? fields : [], updatedAt: serverTimestamp() });
  });
}
