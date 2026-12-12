import { shouldUseLocalData } from "@/src/features/offline/connectivity";
import { requireSyncedOrder, runPosTransaction } from "@/src/features/offline/pos-store";
import { CUSTOMER_BILL_FIELDS } from "../customers/customer.types";
import type { CafeOrder } from "../orders/order.types";
import { discountedAddedTax, undiscountedOrderTax } from "../billing/receipt-tax";
import { couponMatchesBranch, SHARED_CATALOG_ID } from "@/src/constants/business";
import {
    doc,
    getDoc,
    runTransaction,
    serverTimestamp,
    Timestamp,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import {
    calculateCouponDiscount,
    roundMoney,
} from "./coupon-discount.utils";

import {
    extractCouponToken,
} from "./coupon-token.utils";

import {
    getCouponByDisplayCode,
    getCouponByToken,
} from "./coupon.service";

import type {
    AppliedOrderCoupon,
    CouponValidationResult,
    PosCouponCampaign,
    PosCouponDocument,
} from "./pos-coupon.types";


/*
 * =====================================================
 * RESOLVE COUPON DOCUMENT
 * =====================================================
 */

function mapCouponToPosCoupon(
  coupon: {
    token: string;
    businessId: string;
    campaignId: string | null;
    displayCode: string;
    offerLabel: string;
    minimumOrderAmount: number;
    status: string;
    redemptionCount: number;
    maximumRedemptions: number;
    validFrom: Timestamp | null;
    expiresAt: Timestamp | null;
  }
): PosCouponDocument {
  /*
   * POS discounts require a campaign because
   * campaign contains the discount configuration.
   */

  if (
    !coupon.campaignId
  ) {
    throw new Error(
      "Coupon is not linked to a valid campaign."
    );
  }

  if (
    !coupon.validFrom
  ) {
    throw new Error(
      "Coupon has no valid start date."
    );
  }

  if (
    !coupon.expiresAt
  ) {
    throw new Error(
      "Coupon has no expiry date."
    );
  }

  return {
    token:
      coupon.token,

    businessId:
      coupon.businessId,

    campaignId:
      coupon.campaignId,

    displayCode:
      coupon.displayCode,

    offerLabel:
      coupon.offerLabel,

    minimumOrderAmount:
      coupon.minimumOrderAmount,

    status:
      coupon.status,

    redemptionCount:
      coupon.redemptionCount,

    maximumRedemptions:
      coupon.maximumRedemptions,

    validFrom:
      coupon.validFrom,

    expiresAt:
      coupon.expiresAt,
  };
}


/*
 * =====================================================
 * RESOLVE POS COUPON
 * =====================================================
 *
 * Supports:
 *
 * 1. Firestore coupon token
 * 2. Coupon URL
 * 3. Visible display code
 *
 * Examples:
 *
 * abc123xyz...
 *
 * https://example.com/c/abc123xyz...
 *
 * FDA-ABCD-EFGH
 * =====================================================
 */

async function getCoupon({
  businessId,
  couponInput,
}: {
  businessId: string;
  couponInput: string;
}): Promise<PosCouponDocument> {
  const rawValue =
    couponInput.trim();

  if (
    !rawValue
  ) {
    throw new Error(
      "Coupon code is required."
    );
  }


  /*
   * ===================================================
   * TRY QR URL / TOKEN
   * ===================================================
   */

  const extractedToken =
    extractCouponToken(
      rawValue
    );

  if (
    extractedToken
  ) {
    const coupon =
      await getCouponByToken(
        extractedToken
      );

    if (
      coupon
    ) {
      return mapCouponToPosCoupon(
        coupon
      );
    }
  }


  /*
   * ===================================================
   * TRY DISPLAY CODE
   * ===================================================
   */

  const couponByDisplayCode =
    await getCouponByDisplayCode(
      rawValue,
      businessId
    );

  if (
    couponByDisplayCode
  ) {
    return mapCouponToPosCoupon(
      couponByDisplayCode
    );
  }


  /*
   * ===================================================
   * NOT FOUND
   * ===================================================
   */

  throw new Error(
    "Coupon not found."
  );
}


/*
 * =====================================================
 * GET CAMPAIGN
 * =====================================================
 */

async function getCouponCampaign({
  businessId,
  campaignId,
}: {
  businessId: string;
  campaignId: string;
}): Promise<PosCouponCampaign> {
  const reference =
    doc(
      db,
      "businesses",
      businessId,
      "campaigns",
      campaignId
    );

  const snapshot =
    await getDoc(
      reference
    );

  if (
    !snapshot.exists()
  ) {
    throw new Error(
      "Coupon campaign not found."
    );
  }

  const data =
    snapshot.data();


  /*
   * ===================================================
   * DISCOUNT TYPE
   * ===================================================
   */

  if (
    data.discountType !==
      "percentage" &&
    data.discountType !==
      "flat"
  ) {
    throw new Error(
      "Invalid coupon discount type."
    );
  }


  /*
   * ===================================================
   * DISCOUNT VALUE
   * ===================================================
   */

  if (
    typeof data.discountValue !==
      "number"
  ) {
    throw new Error(
      "Invalid coupon discount value."
    );
  }

  if (
    data.discountValue <=
    0
  ) {
    throw new Error(
      "Coupon discount value must be greater than zero."
    );
  }


  /*
   * ===================================================
   * CAMPAIGN RESULT
   * ===================================================
   */

  return {
    discountType:
      data.discountType,

    discountValue:
      data.discountValue,

    minimumOrder:
      typeof data.minimumOrder ===
        "number"
        ? data.minimumOrder
        : 0,

    offerTitle:
      typeof data.offerTitle ===
        "string"
        ? data.offerTitle
        : "Coupon",
  };
}


/*
 * =====================================================
 * VALIDATE COUPON
 * =====================================================
 */

export async function validateCouponForOrder({
  businessId,
  couponToken,
  subtotal,
  taxTotal,
}: {
  businessId: string;

  couponToken: string;

  subtotal: number;

  taxTotal: number;
}): Promise<CouponValidationResult> {
  if (shouldUseLocalData()) throw new Error("Connect to the internet to verify this coupon.");
  const normalizedToken =
    couponToken.trim();

  if (
    !normalizedToken
  ) {
    throw new Error(
      "Enter a coupon code."
    );
  }


  /*
   * ===================================================
   * ORDER AMOUNT
   * ===================================================
   */

  if (
    typeof subtotal !==
      "number" ||
    subtotal <
      0
  ) {
    throw new Error(
      "Invalid order subtotal."
    );
  }

  if (
    typeof taxTotal !==
      "number" ||
    taxTotal <
      0
  ) {
    throw new Error(
      "Invalid order tax amount."
    );
  }


  /*
   * ===================================================
   * COUPON
   * ===================================================
   */

  const coupon =
    await getCoupon({
      businessId,

      couponInput:
        normalizedToken,
    });


  /*
   * ===================================================
   * BUSINESS
   * ===================================================
   */

  if (
    !couponMatchesBranch(coupon.businessId, businessId)
  ) {
    throw new Error(
      "This coupon belongs to another business."
    );
  }


  /*
   * ===================================================
   * STATUS
   * ===================================================
   */

  if (
    coupon.status !==
    "active"
  ) {
    throw new Error(
      "This coupon is no longer active."
    );
  }


  /*
   * ===================================================
   * REDEMPTION LIMIT
   * ===================================================
   */

  if (
    typeof coupon.redemptionCount !==
      "number" ||
    typeof coupon.maximumRedemptions !==
      "number"
  ) {
    throw new Error(
      "Invalid coupon redemption information."
    );
  }

  if (
    coupon.redemptionCount >=
    coupon.maximumRedemptions
  ) {
    throw new Error(
      "This coupon has already been redeemed."
    );
  }


  /*
   * ===================================================
   * DATE VALIDATION
   * ===================================================
   */

  const now =
    Timestamp.now();

  if (
    now.toMillis() <
    coupon.validFrom.toMillis()
  ) {
    throw new Error(
      "This coupon is not active yet."
    );
  }

  if (
    now.toMillis() >
    coupon.expiresAt.toMillis()
  ) {
    throw new Error(
      "This coupon has expired."
    );
  }


  /*
   * ===================================================
   * CAMPAIGN
   * ===================================================
   */

  const campaign =
    await getCouponCampaign({
      businessId: coupon.businessId,

      campaignId:
        coupon.campaignId,
    });


  /*
   * ===================================================
   * MINIMUM ORDER
   * ===================================================
   *
   * We use whichever minimum is higher:
   *
   * coupon.minimumOrderAmount
   *
   * OR
   *
   * campaign.minimumOrder
   * ===================================================
   */

  const couponMinimumOrder =
    typeof coupon.minimumOrderAmount ===
      "number"
      ? coupon.minimumOrderAmount
      : 0;

  const minimumOrder =
    Math.max(
      couponMinimumOrder,
      campaign.minimumOrder
    );

  if (
    subtotal <
    minimumOrder
  ) {
    throw new Error(
      `Minimum order of ₹${minimumOrder.toFixed(
        2
      )} is required for this coupon.`
    );
  }


  /*
   * ===================================================
   * CALCULATE DISCOUNT
   * ===================================================
   */

  const discountAmount =
    calculateCouponDiscount({
      subtotal,

      discountType:
        campaign.discountType,

      discountValue:
        campaign.discountValue,
    });

  if (
    discountAmount <=
    0
  ) {
    throw new Error(
      "This coupon does not provide a valid discount."
    );
  }


  /*
   * ===================================================
   * GRAND TOTAL
   * ===================================================
   *
   * subtotal
   * - coupon discount
   * + tax
   * ===================================================
   */

  const grandTotal =
    roundMoney(
      Math.max(
        0,

        subtotal -
          discountAmount +
          discountedAddedTax(taxTotal, subtotal, discountAmount)
      )
    );


  /*
   * ===================================================
   * APPLIED COUPON SNAPSHOT
   * ===================================================
   */

  const appliedCoupon:
    AppliedOrderCoupon =
      {
        token:
          coupon.token,

        campaignId:
          coupon.campaignId,

        displayCode:
          coupon.displayCode,

        offerLabel:
          coupon.offerLabel,

        discountType:
          campaign.discountType,

        discountValue:
          campaign.discountValue,

        discountAmount,
      };


  /*
   * ===================================================
   * RESULT
   * ===================================================
   */

  return {
    coupon,

    campaign,

    appliedCoupon,

    discountAmount,

    grandTotal,
  };
}


/*
 * =====================================================
 * APPLY COUPON TO POS ORDER
 * =====================================================
 */

export async function applyCouponToOrder({
  businessId,
  orderId,
  couponToken,
}: {
  businessId: string;

  orderId: string;

  couponToken: string;
}): Promise<AppliedOrderCoupon> {
  /*
   * ===================================================
   * ORDER REFERENCE
   * ===================================================
   */

  const orderReference =
    doc(
      db,
      "businesses",
      businessId,
      "orders",
      orderId
    );


  /*
   * ===================================================
   * FIRST ORDER READ
   * ===================================================
   *
   * This gives quick UI validation before entering
   * the Firestore transaction.
   * ===================================================
   */

  const orderSnapshot =
    await getDoc(
      orderReference
    );

  if (
    !orderSnapshot.exists()
  ) {
    throw new Error(
      "Order not found."
    );
  }

  const order =
    orderSnapshot.data();


  /*
   * ===================================================
   * ORDER STATUS
   * ===================================================
   */

  if (
    order.status !==
    "billing"
  ) {
    throw new Error(
      "Coupons can only be applied during billing."
    );
  }


  /*
   * ===================================================
   * EXISTING COUPON
   * ===================================================
   */

  if (
    order.coupon
  ) {
    throw new Error(
      "A coupon is already applied to this order."
    );
  }


  /*
   * ===================================================
   * ORDER VALUES
   * ===================================================
   */

  if (
    typeof order.subtotal !==
      "number"
  ) {
    throw new Error(
      "Invalid order subtotal."
    );
  }

  if (
    typeof order.taxTotal !==
      "number"
  ) {
    throw new Error(
      "Invalid order tax amount."
    );
  }


  /*
   * ===================================================
   * INITIAL COUPON VALIDATION
   * ===================================================
   */

  const validation =
    await validateCouponForOrder({
      businessId,

      couponToken,

      subtotal:
        order.subtotal,

      taxTotal:
        order.taxTotal,
    });


  /*
   * ===================================================
   * REFERENCES
   * ===================================================
   */

  const couponReference =
    doc(
      db,
      "coupons",
      validation.coupon.token
    );

  const campaignReference =
    doc(
      db,
      "businesses",
      validation.coupon.businessId,
      "campaigns",
      validation.coupon.campaignId
    );


  /*
   * This will contain the exact snapshot saved
   * inside the transaction.
   */

  let finalAppliedCoupon:
    AppliedOrderCoupon =
      validation.appliedCoupon;


  /*
   * ===================================================
   * TRANSACTION
   * ===================================================
   */

  await requireSyncedOrder(doc(db, "businesses", businessId, "orders", orderId));
  await runTransaction(
    db,
    async (
      transaction
    ) => {
      /*
       * IMPORTANT:
       *
       * All transaction reads happen before writes.
       */

      const currentOrderSnapshot =
        await transaction.get(
          orderReference
        );

      const currentCouponSnapshot =
        await transaction.get(
          couponReference
        );

      const currentCampaignSnapshot =
        await transaction.get(
          campaignReference
        );


      /*
       * =================================================
       * ORDER EXISTS
       * =================================================
       */

      if (
        !currentOrderSnapshot.exists()
      ) {
        throw new Error(
          "Order not found."
        );
      }


      /*
       * =================================================
       * COUPON EXISTS
       * =================================================
       */

      if (
        !currentCouponSnapshot.exists()
      ) {
        throw new Error(
          "Coupon not found."
        );
      }


      /*
       * =================================================
       * CAMPAIGN EXISTS
       * =================================================
       */

      if (
        !currentCampaignSnapshot.exists()
      ) {
        throw new Error(
          "Coupon campaign not found."
        );
      }


      /*
       * =================================================
       * DATA
       * =================================================
       */

      const currentOrder =
        currentOrderSnapshot.data();

      const currentCoupon =
        currentCouponSnapshot.data();

      const currentCampaign =
        currentCampaignSnapshot.data();

      // Link the account identified by a personal coupon in the same transaction.
      const customerId = typeof currentCoupon.customerId === "string" && currentCoupon.customerId
        ? currentCoupon.customerId : null;
      if (customerId) {
        const customer = (await transaction.get(doc(db, "customers", customerId))).data();
        if (!customer || customer.status !== "active" || !couponMatchesBranch(customer.businessId, businessId)) {
          throw new Error("The coupon customer's account is unavailable.");
        }
        if (currentOrder.customerId && currentOrder.customerId !== customerId) {
          throw new Error("This coupon belongs to a different customer. Remove or change the selected customer first.");
        }
      }



      /*
       * =================================================
       * ORDER STATUS
       * =================================================
       */

      if (
        currentOrder.status !==
        "billing"
      ) {
        throw new Error(
          "Order is no longer in billing."
        );
      }


      /*
       * =================================================
       * EXISTING COUPON
       * =================================================
       */

      if (
        currentOrder.coupon
      ) {
        throw new Error(
          "A coupon has already been applied."
        );
      }


      /*
       * =================================================
       * CURRENT ORDER AMOUNTS
       * =================================================
       */

      if (
        typeof currentOrder.subtotal !==
          "number"
      ) {
        throw new Error(
          "Invalid order subtotal."
        );
      }

      if (
        typeof currentOrder.taxTotal !==
          "number"
      ) {
        throw new Error(
          "Invalid order tax amount."
        );
      }


      /*
       * =================================================
       * COUPON BUSINESS
       * =================================================
       */

      if (
        !couponMatchesBranch(currentCoupon.businessId, businessId)
      ) {
        throw new Error(
          "Coupon belongs to another business."
        );
      }


      /*
       * =================================================
       * CAMPAIGN MATCH
       * =================================================
       */

      if (
        currentCoupon.campaignId !==
        validation.coupon.campaignId
      ) {
        throw new Error(
          "Coupon campaign has changed."
        );
      }


      /*
       * =================================================
       * COUPON STATUS
       * =================================================
       */

      if (
        currentCoupon.status !==
        "active"
      ) {
        throw new Error(
          "Coupon is no longer active."
        );
      }


      /*
       * =================================================
       * REDEMPTION LIMIT
       * =================================================
       */

      if (
        typeof currentCoupon.redemptionCount !==
          "number" ||
        typeof currentCoupon.maximumRedemptions !==
          "number"
      ) {
        throw new Error(
          "Invalid coupon redemption information."
        );
      }

      if (
        currentCoupon.redemptionCount >=
        currentCoupon.maximumRedemptions
      ) {
        throw new Error(
          "Coupon has already been redeemed."
        );
      }


      /*
       * =================================================
       * COUPON DATES
       * =================================================
       */

      if (
        !(
          currentCoupon.validFrom instanceof
          Timestamp
        )
      ) {
        throw new Error(
          "Coupon has an invalid start date."
        );
      }

      if (
        !(
          currentCoupon.expiresAt instanceof
          Timestamp
        )
      ) {
        throw new Error(
          "Coupon has an invalid expiry date."
        );
      }

      const now =
        Timestamp.now();

      if (
        now.toMillis() <
        currentCoupon.validFrom.toMillis()
      ) {
        throw new Error(
          "Coupon is not active yet."
        );
      }

      if (
        now.toMillis() >
        currentCoupon.expiresAt.toMillis()
      ) {
        throw new Error(
          "Coupon has expired."
        );
      }


      /*
       * =================================================
       * CAMPAIGN DISCOUNT TYPE
       * =================================================
       */

      if (
        currentCampaign.discountType !==
          "percentage" &&
        currentCampaign.discountType !==
          "flat"
      ) {
        throw new Error(
          "Invalid coupon discount type."
        );
      }


      /*
       * =================================================
       * CAMPAIGN DISCOUNT VALUE
       * =================================================
       */

      if (
        typeof currentCampaign.discountValue !==
          "number" ||
        currentCampaign.discountValue <=
          0
      ) {
        throw new Error(
          "Invalid coupon discount value."
        );
      }


      /*
       * =================================================
       * MINIMUM ORDER
       * =================================================
       */

      const couponMinimumOrder =
        typeof currentCoupon.minimumOrderAmount ===
          "number"
          ? currentCoupon.minimumOrderAmount
          : 0;

      const campaignMinimumOrder =
        typeof currentCampaign.minimumOrder ===
          "number"
          ? currentCampaign.minimumOrder
          : 0;

      const minimumOrder =
        Math.max(
          couponMinimumOrder,
          campaignMinimumOrder
        );

      if (
        currentOrder.subtotal <
        minimumOrder
      ) {
        throw new Error(
          `Minimum order of ₹${minimumOrder.toFixed(
            2
          )} is required for this coupon.`
        );
      }


      /*
       * =================================================
       * CALCULATE CURRENT DISCOUNT
       * =================================================
       */

      const discountAmount =
        calculateCouponDiscount({
          subtotal:
            currentOrder.subtotal,

          discountType:
            currentCampaign.discountType,

          discountValue:
            currentCampaign.discountValue,
        });

      if (
        discountAmount <=
        0
      ) {
        throw new Error(
          "This coupon does not provide a valid discount."
        );
      }


      /*
       * =================================================
       * GRAND TOTAL
       * =================================================
       */

      const discountedTaxTotal = discountedAddedTax(currentOrder.taxTotal, currentOrder.subtotal, discountAmount);
      const grandTotal =
        roundMoney(
          Math.max(
            0,

            currentOrder.subtotal -
              discountAmount +
              discountedTaxTotal
          )
        );


      /*
       * =================================================
       * FINAL COUPON SNAPSHOT
       * =================================================
       */

      finalAppliedCoupon =
        {
          originalTaxTotal: currentOrder.taxTotal,
          token:
            validation.coupon.token,

          campaignId:
            validation.coupon.campaignId,

          displayCode:
            typeof currentCoupon.displayCode ===
              "string"
              ? currentCoupon.displayCode
              : validation.coupon.displayCode,

          offerLabel:
            typeof currentCoupon.offerLabel ===
              "string"
              ? currentCoupon.offerLabel
              : validation.coupon.offerLabel,

          discountType:
            currentCampaign.discountType,

          discountValue:
            currentCampaign.discountValue,

          discountAmount,
        };


      /*
       * =================================================
       * UPDATE ORDER
       * =================================================
       *
       * IMPORTANT:
       *
       * The coupon itself is NOT redeemed here.
       *
       * Redemption only happens when payment succeeds.
       * =================================================
       */

      transaction.update(
        orderReference,
        {
          ...(customerId ? {
            customerId,
            customerDisplayFields: currentOrder.customerId === customerId && currentOrder.customerDisplayFields?.length
              ? currentOrder.customerDisplayFields : [...CUSTOMER_BILL_FIELDS],
          } : {}),
          coupon:
            finalAppliedCoupon,

          discountTotal:
            discountAmount,

          taxTotal: discountedTaxTotal,
          grandTotal,

          updatedAt:
            serverTimestamp(),
        }
      );
    }
  );


  /*
   * ===================================================
   * RESULT
   * ===================================================
   */

  return finalAppliedCoupon;
}

/** Removing a discount keeps the customer link so the paid bill still reaches their history. */
export async function removeCouponFromOrder({ businessId, orderId }: { businessId: string; orderId: string }) {
  const reference = doc(db, "businesses", businessId, "orders", orderId);
  await runPosTransaction(reference, async transaction => {
    const order = (await transaction.get(reference)).data();
    if (!order || order.businessId !== businessId) throw new Error("Order not found.");
    if (order.status !== "billing") throw new Error("Coupons can only be removed before payment.");
    if (!order.coupon) return;
    const taxTotal = undiscountedOrderTax(order as CafeOrder);
    if (!Number.isFinite(taxTotal) || taxTotal < 0) throw new Error("Invalid order tax amount.");
    transaction.update(reference, {
      coupon: null, discountTotal: 0, taxTotal,
      grandTotal: roundMoney(order.subtotal + taxTotal), updatedAt: serverTimestamp(),
    });
  });
}
