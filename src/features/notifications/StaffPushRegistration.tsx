import { useOffline } from "@/src/features/offline/useOffline";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect } from "react";
import { Platform } from "react-native";
import { db } from "@/src/config/firebase";
import { useRole } from "@/src/features/members/useRole";

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });

export function StaffPushRegistration() {
  const { businessId, member } = useRole();
  const offline = useOffline();
  const uid = member?.uid;
  const role = member?.role;
  useEffect(() => { let cancelled = false; async function register() { try {
    if (offline || !businessId || !uid || !role || !Device.isDevice || Platform.OS === "web") return;
    if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("operations", { name: "Café operations", importance: Notifications.AndroidImportance.DEFAULT });
    const permissions = await Notifications.getPermissionsAsync();
    const status = permissions.status === "granted" ? permissions.status : (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    if (cancelled) return;
    const ref = doc(db, "businesses", businessId, "pushTokens", uid);
    const storageKey = `staff-push-registration:${businessId}:${uid}`;
    const signature = JSON.stringify([token, role, Platform.OS]);
    let previous: { signature?: string; savedAt?: number } | null = null;
    try { previous = JSON.parse(await AsyncStorage.getItem(storageKey) ?? "null"); } catch { /* Registration can proceed without local storage. */ }
    if (cancelled) return;
    if (previous?.signature === signature && typeof previous.savedAt === "number" && Date.now() >= previous.savedAt && Date.now() - previous.savedAt < 86_400_000) return;
    await setDoc(ref, { uid, role, token, platform: Platform.OS, updatedAt: serverTimestamp() });
    await AsyncStorage.setItem(storageKey, JSON.stringify({ signature, savedAt: Date.now() }));
  } catch (error) { console.warn("Push registration unavailable", error); } } void register(); return () => { cancelled = true; }; }, [businessId, uid, role, offline]);
  return null;
}
