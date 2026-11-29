import qrcode from "qrcode-generator";

import type {
  FlyerCoupon,
} from "./flyer.types";

import type {
  FlyerTemplate,
} from "./flyer-template.types";

import type {
  FlyerPrintSettings,
} from "./flyer-print.types";

import {
  resolveFlyerOrientation,
} from "./flyer-print.types";


function escapeAttribute(
  value: string
): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}


function createQrDataUri(
  value: string
): string {
  const qr =
    qrcode(
      0,
      "M"
    );

  qr.addData(
    value
  );

  qr.make();

  return qr.createDataURL(
    5,
    2
  );
}


function getPreserveAspectRatio(
  fitMode:
    FlyerPrintSettings["fitMode"]
): string {
  switch (
    fitMode
  ) {
    case "fit":
      return "xMidYMid meet";

    case "stretch":
      return "none";

    case "fill":
    default:
      return "xMidYMid slice";
  }
}


function buildFlyerSvg(
  coupon: FlyerCoupon,
  template: FlyerTemplate,
  imageDataUri: string,
  settings: FlyerPrintSettings
): string {
  const width =
    template.imageWidth;

  const height =
    template.imageHeight;


  const qrSize =
    template.qrPlacement.size *
    width;


  const qrX =
    template.qrPlacement.x *
    width;


  const qrY =
    template.qrPlacement.y *
    height;


  const qrDataUri =
    createQrDataUri(
      coupon.qrValue
    );


  const preserveAspectRatio =
    getPreserveAspectRatio(
      settings.fitMode
    );


  return `
    <svg
      class="flyer-svg"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 ${width} ${height}"
      preserveAspectRatio="${preserveAspectRatio}"
    >

      <image
        href="${escapeAttribute(
          imageDataUri
        )}"
        x="0"
        y="0"
        width="${width}"
        height="${height}"
        preserveAspectRatio="${preserveAspectRatio}"
      />

      <rect
        x="${qrX}"
        y="${qrY}"
        width="${qrSize}"
        height="${qrSize}"
        fill="#ffffff"
      />

      <image
        href="${escapeAttribute(
          qrDataUri
        )}"
        x="${qrX}"
        y="${qrY}"
        width="${qrSize}"
        height="${qrSize}"
        preserveAspectRatio="xMidYMid meet"
      />

    </svg>
  `;
}


function chunkCoupons(
  coupons: FlyerCoupon[],
  count: number
): FlyerCoupon[][] {
  const pages:
    FlyerCoupon[][] =
    [];

  for (
    let index = 0;
    index <
    coupons.length;
    index += count
  ) {
    pages.push(
      coupons.slice(
        index,
        index + count
      )
    );
  }

  return pages;
}


function getGridStyle(
  flyersPerPage:
    number,
  orientation:
    "portrait" |
    "landscape"
): string {
  if (
    flyersPerPage === 1
  ) {
    return `
      grid-template-columns: 1fr;
      grid-template-rows: 1fr;
    `;
  }


  if (
    flyersPerPage === 2
  ) {
    if (
      orientation ===
      "landscape"
    ) {
      return `
        grid-template-columns:
          repeat(2, minmax(0, 1fr));

        grid-template-rows:
          minmax(0, 1fr);
      `;
    }


    return `
      grid-template-columns:
        minmax(0, 1fr);

      grid-template-rows:
        repeat(2, minmax(0, 1fr));
    `;
  }


  return `
    grid-template-columns:
      repeat(2, minmax(0, 1fr));

    grid-template-rows:
      repeat(2, minmax(0, 1fr));
  `;
}


export function buildFlyerPdfHtml(
  coupons: FlyerCoupon[],
  template: FlyerTemplate,
  imageDataUri: string,
  settings: FlyerPrintSettings
): string {
  const page =
    resolveFlyerOrientation(
      settings,
      template.imageWidth,
      template.imageHeight
    );


  const pages =
    chunkCoupons(
      coupons,
      settings.flyersPerPage
    );


  const gridStyle =
    getGridStyle(
      settings.flyersPerPage,
      page.orientation
    );


  const gapMm =
    settings.flyersPerPage >
    1
      ? 2
      : 0;


  const pagesHtml =
    pages
      .map(
        (
          pageCoupons,
          pageIndex
        ) => {
          const slots =
            Array.from({
              length:
                settings.flyersPerPage,
            })
              .map(
                (
                  _,
                  slotIndex
                ) => {
                  const coupon =
                    pageCoupons[
                      slotIndex
                    ];


                  if (
                    !coupon
                  ) {
                    return `
                      <div
                        class="flyer-slot flyer-slot--empty"
                      ></div>
                    `;
                  }


                  return `
                    <div
                      class="flyer-slot"
                    >
                      ${buildFlyerSvg(
                        coupon,
                        template,
                        imageDataUri,
                        settings
                      )}
                    </div>
                  `;
                }
              )
              .join("");


          return `
            <section
              class="pdf-page"
              data-page="${
                pageIndex +
                1
              }"
            >
              ${slots}
            </section>
          `;
        }
      )
      .join("");


  return `
<!DOCTYPE html>

<html>

<head>

<meta
  charset="utf-8"
/>

<meta
  name="viewport"
  content="
    width=device-width,
    initial-scale=1
  "
/>


<style>

  @page {
    size:
      ${page.widthMm}mm
      ${page.heightMm}mm;

    margin: 0;
  }


  html,
  body {
    margin: 0;

    padding: 0;

    width: 100%;

    background:
      #ffffff;
  }


  * {
    box-sizing:
      border-box;
  }


  .pdf-page {
    width:
      ${page.widthMm}mm;

    height:
      ${page.heightMm}mm;

    padding:
      ${settings.marginMm}mm;

    display:
      grid;

    ${gridStyle}

    gap:
      ${gapMm}mm;

    overflow:
      hidden;

    background:
      #ffffff;

    break-after:
      page;

    page-break-after:
      always;
  }


  .pdf-page:last-child {
    break-after:
      auto;

    page-break-after:
      auto;
  }


  .flyer-slot {
    min-width:
      0;

    min-height:
      0;

    width:
      100%;

    height:
      100%;

    display:
      flex;

    align-items:
      center;

    justify-content:
      center;

    overflow:
      hidden;

    background:
      #ffffff;
  }


  .flyer-slot--empty {
    visibility:
      hidden;
  }


  .flyer-svg {
    display:
      block;

    width:
      100%;

    height:
      100%;

    overflow:
      hidden;
  }

</style>

</head>


<body>

${pagesHtml}

</body>

</html>
  `;
}