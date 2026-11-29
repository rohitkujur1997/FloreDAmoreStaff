export interface FlyerCoupon {
  token: string;

  displayCode: string;

  businessId: string;
  campaignId: string;
  batchId: string;

  offerLabel: string;

  minimumOrderAmount: number;

  terms: string;

  qrValue: string;
}

export interface FlyerBatch {
  id: string;

  businessId: string;

  campaignId: string;
  campaignName: string;

  quantity: number;
  generatedCount: number;

  status:
    | "generating"
    | "completed"
    | "failed";
}