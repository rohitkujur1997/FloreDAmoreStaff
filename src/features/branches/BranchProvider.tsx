import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { BUSINESS_ID } from "@/src/constants/business";
import { useAuth } from "@/src/features/auth/useAuth";
import { getCafeBranches } from "./branch.service";
import type { CafeBranch } from "./branch.types";

const STORAGE_KEY = "flore-damore.selected-branch";
export interface BranchContextValue { branches: CafeBranch[]; branch: CafeBranch | null; businessId: string; isLoadingBranches: boolean; hasSelectedBranch: boolean; refreshBranches: () => Promise<void>; selectBranch: (branch: CafeBranch, options?: { automatic?: boolean }) => Promise<void>; }
export const BranchContext = createContext<BranchContextValue | null>(null);
export function BranchProvider({ children }: PropsWithChildren) {
  const { user, isInitializing } = useAuth();
  const [hasSelectedBranch, setHasSelectedBranch] = useState(false);
  useEffect(() => { setHasSelectedBranch(false); }, [user?.uid]);
  const [branches, setBranches] = useState<CafeBranch[]>([]); const [branch, setBranch] = useState<CafeBranch | null>(null); const [isLoadingBranches, setLoading] = useState(true);
  const refreshBranches = useCallback(async () => {
    if (!user) { setBranches([]); setBranch(null); setLoading(false); return; }
    setLoading(true);
    try { const result = await getCafeBranches(); const saved = await AsyncStorage.getItem(STORAGE_KEY); const selected = result.find((item) => item.businessId === saved) ?? result.find((item) => item.businessId === BUSINESS_ID) ?? result[0] ?? null; setBranches(result); setBranch(selected); }
    catch (error) { console.warn("Unable to load branches; using the primary café.", error); const primary = { id: BUSINESS_ID, businessId: BUSINESS_ID, name: "Flore D'Amore", address: null, active: true, createdAt: null }; setBranches([primary]); setBranch(primary); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { if (!isInitializing) void refreshBranches(); }, [isInitializing, refreshBranches]);
  const selectBranch = useCallback(async (next: CafeBranch, options?: { automatic?: boolean }) => { await AsyncStorage.setItem(STORAGE_KEY, next.businessId); if (!options?.automatic) setHasSelectedBranch(true); setBranch(next); }, []);
  const value = useMemo(() => ({ branches, branch, businessId: branch?.businessId ?? BUSINESS_ID, isLoadingBranches, hasSelectedBranch, refreshBranches, selectBranch }), [branches, branch, isLoadingBranches, hasSelectedBranch, refreshBranches, selectBranch]);
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}
