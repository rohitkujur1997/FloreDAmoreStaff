import { useOffline } from "@/src/features/offline/useOffline";
import { createDispatchPacing } from "./dispatch-pacing";
import { SHARED_CATALOG_ID } from "@/src/constants/business";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, startAfter, Timestamp, updateDoc, where, type QueryConstraint } from "firebase/firestore";
import { useEffect } from "react";
import { AppState } from "react-native";
import { db } from "@/src/config/firebase";
import { useRole } from "@/src/features/members/useRole";

// Ignore old events from before this free-plan integration was enabled.
const dispatchPacing = createDispatchPacing();
const ROLLOUT = 1790433575540;
const hash = (value: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);

async function inbox(id: string, businessId: string, customerId: string, type: "offer" | "coupon", target: string, redeemed = false) {
  const customer = (await getDoc(doc(db, "customers", customerId))).data();
  if (customer?.businessId !== businessId || customer.status !== "active") return;
  const ref = doc(db, "notifications", id);
  await runTransaction(db, async tx => {
    if ((await tx.get(ref)).exists()) return;
    tx.set(ref, {
      businessId, customerId, type, promotional: type === "offer",
      title: type === "offer" ? "A new offer at Flore D’Amore" : redeemed ? "Coupon redeemed" : "A new coupon for you",
      body: type === "offer" ? "Discover our latest cafe offer. Tap for details." : redeemed ? "Your coupon was used at Flore D’Amore. Tap to view it." : "Your new reward is ready. Tap for details.",
      data: type === "offer" ? { offerId: target } : { couponId: target },
      createdAt: serverTimestamp(), readAt: null,
      pushStatus: "pending", pushAttempts: 0, pushLeaseUntil: null, deliveredTokens: [],
    });
  });
}

async function announceOffer(businessId: string, offerId: string) {
  let cursor: string | null = null;
  while (true) {
    const constraints: QueryConstraint[] = [where("businessId", "==", businessId), orderBy(documentId()), limit(100)];
    if (cursor) constraints.push(startAfter(cursor));
    const page = await getDocs(query(collection(db, "customers"), ...constraints));
    for (const customer of page.docs) {
      if (customer.get("status") !== "active") continue;
      await inbox(await hash(`offer:${businessId}:${offerId}:${customer.id}`), businessId, customer.id, "offer", offerId);
    }
    if (page.size < 100) return;
    cursor = page.docs[page.size - 1].id;
  }
}

async function scan(businessId: string, source: "coupons" | "campaigns", stopped: () => boolean) {
  const storageKey = `customer-alert-cursor:${businessId}:${source}`;
  const saved = await AsyncStorage.getItem(storageKey);
  const cursor = saved ? JSON.parse(saved) as { seconds: number; nanoseconds: number; id: string } : null;
  const constraints: QueryConstraint[] = [orderBy("updatedAt"), orderBy(documentId()), limit(25)];
  if (source === "coupons") constraints.unshift(where("businessId", "==", businessId));
  if (cursor) constraints.push(startAfter(new Timestamp(cursor.seconds, cursor.nanoseconds), cursor.id));
  else constraints.push(where("updatedAt", ">=", Timestamp.fromMillis(ROLLOUT)));
  const ref = source === "coupons" ? collection(db, "coupons") : collection(db, "businesses", businessId, "campaigns");
  const page = await getDocs(query(ref, ...constraints));
  for (const entry of page.docs) {
    if (stopped()) return page.size;
    const data = entry.data();
    if (source === "coupons" && typeof data.customerId === "string" && data.customerId && ["active", "redeemed"].includes(data.status)) {
      const redeemed = data.status === "redeemed";
      if (redeemed || !(data.expiresAt instanceof Timestamp) || data.expiresAt.toMillis() > Date.now()) {
        await inbox(await hash(`coupon:${entry.id}:${data.customerId}:${redeemed ? "redeemed" : "assigned"}`), businessId, data.customerId, "coupon", entry.id, redeemed);
      }
    }
    if (source === "campaigns" && data.audience === "public" && ["active", "scheduled"].includes(data.status) && data.validUntil instanceof Timestamp && data.validUntil.toMillis() > Date.now()) {
      await announceOffer(businessId, entry.id);
    }
    const updated = data.updatedAt as Timestamp;
    await AsyncStorage.setItem(storageKey, JSON.stringify({ seconds: updated.seconds, nanoseconds: updated.nanoseconds, id: entry.id }));
  }
  return page.size;
}

