import type {
    CreateCampaignInput,
} from "./campaign.types";

export interface CampaignValidationResult {
  valid: boolean;
  message?: string;
}

export function validateCampaign(
  input: CreateCampaignInput
): CampaignValidationResult {
  if (!["public", "private"].includes(input.audience) || !["percentage", "flat"].includes(input.discountType)) return { valid: false, message: "Invalid offer or coupon type." };
  if (!Number.isFinite(input.validFrom.getTime()) || !Number.isFinite(input.validUntil.getTime())) return { valid: false, message: "Enter valid start and end dates." };
  if (!input.name.trim()) {
    return {
      valid: false,
      message:
        "Campaign name is required.",
    };
  }

  if (!input.offerTitle.trim()) {
    return {
      valid: false,
      message:
        "Offer title is required.",
    };
  }

  if (!input.offerDescription.trim()) {
    return {
      valid: false,
      message:
        "Offer description is required.",
    };
  }

  if (
    !Number.isFinite(
      input.discountValue
    ) ||
    input.discountValue <= 0
  ) {
    return {
      valid: false,
      message:
        "Discount value must be greater than 0.",
    };
  }

  if (
    input.discountType ===
      "percentage" &&
    input.discountValue > 100
  ) {
    return {
      valid: false,
      message:
        "Percentage discount cannot exceed 100%.",
    };
  }

  if (
    !Number.isFinite(
      input.minimumOrder
    ) ||
    input.minimumOrder < 0
  ) {
    return {
      valid: false,
      message:
        "Minimum order cannot be negative.",
    };
  }

  if (
    input.validUntil.getTime() <=
    input.validFrom.getTime()
  ) {
    return {
      valid: false,
      message:
        "Campaign end date must be after the start date.",
    };
  }

  return {
    valid: true,
  };
}