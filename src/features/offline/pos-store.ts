import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc, FieldValue, getDocFromServer, runTransaction, serverTimestamp, Timestamp,
  type DocumentData, type DocumentReference,
} from "firebase/firestore";
import { auth, db } from "@/src/config/firebase";
import { deviceOffline, isTransient, reportConnectionFailure, shouldUseLocalData } from "./connectivity";
import { cachedRead, decode, encode, localKey } from "./local-data";

interface Row {
  data: DocumentData | null;
  localTimestamps: string[];
}

interface Write {
  path: string;
  data: DocumentData;
  timestamps: string[];
  mode: "set" | "merge" | "update";
}

interface Change {
  orderPath: string;
  reads: Record<string, Row>;
  writes: Write[];
  time: Timestamp;
  problem?: string;
}

type Snapshot = { data(): DocumentData | undefined; exists(): boolean };
type PosTransaction = {
  get(ref: DocumentReference): Promise<Snapshot>;
  set(ref: DocumentReference, data: DocumentData, options?: { merge: true }): void;
  update(ref: DocumentReference, data: DocumentData): void;
};

const listeners = new Set<() => void>();
export function watchPending(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

let serial: Promise<unknown> = Promise.resolve();
function exclusively<T>(action: () => Promise<T>): Promise<T> {
  const next = serial.then(() => {
    // Web tabs share AsyncStorage, and a native app has one JS runtime.
    const locks = globalThis.navigator?.locks;
    return locks ? locks.request(localKey("all", "register-lock"), action) : action();
  });
  serial = next.catch(() => {});
  return next;
}

function signedIn() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to use the register.");
  return uid;
}

function assertAccount(uid: string) {
  if (signedIn() !== uid) throw new Error("The signed-in account changed.");
}

async function changes(uid: string): Promise<Change[]> {
  const saved = await AsyncStorage.getItem(localKey(uid, "pos-queue"));
  return saved === null ? [] : decode<Change[]>(saved);
}

async function saveChanges(uid: string, queue: Change[]) {
  const encoded = encode(queue);
  if (encoded.length > 450_000) throw new Error("The register's offline queue is full. Sync pending orders before continuing.");
  await AsyncStorage.setItem(localKey(uid, "pos-queue"), encoded);
  listeners.forEach(listener => listener());
}

function projected(change: Change, write: Write): Row {
  const before = change.reads[write.path];
  const replaces = write.mode === "set";
  const data = {
    ...(replaces ? {} : before?.data),
    ...write.data,
    ...Object.fromEntries(write.timestamps.map(field => [field, change.time])),
  };
  const localTimestamps = [
    ...(replaces ? [] : (before?.localTimestamps ?? []).filter(field => !Object.hasOwn(write.data, field))),
    ...write.timestamps,
  ];
  return { data, localTimestamps: [...new Set(localTimestamps)] };
}

function overlay(queue: Change[]) {
  const rows = new Map<string, Row>();
  for (const change of queue) {
    for (const write of change.writes) rows.set(write.path, projected(change, write));
  }
  return rows;
}

function rowKey(path: string) { return `doc/${path}`; }

export async function cachePosDocuments(uid: string, documents: readonly { ref: DocumentReference; data(): DocumentData }[]) {
  assertAccount(uid);
  if (!documents.length) return;
  await AsyncStorage.multiSet(documents.flatMap(snapshot => [
    [localKey(uid, rowKey(snapshot.ref.path)), encode(snapshot.data())],
    [localKey(uid, `local-fields/${snapshot.ref.path}`), "[]"],
  ])).catch(() => {});
}

export async function readPosDocument(ref: DocumentReference): Promise<DocumentData | null> {
  const uid = signedIn();
  const local = overlay(await changes(uid)).get(ref.path);
  assertAccount(uid);
  return local ? local.data : cachedRead(rowKey(ref.path), async () => {
    const remote = await getDocFromServer(ref);
    assertAccount(uid);
    await AsyncStorage.removeItem(localKey(uid, `local-fields/${ref.path}`)).catch(() => {});
    return remote.data() ?? null;
  });
}

async function recentPaths(uid: string, collectionPath: string): Promise<string[]> {
  const saved = await AsyncStorage.getItem(localKey(uid, `recent/${collectionPath}`));
  return saved === null ? [] : decode<string[]>(saved);
}

