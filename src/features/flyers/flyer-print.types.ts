export interface FlyerPrintSize {
  key: "A4" | "A5" | "A6";

  widthMm: number;

  heightMm: number;
}


export const FLYER_PRINT_SIZES: FlyerPrintSize[] = [
  {
    key: "A4",
    widthMm: 210,
    heightMm: 297,
  },

  {
    key: "A5",
    widthMm: 148,
    heightMm: 210,
  },

  {
    key: "A6",
    widthMm: 105,
    heightMm: 148,
  },
];


export type FlyerOrientation =
  | "auto"
  | "portrait"
  | "landscape";


export type FlyerFitMode =
  | "fill"
  | "fit"
  | "stretch";


export type FlyersPerPage =
  | 1
  | 2
  | 4;


export type FlyerMarginMm =
  | 0
  | 3
  | 5;


export interface FlyerPrintSettings {
  printSize: FlyerPrintSize;

  orientation: FlyerOrientation;

  flyersPerPage: FlyersPerPage;

  fitMode: FlyerFitMode;

  marginMm: FlyerMarginMm;
}


export const DEFAULT_FLYER_PRINT_SETTINGS: FlyerPrintSettings = {
  printSize: FLYER_PRINT_SIZES[0],

  orientation: "auto",

  flyersPerPage: 2,

  fitMode: "fill",

  marginMm: 3,
};


export interface ResolvedFlyerPageSize {
  widthMm: number;

  heightMm: number;

  orientation:
    | "portrait"
    | "landscape";
}


export function resolveFlyerOrientation(
  settings: FlyerPrintSettings,
  imageWidth: number,
  imageHeight: number
): ResolvedFlyerPageSize {
  let orientation:
    | "portrait"
    | "landscape";


  if (
    settings.orientation ===
    "auto"
  ) {
    orientation =
      imageWidth >= imageHeight
        ? "landscape"
        : "portrait";
  } else {
    orientation =
      settings.orientation;
  }


  const {
    widthMm,
    heightMm,
  } =
    settings.printSize;


  if (
    orientation ===
    "landscape"
  ) {
    return {
      widthMm:
        Math.max(
          widthMm,
          heightMm
        ),

      heightMm:
        Math.min(
          widthMm,
          heightMm
        ),

      orientation,
    };
  }


  return {
    widthMm:
      Math.min(
        widthMm,
        heightMm
      ),

    heightMm:
      Math.max(
        widthMm,
        heightMm
      ),

    orientation,
  };
}