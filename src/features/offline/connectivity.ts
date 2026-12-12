import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network";

let disconnected = false;
let retryAfter = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function update(state: NetworkState) {
  const next = state.isConnected === false || state.isInternetReachable === false;
  if (next === disconnected) return;
  disconnected = next;
  retryAfter = 0;
  listeners.forEach(listener => listener());
}

export function subscribeConnectivity(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function watchConnectivity(listener: () => void) {
  const unsubscribe = subscribeConnectivity(listener);
  const subscription = addNetworkStateListener(update);
  void getNetworkStateAsync().then(update).catch(() => {});
  return () => { subscription.remove(); unsubscribe(); };
}

export const deviceOffline = () => disconnected;
export const shouldUseLocalData = () => disconnected || Date.now() < retryAfter;
export function reportConnectionFailure() {
  const delay = 10_000;
  retryAfter = Date.now() + delay;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => listeners.forEach(listener => listener()), delay + 20);
  listeners.forEach(listener => listener());
}

export function isTransient(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    && ["unavailable", "deadline-exceeded", "auth/network-request-failed"].includes(String(error.code));
}
