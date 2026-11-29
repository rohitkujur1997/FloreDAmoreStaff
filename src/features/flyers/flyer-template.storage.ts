import AsyncStorage from "@react-native-async-storage/async-storage";

import * as FileSystem from "expo-file-system/legacy";

import type {
    FlyerTemplate,
    QrPlacement,
} from "./flyer-template.types";

function storageKey(businessId: string) {
  return `@flore-damore/flyer-template/${businessId}`;
}

const TEMPLATE_FOLDER =
  `${FileSystem.documentDirectory}flyer-templates/`;

const DEFAULT_QR_PLACEMENT: QrPlacement = {
  /*
   * Starting position roughly matches
   * your current Flore D'Amore flyer.
   *
   * Owner can drag/resize it.
   */
  x: 0.62,
  y: 0.69,
  size: 0.30,
};

async function ensureTemplateFolder() {
  const info =
    await FileSystem.getInfoAsync(
      TEMPLATE_FOLDER
    );

  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(
      TEMPLATE_FOLDER,
      {
        intermediates: true,
      }
    );
  }
}

function extensionFromMimeType(
  mimeType: string
): string {
  switch (mimeType) {
    case "image/png":
      return "png";

    case "image/webp":
      return "webp";

    case "image/jpeg":
    case "image/jpg":
    default:
      return "jpg";
  }
}

export interface SaveFlyerTemplateInput {
  sourceUri: string;

  imageWidth: number;
  imageHeight: number;

  mimeType: string;

  name?: string;
}

export async function createLocalFlyerTemplate(
  businessId: string,
  input: SaveFlyerTemplateInput
): Promise<FlyerTemplate> {
  await ensureTemplateFolder();

  const extension =
    extensionFromMimeType(
      input.mimeType
    );

  const id =
    `flyer-${Date.now()}`;

  const destinationUri =
    `${TEMPLATE_FOLDER}${id}.${extension}`;

  await FileSystem.copyAsync({
    from: input.sourceUri,
    to: destinationUri,
  });

  const now =
    new Date().toISOString();

  const template: FlyerTemplate = {
    id,

    name:
      input.name ??
      "Flore D'Amore Flyer",

    imageUri:
      destinationUri,

    imageWidth:
      input.imageWidth,

    imageHeight:
      input.imageHeight,

    mimeType:
      input.mimeType,

    qrPlacement:
      DEFAULT_QR_PLACEMENT,

    createdAt:
      now,

    updatedAt:
      now,
  };

  await saveFlyerTemplate(
    businessId,
    template
  );

  return template;
}

export async function saveFlyerTemplate(
  businessId: string,
  template: FlyerTemplate
): Promise<void> {
  const updatedTemplate: FlyerTemplate = {
    ...template,

    updatedAt:
      new Date().toISOString(),
  };

  await AsyncStorage.setItem(
    storageKey(businessId),
    JSON.stringify(
      updatedTemplate
    )
  );
}

export async function getSavedFlyerTemplate(
  businessId: string
):
  Promise<FlyerTemplate | null> {
  const value =
    await AsyncStorage.getItem(
      storageKey(businessId)
    );

  if (!value) {
    return null;
  }

  try {
    const template =
      JSON.parse(
        value
      ) as FlyerTemplate;

    const info =
      await FileSystem.getInfoAsync(
        template.imageUri
      );

    if (!info.exists) {
      await AsyncStorage.removeItem(
        storageKey(businessId)
      );

      return null;
    }

    return template;
  } catch {
    return null;
  }
}

export async function deleteFlyerTemplate(
  businessId: string
):
  Promise<void> {
  const template =
    await getSavedFlyerTemplate(businessId);

  if (template) {
    const info =
      await FileSystem.getInfoAsync(
        template.imageUri
      );

    if (info.exists) {
      await FileSystem.deleteAsync(
        template.imageUri,
        {
          idempotent: true,
        }
      );
    }
  }

  await AsyncStorage.removeItem(
    storageKey(businessId)
  );
}
