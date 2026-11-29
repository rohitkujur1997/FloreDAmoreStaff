import { SHARED_CATALOG_ID } from "@/src/constants/business";
import {
    collection,
    getDocs,
    orderBy,
    query,
    where,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import type {
    FlyerBatch,
    FlyerCoupon,
} from "./flyer.types";

/*
 * -------------------------------------------------------
 * Load completed coupon batches
 * -------------------------------------------------------
 */

export async function getFlyerBatches(
  businessId: string
): Promise<FlyerBatch[]> {
  businessId = SHARED_CATALOG_ID;
  const batchReference =
    collection(
      db,
      "businesses",
      businessId,
      "batches"
    );

  const batchQuery =
    query(
      batchReference,
      where(
        "status",
        "==",
        "completed"
      ),
      orderBy(
        "createdAt",
        "desc"
      )
    );

  const snapshot =
    await getDocs(
      batchQuery
    );

  return snapshot.docs.map(
    (document) => {
      const data =
        document.data();

      return {
        id:
          document.id,

        businessId:
          String(
            data.businessId ?? ""
          ),

        campaignId:
          String(
            data.campaignId ?? ""
          ),

        campaignName:
          String(
            data.campaignName ?? ""
          ),

        quantity:
          Number(
            data.quantity ?? 0
          ),

        generatedCount:
          Number(
            data.generatedCount ?? 0
          ),

        status:
          data.status as FlyerBatch["status"],
      };
    }
  );
}


/*
 * -------------------------------------------------------
 * Load coupons belonging to one batch
 * -------------------------------------------------------
 */

export async function getBatchCoupons(
  businessId: string,
  batchId: string
): Promise<FlyerCoupon[]> {
  businessId = SHARED_CATALOG_ID;
  const couponReference =
    collection(
      db,
      "coupons"
    );

  const couponQuery =
    query(
      couponReference,

      where(
        "businessId",
        "==",
        businessId
      ),

      where(
        "batchId",
        "==",
        batchId
      )
    );

  const snapshot =
    await getDocs(
      couponQuery
    );

  return snapshot.docs.map(
    (document) => {
      const data =
        document.data();

      return {
        token:
          document.id,

        displayCode:
          String(
            data.displayCode ?? ""
          ),

        businessId:
          String(
            data.businessId ?? ""
          ),

        campaignId:
          String(
            data.campaignId ?? ""
          ),

        batchId:
          String(
            data.batchId ?? ""
          ),

        offerLabel:
          String(
            data.offerLabel ?? ""
          ),

        minimumOrderAmount:
          Number(
            data.minimumOrderAmount ?? 0
          ),

        terms:
          String(
            data.terms ?? ""
          ),

        qrValue:
          String(
            data.qrValue ?? ""
          ),
      };
    }
  );
}