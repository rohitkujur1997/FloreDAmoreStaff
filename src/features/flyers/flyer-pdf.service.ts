import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import type { FlyerPrintSettings } from "./flyer-print.types";
import type { FlyerTemplate } from "./flyer-template.types";
import type { FlyerCoupon } from "./flyer.types";

import { buildFlyerPdfHtml } from "./flyer-html";
import {
  fileToDataUri,
  optimizeTemplateForPdf,
} from "./flyer-image.service";
import { resolveFlyerOrientation } from "./flyer-print.types";

export interface GenerateFlyerPdfResult {
  uri: string;
  couponCount: number;
  pageCount: number;
  settings: FlyerPrintSettings;
  pageWidthMm: number;
  pageHeightMm: number;
}

const MAX_COUPONS_PER_PDF = 60;

export async function generateFlyerPdf(
  coupons: FlyerCoupon[],
  template: FlyerTemplate,
  settings: FlyerPrintSettings
): Promise<GenerateFlyerPdfResult> {
  if (coupons.length === 0) {
    throw new Error(
      "This coupon batch is empty."
    );
  }

  if (coupons.length > MAX_COUPONS_PER_PDF) {
    throw new Error(
      `Too many flyers selected at once. Please generate up to ${MAX_COUPONS_PER_PDF} flyers per PDF.`
    );
  }

  const optimizedTemplate =
    await optimizeTemplateForPdf(
      template
    );

  const imageDataUri =
    await fileToDataUri(
      optimizedTemplate.uri,
      optimizedTemplate.mimeType
    );

  const optimizedTemplateForHtml: FlyerTemplate = {
    ...template,
    imageUri: optimizedTemplate.uri,
    imageWidth: optimizedTemplate.width,
    imageHeight: optimizedTemplate.height,
    mimeType: optimizedTemplate.mimeType,
  };

  const html =
    buildFlyerPdfHtml(
      coupons,
      optimizedTemplateForHtml,
      imageDataUri,
      settings
    );

  const result =
    await Print.printToFileAsync({
      html,
      base64: false,
    });

  const pageCount = Math.ceil(
    coupons.length / settings.flyersPerPage
  );

  const pageSize =
    resolveFlyerOrientation(
      settings,
      optimizedTemplate.width,
      optimizedTemplate.height
    );

  return {
    uri: result.uri,
    couponCount: coupons.length,
    pageCount,
    settings,
    pageWidthMm: pageSize.widthMm,
    pageHeightMm: pageSize.heightMm,
  };
}

export async function shareFlyerPdf(
  uri: string
): Promise<void> {
  const available =
    await Sharing.isAvailableAsync();

  if (!available) {
    throw new Error(
      "Sharing is unavailable on this device."
    );
  }

  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    dialogTitle:
      "Share Flore D'Amore Flyer PDF",
    UTI: "com.adobe.pdf",
  });
}