export async function mergePosRows<T extends { id: string }>(collectionPath: string, rows: T[], includeRecent = shouldUseLocalData()): Promise<T[]> {
  const uid = signedIn();
  const result = new Map(rows.map(row => [row.id, row]));
  const prefix = `${collectionPath}/`;
  if (includeRecent) {
    const paths = new Set([...rows.map(row => prefix + row.id), ...await recentPaths(uid, collectionPath)]);
    const cached = await AsyncStorage.multiGet([...paths].map(path => localKey(uid, rowKey(path))));
    for (const [key, value] of cached) {
      if (value === null) continue;
      const id = key.slice(key.lastIndexOf("/") + 1);
      const data = decode<DocumentData | null>(value);
      if (data) result.set(id, { ...data, id } as T);
      else result.delete(id);
    }
  }
  for (const [path, row] of overlay(await changes(uid))) {
    if (!path.startsWith(prefix) || path.slice(prefix.length).includes("/") || !row.data) continue;
    const id = path.slice(prefix.length);
    result.set(id, { ...row.data, id } as T);
  }
  assertAccount(uid);
  return [...result.values()];
}

function snapshot(data: DocumentData | null): Snapshot {
  return { data: () => data ?? undefined, exists: () => data !== null };
}

function newChange(order: DocumentReference): Change {
  return { orderPath: order.path, reads: {}, writes: [], time: Timestamp.now() };
}

function recordWrite(change: Change, ref: DocumentReference, input: DocumentData, mode: Write["mode"]) {
  const data: DocumentData = {};
  const timestamps: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (value instanceof FieldValue) {
      if (!value.isEqual(serverTimestamp())) throw new Error("This change needs an internet connection.");
      timestamps.push(key);
    } else data[key] = value;
  }
  change.writes.push({ path: ref.path, data, timestamps, mode });
}

async function cacheCommitted(uid: string, change: Change) {
  for (const write of change.writes) {
    if (write.path !== change.orderPath && !/^businesses\/[^/]+\/(tables|payments)\//.test(write.path)) continue;
    const parent = write.path.slice(0, write.path.lastIndexOf("/"));
    const recent = await recentPaths(uid, parent);
    const { data, localTimestamps } = projected(change, write);
    await AsyncStorage.multiSet([
      [localKey(uid, rowKey(write.path)), encode(data)],
      [localKey(uid, `recent/${parent}`), encode([write.path, ...recent.filter(path => path !== write.path)].slice(0, 150))],
      [localKey(uid, `local-fields/${write.path}`), encode(localTimestamps)],
    ]);
  }
}

async function queueTransaction<T>(
  uid: string, order: DocumentReference, queue: Change[], action: (tx: PosTransaction, offline: boolean) => Promise<T>,
) {
  const local = overlay(queue);
  const change = newChange(order);
  const stage = (ref: DocumentReference, input: DocumentData, mode: Write["mode"]) => {
    recordWrite(change, ref, input, mode);
    const write = change.writes.at(-1)!;
    // Preserve the sale and receipt time. updatedAt still records server sync.
    const recordedField = ref.path === order.path
      ? (mode === "set" ? "createdAt" : "paidAt")
      : (/^(customerOrders\/[^/]+|businesses\/[^/]+\/payments\/[^/]+)$/.test(ref.path) ? "createdAt" : null);
    if (recordedField && write.timestamps.includes(recordedField)) {
      write.data[recordedField] = change.time;
      write.timestamps = write.timestamps.filter(field => field !== recordedField);
    }
  };
  const result = await action({
    async get(ref) {
      let row = local.get(ref.path);
      if (!row) {
        const value = await AsyncStorage.getItem(localKey(uid, rowKey(ref.path)));
        if (value === null) throw new Error("Some details for this change are missing from this device. Reconnect and open the order to continue.");
        const fields = await AsyncStorage.getItem(localKey(uid, `local-fields/${ref.path}`));
        row = { data: decode<DocumentData | null>(value), localTimestamps: fields ? decode<string[]>(fields) : [] };
      }
      change.reads[ref.path] = row;
      return snapshot(row.data);
    },
    set: (ref, data, options) => stage(ref, data, options?.merge ? "merge" : "set"),
    update: (ref, data) => stage(ref, data, "update"),
  }, true);

  assertAccount(uid);
  if (change.writes.length) {
    if (!change.writes.some(entry => entry.path === order.path)) throw new Error("This change needs an internet connection.");
    await saveChanges(uid, [...queue, change]);
  }
  return result;
}

export function runPosTransaction<T>(
  order: DocumentReference, action: (tx: PosTransaction, offline: boolean) => Promise<T>,
): Promise<T> {
  const uid = signedIn();
  return exclusively(async () => {
    assertAccount(uid);
    const queue = await changes(uid);
    if (queue.some(change => change.orderPath === order.path && change.problem)) {
      throw new Error("This order needs a manager to review its sync before it can be changed.");
    }
    if (!shouldUseLocalData() && !queue.some(change => change.orderPath === order.path)) {
      try {
        const { result, change } = await runTransaction(db, async tx => {
          assertAccount(uid);
          const change = newChange(order);
          const result = await action({
            async get(ref) {
              const remote = await tx.get(ref);
              change.reads[ref.path] = { data: remote.data() ?? null, localTimestamps: [] };
              return remote;
            },
            set(ref, data, options) {
              recordWrite(change, ref, data, options?.merge ? "merge" : "set");
              if (options) tx.set(ref, data, options);
              else tx.set(ref, data);
            },
            update(ref, data) {
              recordWrite(change, ref, data, "update");
              tx.update(ref, data);
            },
          }, false);
          return { result, change };
        });
        await cacheCommitted(uid, change).catch(() => {});
        return result;
      } catch (error) {
        if (!isTransient(error)) throw error;
        reportConnectionFailure();
      }
    }
    return queueTransaction(uid, order, queue, action);
  });
}

function normalized(value: unknown): unknown {
  if (value instanceof Timestamp) return [value.seconds, value.nanoseconds];
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => [key, normalized(entry)]));
  }
  return value;
}

