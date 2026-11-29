import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";

import type { FlyerTemplate } from "./flyer-template.types";

const MAX_PDF_IMAGE_LONG_EDGE = 1800;
const PDF_IMAGE_QUALITY = 0.8;

export interface OptimizedFlyerImageResult {
  uri: string;
  width: number;
  height: number;
  mimeType: string;
}

export async function optimizeTemplateForPdf(
  template: FlyerTemplate
): Promise<OptimizedFlyerImageResult> {
  const { imageWidth, imageHeight } = template;

  const longEdge = Math.max(
    imageWidth,
    imageHeight
  );

  if (longEdge <= MAX_PDF_IMAGE_LONG_EDGE) {
    return {
      uri: template.imageUri,
      width: imageWidth,
      height: imageHeight,
      mimeType: template.mimeType,
    };
  }

  const scale =
    MAX_PDF_IMAGE_LONG_EDGE / longEdge;

  const targetWidth = Math.round(
    imageWidth * scale
  );

  const targetHeight = Math.round(
    imageHeight * scale
  );

  const result =
    await ImageManipulator.manipulateAsync(
      template.imageUri,
      [
        {
          resize: {
            width: targetWidth,
            height: targetHeight,
          },
        },
      ],
      {
        compress: PDF_IMAGE_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
    mimeType: "image/jpeg",
  };
}

export async function fileToDataUri(
  uri: string,
  mimeType: string
): Promise<string> {
  const base64 =
    await FileSystem.readAsStringAsync(
      uri,
      {
        encoding:
          FileSystem.EncodingType.Base64,
      }
    );

  return `data:${mimeType};base64,${base64}`;
}