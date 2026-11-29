import {
  Timestamp,
  type DocumentData,
} from "firebase/firestore";

import type {
  Campaign,
  CampaignAudience,
  CampaignStatus,
  DiscountType,
} from "./campaign.types";


function mapStatus(
  value: unknown
): CampaignStatus {

  if (
    value === "draft" ||
    value === "scheduled" ||
    value === "active" ||
    value === "paused" ||
    value === "ended" ||
    value === "cancelled"
  ) {

    return value;
  }


  return "draft";
}


function mapDiscountType(
  value: unknown
): DiscountType {

  if (
    value === "percentage" ||
    value === "flat"
  ) {

    return value;
  }


  return "percentage";
}


function mapAudience(
  value: unknown
): CampaignAudience {

  if (
    value === "private"
  ) {

    return "private";
  }


  /*
   * Existing campaigns created before audience
   * was introduced are treated as public.
   */
  return "public";
}


export function mapCampaignDocument(
  id: string,
  data: DocumentData
): Campaign {

  return {

    id,


    businessId:
      typeof data.businessId ===
      "string"
        ? data.businessId
        : "",


    name:
      typeof data.name ===
      "string"
        ? data.name
        : "Untitled Campaign",


    offerTitle:
      typeof data.offerTitle ===
      "string"
        ? data.offerTitle
        : "",


    offerDescription:
      typeof data.offerDescription ===
      "string"
        ? data.offerDescription
        : "",


    audience:
      mapAudience(
        data.audience
      ),


    discountType:
      mapDiscountType(
        data.discountType
      ),


    discountValue:
      typeof data.discountValue ===
      "number"
        ? data.discountValue
        : 0,


    minimumOrder:
      typeof data.minimumOrder ===
      "number"
        ? data.minimumOrder
        : 0,


    validFrom:
      data.validFrom instanceof
      Timestamp
        ? data.validFrom
        : Timestamp.now(),


    validUntil:
      data.validUntil instanceof
      Timestamp
        ? data.validUntil
        : Timestamp.now(),


    status:
      mapStatus(
        data.status
      ),


    createdBy:
      typeof data.createdBy ===
      "string"
        ? data.createdBy
        : "",


    createdAt:
      data.createdAt instanceof
      Timestamp
        ? data.createdAt
        : null,


    updatedAt:
      data.updatedAt instanceof
      Timestamp
        ? data.updatedAt
        : null,
  };
}