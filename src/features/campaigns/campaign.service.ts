import { SHARED_CATALOG_ID } from "@/src/constants/business";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

import {
  db,
} from "@/src/config/firebase";

import type {
  Campaign,
  CampaignStatus,
  CreateCampaignInput,
} from "./campaign.types";

import {
  mapCampaignDocument,
} from "./campaign.utils";

import {
  validateCampaign,
} from "./campaign.validation";


/*
 * =====================================================
 * CREATE CAMPAIGN
 * =====================================================
 */

export async function createCampaign(
  input: CreateCampaignInput
): Promise<string> {

  const validation =
    validateCampaign(
      input
    );


  if (
    !validation.valid
  ) {

    throw new Error(
      validation.message ??
      "Invalid campaign."
    );
  }


  const campaignsReference =
    collection(
      db,
      "businesses",
      SHARED_CATALOG_ID,
      "campaigns"
    );


  const documentReference =
    await addDoc(
      campaignsReference,
      {

        /*
         * =============================================
         * OWNERSHIP
         * =============================================
         */

        businessId:
          SHARED_CATALOG_ID,


        /*
         * =============================================
         * CAMPAIGN DETAILS
         * =============================================
         */

        name:
          input.name.trim(),

        offerTitle:
          input.offerTitle.trim(),

        offerDescription:
          input.offerDescription.trim(),


        /*
         * =============================================
         * VISIBILITY
         * =============================================
         */

        audience:
          input.audience,


        /*
         * =============================================
         * DISCOUNT
         * =============================================
         */

        discountType:
          input.discountType,

        discountValue:
          input.discountValue,

        minimumOrder:
          input.minimumOrder,


        /*
         * =============================================
         * VALIDITY
         * =============================================
         */

        validFrom:
          Timestamp.fromDate(
            input.validFrom
          ),

        validUntil:
          Timestamp.fromDate(
            input.validUntil
          ),


        /*
         * Current create screen starts immediately.
         */

        status:
          "active",


        /*
         * =============================================
         * AUDIT
         * =============================================
         */

        createdBy:
          input.createdBy,

        createdAt:
          serverTimestamp(),

        updatedAt:
          serverTimestamp(),
      }
    );


  return documentReference.id;
}


/*
 * =====================================================
 * GET CAMPAIGNS
 * =====================================================
 */

export async function getCampaigns(
  businessId: string
): Promise<Campaign[]> {

  const campaignsReference =
    collection(
      db,
      "businesses",
      SHARED_CATALOG_ID,
      "campaigns"
    );


  const campaignsQuery =
    query(
      campaignsReference,

      orderBy(
        "createdAt",
        "desc"
      )
    );


  const snapshot =
    await getDocs(
      campaignsQuery
    );


  return snapshot.docs.map(
    (
      document
    ) =>
      mapCampaignDocument(
        document.id,
        document.data()
      )
  );
}


/*
 * =====================================================
 * UPDATE CAMPAIGN STATUS
 * =====================================================
 */

export async function updateCampaignStatus(
  businessId: string,
  campaignId: string,
  status: CampaignStatus
): Promise<void> {

  const campaignReference =
    doc(
      db,
      "businesses",
      SHARED_CATALOG_ID,
      "campaigns",
      campaignId
    );


  await updateDoc(
    campaignReference,
    {

      status,

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * DELETE CAMPAIGN
 * =====================================================
 */

export async function deleteCampaign(
  businessId: string,
  campaignId: string
): Promise<void> {

  const campaignReference =
    doc(
      db,
      "businesses",
      SHARED_CATALOG_ID,
      "campaigns",
      campaignId
    );


  await deleteDoc(
    campaignReference
  );
}