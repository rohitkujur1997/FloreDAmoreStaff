import {
    collection,
    documentId,
    where,
    getDocs,
    limit,
    orderBy,
    query,
    type DocumentData,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import type {
    Redemption,
} from "./redemption.types";

function mapRedemption(
  id: string,
  data: DocumentData
): Redemption {
  return {
    id,
    couponCode: typeof data.displayCode === "string" ? data.displayCode : null,
    orderId: typeof data.orderId === "string" ? data.orderId : null,
    orderNumber: typeof data.orderNumber === "number" ? data.orderNumber : null,
    customerId: null,

    couponToken:
      typeof data.couponToken ===
      "string"
        ? data.couponToken
        : id,

    businessId:
      typeof data.businessId ===
      "string"
        ? data.businessId
        : "",

    campaignId:
      typeof data.campaignId ===
      "string"
        ? data.campaignId
        : null,

    offerTitle:
      typeof data.offerTitle ===
      "string"
        ? data.offerTitle
        : typeof data.offerLabel === "string" ? data.offerLabel : "Special Offer",

    minimumOrder:
      typeof data.minimumOrder ===
      "number"
        ? data.minimumOrder
        : null,

    redeemedBy:
      typeof data.redeemedBy ===
      "string"
        ? data.redeemedBy
        : "",

    redeemedAt:
      data.redeemedAt ?? null,

    createdAt:
      data.createdAt ?? null,

    source:
      typeof data.source ===
      "string"
        ? data.source
        : "staff_app",
  };
}

export async function getRecentRedemptions(
  businessId: string
): Promise<Redemption[]> {
  const reference = collection(
    db,
    "businesses",
    businessId,
    "redemptions"
  );

  const redemptionQuery =
    query(
      reference,

      orderBy(
        "redeemedAt",
        "desc"
      ),

      limit(50)
    );

  const snapshot =
    await getDocs(
      redemptionQuery
    );

  const redemptions = snapshot.docs.map(entry => mapRedemption(entry.id, entry.data()));
  // Batch lookups for old POS redemptions which saved only the coupon token.
  async function lookup(path: string[], ids: string[], scoped = false) {
    const unique = [...new Set(ids)].filter(id => id && !id.includes("/"));
    const chunks = [];
    for (let offset = 0; offset < unique.length; offset += 10) chunks.push(unique.slice(offset, offset + 10));
    const pages = await Promise.all(chunks.map(chunk => getDocs(query(
      collection(db, path[0], ...path.slice(1)),
      where(documentId(), "in", chunk),
      ...(scoped ? [where("businessId", "==", businessId)] : []),
    ))));
    return new Map(pages.flatMap(page => page.docs.map(entry => [entry.id, entry.data()] as const)));
  }
  const orders = await lookup(["businesses", businessId, "orders"], redemptions.flatMap(item => item.orderId ? [item.orderId] : []));
  const coupons = await lookup(["coupons"], redemptions.filter(item => {
    const order = item.orderId ? orders.get(item.orderId) : null;
    return !item.couponCode && typeof order?.coupon?.displayCode !== "string";
  }).map(item => item.couponToken), true);
  return redemptions.map(item => {
    const coupon = coupons.get(item.couponToken);
    const order = item.orderId ? orders.get(item.orderId) : null;
    return {
      ...item,
      couponCode: item.couponCode ?? (typeof order?.coupon?.displayCode === "string" ? order.coupon.displayCode : typeof coupon?.displayCode === "string" ? coupon.displayCode : null),
      offerTitle: item.offerTitle === "Special Offer" ? order?.coupon?.offerLabel ?? coupon?.offerLabel ?? item.offerTitle : item.offerTitle,
      orderNumber: item.orderNumber ?? (typeof order?.orderNumber === "number" ? order.orderNumber : null),
      customerId: typeof order?.customerId === "string" ? order.customerId : null,
    };
  });
}