async function deliver(notificationId: string, businessId: string) {
  const ref = doc(db, "notifications", notificationId);
  const note = await runTransaction(db, async tx => {
    const data = (await tx.get(ref)).data();
    if (!data || data.businessId !== businessId || !["pending", "sending"].includes(data.pushStatus) || (data.pushLeaseUntil?.toMillis() ?? 0) > Date.now()) return null;
    tx.update(ref, { pushStatus: "sending", pushAttempts: data.pushAttempts + 1, pushLeaseUntil: Timestamp.fromMillis(Date.now() + 120000), pushUpdatedAt: serverTimestamp() });
    return data;
  });
  if (!note) return;
  const finish = (pushStatus: string) => updateDoc(ref, { pushStatus, pushLeaseUntil: null, pushUpdatedAt: serverTimestamp() });
  try {
    const customer = (await getDoc(doc(db, "customers", note.customerId))).data();
    if (!customer || customer.businessId !== businessId || customer.status !== "active" || !customer.pushNotificationsEnabled || (note.promotional && !customer.marketingConsent)) { await finish("skipped"); return; }
    if (note.type === "offer") {
      const offer = (await getDoc(doc(db, "businesses", businessId, "campaigns", note.data.offerId))).data();
      if (!offer || offer.audience !== "public" || !["active", "scheduled"].includes(offer.status) || offer.validUntil.toMillis() <= Date.now()) { await finish("skipped"); return; }
    }
    const tokens = await getDocs(query(collection(db, "pushTokens"), where("businessId", "==", businessId), where("customerId", "==", note.customerId)));
    const delivered: string[] = [...(note.deliveredTokens ?? [])];
    for (const tokenDoc of tokens.docs) {
      const token = tokenDoc.data();
      if (!token.active || typeof token.token !== "string") continue;
      const tokenHash = await hash(token.token);
      if (delivered.includes(tokenHash)) continue;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let response;
      try {
        response = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal, body: JSON.stringify({ to: token.token, title: note.title, body: note.body, sound: "default", channelId: "default", data: { ...note.data, notificationId, customerId: note.customerId, businessId } }) });
      } finally { clearTimeout(timeout); }
      if (!response.ok) throw new Error(`Push service returned ${response.status}`);
      const result = await response.json() as { data?: { status: string; details?: { error?: string } } };
      if (result.data?.status !== "ok") {
        if (result.data?.details?.error === "DeviceNotRegistered") { await updateDoc(tokenDoc.ref, { active: false, updatedAt: serverTimestamp() }); continue; }
        throw new Error("Push service did not accept the notification");
      }
      delivered.push(tokenHash);
      await updateDoc(ref, { deliveredTokens: delivered, pushUpdatedAt: serverTimestamp() });
    }
    await finish(delivered.length ? "sent" : "skipped");
  } catch (error) {
    await finish(note.pushAttempts >= 7 ? "failed" : "pending");
    throw error;
  }
}

export function CustomerNotificationDispatch() {
  const { member } = useRole();
  const offline = useOffline();
  const businessId = member ? SHARED_CATALOG_ID : null;
  const uid = member?.uid;
  const role = member?.role;
  const active = member?.active;
  useEffect(() => {
    if (offline || !businessId || !uid || !active || !["owner", "manager", "staff"].includes(role ?? "")) return;
    let stopped = false;
    const tick = async () => {
      if (stopped || AppState.currentState !== "active" || !dispatchPacing.begin()) return;
      try {
        let work = await scan(businessId, "coupons", () => stopped);
        if (!stopped && (role === "owner" || role === "manager")) work += await scan(businessId, "campaigns", () => stopped);
        if (stopped) { dispatchPacing.success(false); return; }
        const queued = await getDocs(query(collection(db, "notifications"), where("businessId", "==", businessId), where("pushStatus", "in", ["pending", "sending"]), orderBy("createdAt"), limit(25)));
        for (const item of queued.docs) { if (stopped) break; await deliver(item.id, businessId); }
        dispatchPacing.success(work > 0 || queued.size > 0);
      } catch (error) {
        dispatchPacing.failure(error);
        console.warn("Customer alerts paused before retrying; quota errors wait 30 minutes.", error);
      }
    };
    void tick();
    const timer = setInterval(() => { void tick(); }, 30000);
    const state = AppState.addEventListener("change", value => { if (value === "active") void tick(); });
    return () => { stopped = true; clearInterval(timer); state.remove(); };
  }, [businessId, uid, role, active, offline]);
  return null;
}
