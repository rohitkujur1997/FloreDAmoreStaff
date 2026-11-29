export interface QrPlacement {
  /*
   * x and y are relative to the flyer:
   *
   * x = 0.50 means 50% from left
   * y = 0.50 means 50% from top
   *
   * size is relative to flyer WIDTH.
   *
   * The actual QR always remains square.
   */

  x: number;
  y: number;
  size: number;
}

export interface FlyerTemplate {
  id: string;

  name: string;

  /*
   * Local permanent file URI.
   */
  imageUri: string;

  imageWidth: number;
  imageHeight: number;

  mimeType: string;

  qrPlacement: QrPlacement;

  createdAt: string;
  updatedAt: string;
}