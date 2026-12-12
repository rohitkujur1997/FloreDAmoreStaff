import { cachedRead } from "@/src/features/offline/local-data";
import { isTransient, reportConnectionFailure } from "@/src/features/offline/connectivity";
import { ACCOUNT_PAUSED_MESSAGE, isAccountPaused } from "@/src/features/account/account.service";
import { doc, runTransaction } from "firebase/firestore";
import { db } from "@/src/config/firebase";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";

import {
  ROLE_PERMISSIONS,
  type Permission,
} from "@/src/constants/permissions";

import { useBranch } from "@/src/features/branches/useBranch";
import { describeServiceError, type ServiceError } from "@/src/utils/service-error";

import {
  useAuth,
} from "@/src/features/auth/useAuth";

import {
  resolveBusinessMember,
} from "./member-access.service";

import {
  claimBusinessInvitation,
  findPendingInvitationAcrossBranches,
  findPendingInvitation,
} from "./invitation.service";

import type {
  BusinessMember,
} from "./member.types";

import type {
  RoleContextValue,
} from "./role.types";


export const RoleContext =
  createContext<RoleContextValue | null>(
    null
  );


export function RoleProvider({
  children,
}: PropsWithChildren) {
  const {
    user,
    isInitializing,
  } = useAuth();
  const { businessId: selectedBusinessId, isLoadingBranches, branches, selectBranch, hasSelectedBranch } = useBranch();


  /*
   * =====================================================
   * STATE
   * =====================================================
   */

  const [
    member,
    setMember,
  ] =
    useState<BusinessMember | null>(
      null
    );

  const [
    isLoadingMember,
    setIsLoadingMember,
  ] =
    useState(false);

  const [
    memberError,
    setMemberError,
  ] =
    useState<string | null>(
      null
    );


  /*
   * =====================================================
   * LOAD MEMBER
   * =====================================================
   *
   * Flow:
   *
   * 1. Check members/{uid}
   *
   * 2. If no member exists:
   *    check pending invitation using user's email
   *
   * 3. If invitation exists:
   *    claim invitation
   *
   * 4. Claim creates members/{uid}
   *
   * 5. Reload member
   *
   * 6. Validate active/business
   * =====================================================
   */

  const [serviceError, setServiceError] = useState<ServiceError | null>(null);
  const generation = useRef(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const accessKey = `${user?.uid ?? ""}/${selectedBusinessId}`;

  const loadMember =
    useCallback(async () => {
      const request = ++generation.current;
      setServiceError(null);
      const current = () => request === generation.current;
      const updateMember = (value: BusinessMember | null) => { if (current()) setMember(value); };
      const updateError = (value: string | null) => { if (current()) setMemberError(value); };
      const updateLoading = (value: boolean) => { if (current()) setIsLoadingMember(value); };

      /*
       * No Firebase user.
       */

      if (!user) {
        updateMember(
          null
        );

        updateError(
          null
        );

        updateLoading(
          false
        );

        return;
      }


      updateLoading(
        true
      );

      updateError(
        null
      );


      try {
        /*
         * ===============================================
         * STEP 1
         *
         * Try existing member first.
         * ===============================================
         */

        if (await cachedRead("account-paused", () => isAccountPaused(user.uid)) === true) {
          updateMember(null);
          updateError(ACCOUNT_PAUSED_MESSAGE);
          return;
        }
        if (!current()) return;

        let verifiedOnline = false;
        const readMember = (branchId: string) => cachedRead(`membership/${branchId}`, () => resolveBusinessMember(branchId, user.uid));
        let memberProfile = await cachedRead(`membership/${selectedBusinessId}`, async () => {
          const member = await resolveBusinessMember(selectedBusinessId, user.uid);
          verifiedOnline = true;
          return member;
        });
        if (!current()) return;

        /*
         * ===============================================
         * STEP 2
         *
         * No member yet?
         *
         * Check whether this user's authenticated email
         * has a pending employee invitation.
         * ===============================================
         */

        if (!current()) return;
        // A saved branch may belong to a previous session. Prefer an existing
        // active membership before looking for a new invitation elsewhere.
        if (verifiedOnline && !memberProfile && !hasSelectedBranch) {
          for (const candidate of branches) {
            if (candidate.businessId === selectedBusinessId) continue;
            const existing = await readMember(candidate.businessId);
            if (!current()) return;
            if (existing?.active) {
              await selectBranch(candidate, { automatic: true });
              updateMember(null);
              return;
            }
          }
        }
        if (!current()) return;
        if (
          verifiedOnline && !memberProfile &&
          user.email
        ) {
          if (!user.emailVerified) {
            updateMember(null);
            updateError("Verify your email to activate your employee invitation.");
            return;
          }
          let invitation =
            await findPendingInvitation(
              selectedBusinessId,
              user.email
            );

          if (!invitation && !hasSelectedBranch) {
            invitation = await findPendingInvitationAcrossBranches(user.email);
          }


          /*
           * =============================================
           * STEP 3
           *
           * Claim invitation.
           * =============================================
           */

          if (!current()) return;
          if (invitation) {
            const invitationBusinessId = invitation.businessId;
            if (invitationBusinessId !== selectedBusinessId) {
              const invitationBranch = branches.find((item) => item.businessId === invitationBusinessId);
              if (!invitationBranch) throw new Error("Your invited branch is unavailable. Refresh branches or contact the owner.");
              await selectBranch(invitationBranch, { automatic: true });
              // The next load uses the selected branch; do not claim against stale branch state.
              updateMember(null);
              return;
            }
            await claimBusinessInvitation(
              invitationBusinessId,
              invitation.id,
              user.uid,
              user.email
            );


            /*
             * ===========================================
             * STEP 4
             *
             * Invitation claim creates:
             *
             * businesses/{businessId}/members/{uid}
             *
             * Reload it.
             * ===========================================
             */

            memberProfile = await readMember(invitationBusinessId);
          }
        }


        /*
         * ===============================================
         * STEP 5
         *
         * Still no member?
         * ===============================================
         */

        if (!memberProfile) {
          updateMember(
            null
          );

          updateError(
            user.email
              ? "No staff profile or pending invitation is assigned to this email."
              : "No staff profile is assigned to this account."
          );

          return;
        }


        /*
         * ===============================================
         * STEP 6
         *
         * Disabled employee.
         * ===============================================
         */

        if (
          !memberProfile.active
        ) {
          updateMember(
            null
          );

          updateError(
            "Your staff access has been disabled. Contact the café owner."
          );

          return;
        }


        /*
         * ===============================================
         * STEP 7
         *
         * Extra business safety check.
         * ===============================================
         */

        if (
          memberProfile.businessId !==
          selectedBusinessId
        ) {
          updateMember(
            null
          );

          updateError(
            "This account is not assigned to Flore D'Amore."
          );

          return;
        }


        /*
         * ===============================================
         * VALID MEMBER
         * ===============================================
         */

        if (!current()) return;
        if (verifiedOnline) {
          const accessRef = doc(db, "organizations", "flore-damore", "staffAccess", user.uid);
          try {
            await runTransaction(db, async transaction => {
              const access = await transaction.get(accessRef);
              if (current() && access.data()?.businessId !== selectedBusinessId) {
                transaction.set(accessRef, { businessId: selectedBusinessId });
              }
            });
          } catch (error) {
            if (!isTransient(error)) throw error;
            reportConnectionFailure();
          }
        }

        updateMember(
          memberProfile
        );

        updateError(
          null
        );
      } catch (error) {
        console.error(
          "Failed to load member profile:",
          error
        );

        updateMember(
          null
        );


        /*
         * Keep a slightly more useful error message
         * during development.
         */

        if (
          error instanceof Error
        ) {
          console.error(
            "Member loading error:",
            error.message
          );
        }

        const problem = describeServiceError(error);
        if (current()) setServiceError(problem);
        updateError(problem.message);
      } finally {
        if (current()) setLoadedKey(accessKey);
        updateLoading(
          false
        );
      }
    }, [
      user, selectedBusinessId, branches, selectBranch, hasSelectedBranch, accessKey,
    ]);


  /*
   * =====================================================
   * LOAD WHEN AUTH IS READY
   * =====================================================
   */

  useEffect(() => {
    if (
      !isInitializing && !isLoadingBranches
    ) {
      void loadMember();
    }
    return () => { generation.current++; };
  }, [
    isInitializing, isLoadingBranches,
    loadMember,
  ]);


  /*
   * =====================================================
   * PERMISSIONS
   * =====================================================
   */

  const hasPermission =
    useCallback(
      (
        permission: Permission
      ): boolean => {
        if (
          !member ||
          !member.active || member.businessId !== selectedBusinessId || member.uid !== user?.uid
        ) {
          return false;
        }


        const permissions =
          ROLE_PERMISSIONS[
            member.role
          ];


        if (!permissions) {
          return false;
        }


        return permissions.includes(
          permission
        );
      },
      [
        member, selectedBusinessId, user?.uid,
      ]
    );


  /*
   * =====================================================
   * CONTEXT VALUE
   * =====================================================
   */

  const value =
    useMemo<RoleContextValue>(
      () => ({
        member: member?.businessId === selectedBusinessId && member.uid === user?.uid ? member : null,

        role:
          (member?.businessId === selectedBusinessId && member.uid === user?.uid ? member.role : null) ??
          null,

        businessId:
          (member?.businessId === selectedBusinessId && member.uid === user?.uid ? member.businessId : null) ??
          null,

        isLoadingMember: isLoadingMember || isLoadingBranches || isInitializing || (!!user && loadedKey !== accessKey),

        memberError,
        serviceError,

        hasPermission,

        refreshMember:
          loadMember,
      }),
      [
        member, selectedBusinessId, user?.uid,
        isLoadingMember, isLoadingBranches, isInitializing, loadedKey, accessKey,
        memberError,
        serviceError,
        hasPermission,
        loadMember,
      ]
    );


  /*
   * =====================================================
   * PROVIDER
   * =====================================================
   */

  return (
    <RoleContext.Provider
      value={
        value
      }
    >
      {children}
    </RoleContext.Provider>
  );
}
