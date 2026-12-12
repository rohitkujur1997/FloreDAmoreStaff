import { useSyncExternalStore } from "react";
import { subscribeConnectivity, shouldUseLocalData } from "./connectivity";

const serverSnapshot = () => false;
export const useOffline = () => useSyncExternalStore(subscribeConnectivity, shouldUseLocalData, serverSnapshot);
