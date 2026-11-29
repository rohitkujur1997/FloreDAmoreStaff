export const BUSINESS_ID = "flore-damore";

export const BUSINESS_MAPS_URL = "https://maps.app.goo.gl/Yd2Dcuumfw9URgy78";
// Organization-wide offers/coupons retain the original catalog path for compatibility.
export const SHARED_CATALOG_ID = BUSINESS_ID;
export function couponMatchesBranch(couponBusinessId: string, branchId: string) {
  return couponBusinessId === SHARED_CATALOG_ID || couponBusinessId === branchId;
}
