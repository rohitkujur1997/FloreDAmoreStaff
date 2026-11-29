import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, startAfter, Timestamp, where, type QueryConstraint } from "firebase/firestore";
import { db } from "@/src/config/firebase";
import { BUSINESS_MAPS_URL, SHARED_CATALOG_ID } from "@/src/constants/business";
import { generateCouponIdentities } from "./coupon-generator";

export interface CouponRecipient { id: string; firstName: string; lastName: string; email: string; }

// Page the directory; searching the fetched list never issues reads per keystroke.
export async function getCouponRecipients(): Promise<CouponRecipient[]> {
  const result: CouponRecipient[] = [];
  let cursor: string | undefined;
  do {
    const constraints: QueryConstraint[] = [where("businessId", "==", SHARED_CATALOG_ID), where("status", "==", "active"), orderBy(documentId()), limit(200)];
    if (cursor) constraints.push(startAfter(cursor));
    const page = await getDocs(query(collection(db, "customers"), ...constraints));
    result.push(...page.docs.map(entry => ({ id: entry.id, firstName: entry.data().firstName ?? "", lastName: entry.data().lastName ?? "", email: entry.data().email ?? "" })));
    cursor = page.size === 200 ? page.docs[page.size - 1].id : undefined;
  } while (cursor);
  return result.sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
}

export async function sendPersonalCoupons({ campaignId, customerIds, createdBy, onProgress }: {
  campaignId: string; customerIds: string[]; createdBy: string;
  onProgress?: (completed: number, total: number) => void;
}): Promise<{ sent: number; alreadyAssigned: number }> {
  const recipients = [...new Set(customerIds)];
  if (!campaignId || !createdBy || recipients.length === 0 || recipients.some(id => !id || id.includes("/"))) throw new Error("Choose a Coupon and at least one registered customer.");
  const appUrl = process.env.EXPO_PUBLIC_CUSTOMER_APP_URL?.replace(/\/+$/, "");
  if (!appUrl) throw new Error("Customer app URL is missing.");
  let sent = 0, alreadyAssigned = 0;
  for (const customerId of recipients) {
    const identity = generateCouponIdentities(1)[0];
    const campaignRef = doc(db, "businesses", SHARED_CATALOG_ID, "campaigns", campaignId);
    const deliveryRef = doc(campaignRef, "deliveries", customerId);
    try {
      const created = await runTransaction(db, async tx => {
        const delivery = await tx.get(deliveryRef);
        if (delivery.exists()) return false;
        const campaign = (await tx.get(campaignRef)).data();
        const customer = (await tx.get(doc(db, "customers", customerId))).data();
        if (!campaign || campaign.audience !== "private" || campaign.status !== "active") throw new Error("Only active Coupons can be sent personally.");
        if (!(campaign.validFrom instanceof Timestamp) || !(campaign.validUntil instanceof Timestamp) || campaign.validFrom.toMillis() > Date.now() || campaign.validUntil.toMillis() <= Date.now()) throw new Error("This Coupon is outside its validity period.");
        if (!customer || customer.status !== "active" || customer.businessId !== SHARED_CATALOG_ID) throw new Error("A selected customer is no longer available. Refresh the customer list.");
        tx.set(doc(db, "coupons", identity.token), {
          businessId: SHARED_CATALOG_ID, campaignId, batchId: null, customerId, source: "manual",
          offerLabel: campaign.offerTitle, minimumOrderAmount: campaign.minimumOrder, terms: campaign.offerDescription,
          mapsUrl: BUSINESS_MAPS_URL, discountType: campaign.discountType, discountValue: campaign.discountValue,
          maximumRedemptions: 1, redemptionCount: 0, status: "active", redeemedAt: null, redeemedBy: null,
          validFrom: campaign.validFrom, expiresAt: campaign.validUntil,
          displayCode: identity.displayCode, qrValue: `${appUrl}/c/${encodeURIComponent(identity.token)}`,
          createdBy, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
        tx.set(deliveryRef, { customerId, couponToken: identity.token, createdBy, createdAt: serverTimestamp() });
        return true;
      });
      if (created) sent++; else alreadyAssigned++;
      onProgress?.(sent + alreadyAssigned, recipients.length);
    } catch (error) {
      // A simultaneous sender may win the delivery lock before rules evaluate
      // this commit. Confirm the durable assignment before treating it as skipped.
      const existing = await getDoc(deliveryRef).catch(() => null);
      if (existing?.exists() && existing.data().customerId === customerId) {
        alreadyAssigned++;
        onProgress?.(sent + alreadyAssigned, recipients.length);
        continue;
      }
      throw new Error(`${sent} sent, ${alreadyAssigned} already assigned. ${error instanceof Error ? error.message : "Delivery failed."} Retry safely to finish; existing personal coupons will be skipped.`);
    }
  }
  return { sent, alreadyAssigned };
}
