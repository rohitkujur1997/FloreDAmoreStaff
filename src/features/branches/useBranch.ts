import { useContext } from "react";
import { BranchContext } from "./BranchProvider";
export function useBranch() { const value = useContext(BranchContext); if (!value) throw new Error("useBranch must be used inside BranchProvider."); return value; }
