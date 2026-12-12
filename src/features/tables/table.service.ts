import { cachedRead } from "@/src/features/offline/local-data";
import { cachePosDocuments, mergePosRows } from "@/src/features/offline/pos-store";
import { validateTableDetails } from "./table.validation";
import {
    collection,
    doc,
    getDocsFromServer,
    runTransaction,
    serverTimestamp,
    setDoc,
    updateDoc
} from "firebase/firestore";

import {
    auth, db,
} from "@/src/config/firebase";

import type {
    CafeTable,
    CafeTableStatus,
} from "./table.types";

/*
 * =====================================================
 * GET ACTIVE TABLES
 * =====================================================
 */

export async function getCafeTables(
  businessId: string
): Promise<CafeTable[]> {
  const tablesReference =
    collection(
      db,
      "businesses",
      businessId,
      "tables"
    );

  const uid = auth.currentUser?.uid;
  const tables = await cachedRead(`tables/${businessId}`, async () => {
    const snapshot = await getDocsFromServer(tablesReference);
    if (uid) await cachePosDocuments(uid, snapshot.docs);
    return snapshot.docs.map(entry => ({ ...entry.data(), id: entry.id }) as CafeTable);
  });

  return (await mergePosRows(tablesReference.path, tables))
    .filter(
      (table) =>
        table.active === true
    )
    .sort(
      (
        firstTable,
        secondTable
      ) =>
        firstTable.number -
        secondTable.number
    );
}

/*
 * =====================================================
 * CREATE TABLE
 * =====================================================
 *
 * Owner / Manager only from Firestore rules.
 * =====================================================
 */

export interface CreateCafeTableInput {
  businessId: string;

  name: string;

  number: number;

  capacity: number;
}

export async function createCafeTable(
  input: CreateCafeTableInput
): Promise<string> {
  validateTableDetails(input);
  const tableReference =
    doc(
      collection(
        db,
        "businesses",
        input.businessId,
        "tables"
      )
    );

  await setDoc(
    tableReference,
    {
      id:
        tableReference.id,

      businessId:
        input.businessId,

      name:
        input.name.trim(),

      number:
        input.number,

      capacity:
        input.capacity,

      status:
        "available",

      activeOrderId:
        null,

      active:
        true,

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp(),
    }
  );

  return tableReference.id;
}

/*
 * =====================================================
 * UPDATE TABLE STATUS
 * =====================================================
 */

export async function updateCafeTableStatus(
  businessId: string,
  tableId: string,
  status: CafeTableStatus,
  activeOrderId:
    string | null
): Promise<void> {
  const tableReference =
    doc(
      db,
      "businesses",
      businessId,
      "tables",
      tableId
    );

  await updateDoc(
    tableReference,
    {
      status,

      activeOrderId,

      updatedAt:
        serverTimestamp(),
    }
  );
}

export async function updateCafeTable(input: CreateCafeTableInput & { tableId: string }): Promise<void> {
  validateTableDetails(input);
  // Metadata only: preserve the live occupancy and order assignment.
  await updateDoc(doc(db, "businesses", input.businessId, "tables", input.tableId), {
    name: input.name.trim(), number: input.number, capacity: input.capacity,
    updatedAt: serverTimestamp(),
  });
}

// Archive rather than erase: historic orders keep their table references.
export async function deleteCafeTable(businessId: string, tableId: string): Promise<void> {
  const reference = doc(db, "businesses", businessId, "tables", tableId);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists()) throw new Error("This table no longer exists.");
    const table = snapshot.data();
    if (table.status !== "available" || table.activeOrderId != null) {
      throw new Error("Finish or cancel the active order before deleting this table.");
    }
    transaction.update(reference, { active: false, updatedAt: serverTimestamp() });
  });
}
