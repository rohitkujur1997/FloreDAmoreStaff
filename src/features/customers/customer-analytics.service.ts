import { couponMatchesBranch } from "@/src/constants/business";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "@/src/config/firebase";
import { resolveBusinessMember } from "@/src/features/members/member-access.service";
import type { CafeOrder } from "@/src/features/orders/order.types";
import { readBillCustomer } from "./customer.types";
import { summarizeCustomerBills } from "./customer-analytics.utils";

export async function getCustomerAnalytics(businessId: string, customerId: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to view customer analytics.");
  const member = await resolveBusinessMember(businessId, uid);
  if (!member?.active || member.role !== "owner" || member.businessId !== businessId) {
    throw new Error("Only the owner can view customer analytics.");
  }
  if (!customerId || customerId.includes("/")) throw new Error("Invalid customer.");
  const [profile, snapshot] = await Promise.all([
    getDoc(doc(db, "customers", customerId)),
    getDocs(query(collection(db, "businesses", businessId, "orders"), where("customerId", "==", customerId))),
  ]);
  const data = profile.data();
  if (data && !couponMatchesBranch(data.businessId, businessId)) throw new Error("Customer belongs to another business.");
  const bills = snapshot.docs.map(entry => ({ ...entry.data(), id: entry.id }) as CafeOrder)
    .sort((a, b) => ((b.paidAt ?? b.createdAt)?.toMillis() ?? 0) - ((a.paidAt ?? a.createdAt)?.toMillis() ?? 0));
  return {
    customer: data && data.status !== "deleted" ? {
      ...readBillCustomer(profile.id, data),
      phone: typeof data.phone === "string" ? data.phone : "",
      status: typeof data.status === "string" ? data.status : "Unknown",
    } : null,
    bills,
    summary: summarizeCustomerBills(bills),
  };
}
