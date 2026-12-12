import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import {
  db,
} from "@/src/config/firebase";

import type {
  BusinessMember,
} from "./member.types";

import {
  mapMemberDocument,
} from "./member.utils";

import type {
  UserRole,
} from "@/src/constants/roles";


/*
 * =====================================================
 * GET CURRENT MEMBER
 *
 * Used by RoleProvider.
 * Keep this behavior unchanged.
 * =====================================================
 */

export async function getBusinessMember(
  businessId: string,
  uid: string
): Promise<BusinessMember | null> {
  const memberReference = doc(
    db,
    "businesses",
    businessId,
    "members",
    uid
  );

  const snapshot =
    await getDocFromServer(
      memberReference
    );

  if (!snapshot.exists()) {
    return null;
  }

  return mapMemberDocument(
    snapshot.data()
  );
}


/*
 * =====================================================
 * GET ALL CAFE EMPLOYEES
 * =====================================================
 */

export async function getBusinessMembers(
  businessId: string
): Promise<BusinessMember[]> {
  const membersReference =
    collection(
      db,
      "businesses",
      businessId,
      "members"
    );

  const snapshot =
    await getDocs(
      membersReference
    );

  const members =
    snapshot.docs.map(
      (memberDocument) =>
        mapMemberDocument(
          memberDocument.data()
        )
    );

  /*
   * Owner first
   * Manager second
   * Staff third
   */

  const roleOrder: Record<
    UserRole,
    number
  > = {
    owner: 0,
    manager: 1,
    staff: 2,
  };

  return members.sort(
    (first, second) => {
      const roleDifference =
        roleOrder[first.role] -
        roleOrder[second.role];

      if (
        roleDifference !== 0
      ) {
        return roleDifference;
      }

      return first.name.localeCompare(
        second.name
      );
    }
  );
}


/*
 * =====================================================
 * CREATE EMPLOYEE
 * =====================================================
 */

export interface CreateBusinessMemberInput {
  businessId: string;

  uid: string;

  name: string;

  email: string;

  role:
    | "manager"
    | "staff";

  createdBy: string;
}


export async function createBusinessMember(
  input: CreateBusinessMemberInput
): Promise<void> {
  const uid =
    input.uid.trim();

  const name =
    input.name.trim();

  const email =
    input.email
      .trim()
      .toLowerCase();

  if (!uid) {
    throw new Error(
      "Firebase Authentication UID is required."
    );
  }

  if (!name) {
    throw new Error(
      "Employee name is required."
    );
  }

  if (!email) {
    throw new Error(
      "Employee email is required."
    );
  }

  const memberReference =
    doc(
      db,
      "businesses",
      input.businessId,
      "members",
      uid
    );

  const existingSnapshot =
    await getDoc(
      memberReference
    );

  if (
    existingSnapshot.exists()
  ) {
    throw new Error(
      "This account is already assigned to the café."
    );
  }

  await setDoc(
    memberReference,
    {
      uid,

      businessId:
        input.businessId,

      name,

      email,

      role:
        input.role,

      active:
        true,

      createdBy:
        input.createdBy,

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * UPDATE EMPLOYEE
 * =====================================================
 */

export interface UpdateBusinessMemberInput {
  businessId: string;

  uid: string;

  name: string;

  email: string;

  role:
    | "manager"
    | "staff";

  active: boolean;
}


export async function updateBusinessMember(
  input: UpdateBusinessMemberInput
): Promise<void> {
  const memberReference =
    doc(
      db,
      "businesses",
      input.businessId,
      "members",
      input.uid
    );

  const snapshot =
    await getDoc(
      memberReference
    );

  if (!snapshot.exists()) {
    throw new Error(
      "Employee could not be found."
    );
  }

  const existingData =
    snapshot.data();

  /*
   * Owner account must never be modified
   * through employee management.
   */

  if (
    existingData.role ===
    "owner"
  ) {
    throw new Error(
      "The owner account cannot be modified."
    );
  }

  const name =
    input.name.trim();

  const email =
    input.email
      .trim()
      .toLowerCase();

  if (!name) {
    throw new Error(
      "Employee name is required."
    );
  }

  if (!email) {
    throw new Error(
      "Employee email is required."
    );
  }

  await updateDoc(
    memberReference,
    {
      name,

      email,

      role:
        input.role,

      active:
        input.active,

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * ENABLE / DISABLE EMPLOYEE
 * =====================================================
 */

export async function setBusinessMemberActive(
  businessId: string,
  uid: string,
  active: boolean
): Promise<void> {
  const memberReference =
    doc(
      db,
      "businesses",
      businessId,
      "members",
      uid
    );

  const snapshot =
    await getDoc(
      memberReference
    );

  if (!snapshot.exists()) {
    throw new Error(
      "Employee could not be found."
    );
  }

  if (
    snapshot.data().role ===
    "owner"
  ) {
    throw new Error(
      "The owner account cannot be disabled."
    );
  }

  await updateDoc(
    memberReference,
    {
      active,

      updatedAt:
        serverTimestamp(),
    }
  );
}