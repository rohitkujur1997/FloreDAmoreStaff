import type {
    CouponDiscountType,
} from "./pos-coupon.types";


/*
 * =====================================================
 * MONEY
 * =====================================================
 */

export function roundMoney(
  value: number
): number {
  return (
    Math.round(
      value * 100
    ) / 100
  );
}


/*
 * =====================================================
 * DISCOUNT
 * =====================================================
 */

export function calculateCouponDiscount({
  subtotal,
  discountType,
  discountValue,
}: {
  subtotal: number;

  discountType:
    CouponDiscountType;

  discountValue:
    number;
}): number {
  if (
    subtotal <= 0
  ) {
    return 0;
  }

  if (
    discountValue <= 0
  ) {
    return 0;
  }

  let discount =
    0;

  if (
    discountType ===
    "percentage"
  ) {
    /*
     * Protect against badly configured
     * percentage campaigns.
     */

    const percentage =
      Math.min(
        discountValue,
        100
      );

    discount =
      subtotal *
      (
        percentage /
        100
      );
  }

  if (
    discountType ===
    "flat"
  ) {
    discount =
      discountValue;
  }

  /*
   * Coupon can never reduce bill
   * below ₹0.
   */

  return roundMoney(
    Math.min(
      discount,
      subtotal
    )
  );
}