function matches(actual: DocumentData | null, expected: Row) {
  if (!actual || !expected.data) return actual === expected.data;
  const fields = (data: DocumentData) => Object.fromEntries(Object.entries(data)
    .filter(([key]) => !expected.localTimestamps.includes(key)));
  return encode(normalized(fields(actual))) === encode(normalized(fields(expected.data)));
}

class PosConflict extends Error {
  constructor() { super("This order or its table changed on another device."); }
}

function messageFor(error: unknown) {
  if (error instanceof PosConflict) return error.message;
  return "The server could not accept this change. Ask a manager to review the order before taking payment again.";
}

export async function isOrderPending(ref: DocumentReference) {
  const uid = signedIn();
  const queue = await changes(uid);
  assertAccount(uid);
  return queue.some(change => change.orderPath === ref.path);
}

export async function requireSyncedOrder(ref: DocumentReference) {
  if (shouldUseLocalData()) throw new Error("Connect to the internet to verify this coupon.");
  if (await isOrderPending(ref)) throw new Error("Wait for this order to sync before applying a coupon.");
}

export async function pendingOrders(uid: string) {
  assertAccount(uid);
  const queue = await changes(uid);
  assertAccount(uid);
  const grouped = new Map<string, { id: string; businessId: string; number?: number; problem?: string }>();
  for (const change of queue) {
    const [, businessId, , id] = change.orderPath.split("/");
    const write = change.writes.find(entry => entry.path === change.orderPath);
    const prior = grouped.get(change.orderPath);
    grouped.set(change.orderPath, {
      id, businessId,
      number: write?.data.orderNumber ?? change.reads[change.orderPath]?.data?.orderNumber ?? prior?.number,
      problem: prior?.problem ?? change.problem,
    });
  }
  return [...grouped.values()];
}

let syncing = false;
export async function syncPosChanges(uid: string, retry = false) {
  if (deviceOffline() || syncing) return;
  syncing = true;
  try {
    // Release the lock between commits so saving a new bill can proceed.
    while (!deviceOffline() && auth.currentUser?.uid === uid) {
      const progressed = await exclusively(async () => {
        assertAccount(uid);
        const queue = await changes(uid);
        const waiting = new Set<string>();
        const change = queue.find(entry => {
          const dependencies = [...Object.keys(entry.reads), ...entry.writes.map(write => write.path)];
          if ((!entry.problem || retry) && !dependencies.some(path => waiting.has(path))) return true;
          entry.writes.forEach(write => waiting.add(write.path));
          return false;
        });
        if (!change) return false;
        const mainWrite = change.writes.find(entry => entry.path === change.orderPath)!;

        try {
          await runTransaction(db, async tx => {
            assertAccount(uid);
            const primary = doc(db, change.orderPath);
            const remoteOrder = (await tx.get(primary)).data() ?? null;
            // Recover when a commit succeeded but the app closed before removing it.
            if (matches(remoteOrder, projected(change, mainWrite))) return;

            for (const [path, expected] of Object.entries(change.reads)) {
              const remote = path === change.orderPath ? remoteOrder : (await tx.get(doc(db, path))).data() ?? null;
              if (!matches(remote, expected)) throw new PosConflict();
            }
            if (!(change.orderPath in change.reads) && remoteOrder !== null) {
              throw new PosConflict();
            }
            for (const write of change.writes) {
              const ref = doc(db, write.path);
              const values = { ...write.data, ...Object.fromEntries(write.timestamps.map(field => [field, serverTimestamp()])) };
              if (write.mode === "update") tx.update(ref, values);
              else if (write.mode === "merge") tx.set(ref, values, { merge: true });
              else tx.set(ref, values);
            }
          });
        } catch (error) {
          if (isTransient(error)) { reportConnectionFailure(); return false; }
          assertAccount(uid);
          change.problem = messageFor(error);
          await saveChanges(uid, queue);
          return !retry;
        }

        assertAccount(uid);
        // Persist the confirmed state before dropping the only copy of the queued change.
        await cacheCommitted(uid, change);
        await saveChanges(uid, queue.filter(entry => entry !== change));
        return true;
      });
      if (!progressed) break;
    }
  } finally {
    syncing = false;
  }
}
