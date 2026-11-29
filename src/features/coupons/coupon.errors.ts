import { FirebaseError } from "firebase/app";

export function getCouponErrorMessage(
  error: unknown
): string {
  if (!(error instanceof FirebaseError)) {
    if (error instanceof Error) {
      return error.message;
    }

    return "Unable to process this coupon.";
  }

  switch (error.code) {
    case "functions/unauthenticated":
      return "Your login session has expired. Sign in again.";

    case "functions/permission-denied":
      return "You do not have permission to redeem coupons.";

    case "functions/not-found":
      return "This coupon does not exist.";

    case "functions/already-exists":
      return "This coupon has already been redeemed.";

    case "functions/failed-precondition":
      return error.message ||
        "This coupon cannot currently be redeemed.";

    case "functions/invalid-argument":
      return "The scanned QR code is not a valid coupon.";

    case "functions/unavailable":
      return "The redemption service is temporarily unavailable.";

    case "functions/deadline-exceeded":
      return "The request took too long. Check your connection.";

    default:
      return error.message ||
        "Unable to redeem this coupon.";
  }
}