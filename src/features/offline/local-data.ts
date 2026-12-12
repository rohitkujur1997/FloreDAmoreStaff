import AsyncStorage from "@react-native-async-storage/async-storage";
import { Timestamp } from "firebase/firestore";
import { auth, db } from "@/src/config/firebase";
import { isTransient, reportConnectionFailure, shouldUseLocalData } from "./connectivity";

export function encode(value: unknown) {
  return JSON.stringify(value);
}

export function decode<T>(value: string): T {
  return JSON.parse(value, (_, entry) => entry?.type === "firestore/timestamp/1.0"
    ? new Timestamp(entry.seconds, entry.nanoseconds)
    : entry);
}

export function localKey(uid: string, key: string) {
  return `staff-offline-v1/${db.app.options.projectId}/${uid}/${key}`;
}

export class OfflineCacheMiss extends Error {
  readonly code = "unavailable";

  constructor() {
    super("This information hasn't been saved on this device yet. Connect to the internet and try again.");
  }
}

export async function cachedRead<T>(key: string, fetch: () => Promise<T>): Promise<T> {
  const uid = auth.currentUser?.uid;
  if (!uid) return fetch();
  const storageKey = localKey(uid, key);
  if (!shouldUseLocalData()) {
    try {
      const result = await fetch();
      if (auth.currentUser?.uid !== uid) throw new Error("The signed-in account changed.");
      await AsyncStorage.setItem(storageKey, encode(result)).catch(() => {});
      return result;
    } catch (error) {
      if (!isTransient(error)) {
        if (error && typeof error === "object" && "code" in error && error.code === "permission-denied") {
          await AsyncStorage.removeItem(storageKey).catch(() => {});
        }
        throw error;
      }
      reportConnectionFailure();
    }
  }

  const saved = await AsyncStorage.getItem(storageKey);
  if (auth.currentUser?.uid !== uid) throw new Error("The signed-in account changed.");
  if (saved === null) throw new OfflineCacheMiss();
  return decode<T>(saved);
}
