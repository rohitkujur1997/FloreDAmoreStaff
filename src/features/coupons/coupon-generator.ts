const TOKEN_CHARACTERS =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

const DISPLAY_CHARACTERS =
  "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const TOKEN_LENGTH = 24;

function randomString(
  characters: string,
  length: number
): string {
  let result = "";

  for (
    let index = 0;
    index < length;
    index++
  ) {
    const randomIndex =
      Math.floor(
        Math.random() *
          characters.length
      );

    result +=
      characters[randomIndex];
  }

  return result;
}

export function generateCouponToken(): string {
  return randomString(
    TOKEN_CHARACTERS,
    TOKEN_LENGTH
  );
}

export function generateDisplayCode(): string {
  return `FDA-${randomString(
    DISPLAY_CHARACTERS,
    4
  )}-${randomString(
    DISPLAY_CHARACTERS,
    4
  )}`;
}

export interface GeneratedCouponIdentity {
  token: string;
  displayCode: string;
}

export function generateCouponIdentities(
  quantity: number
): GeneratedCouponIdentity[] {
  const tokens =
    new Set<string>();

  const displayCodes =
    new Set<string>();

  const coupons:
    GeneratedCouponIdentity[] = [];

  while (
    coupons.length < quantity
  ) {
    const token =
      generateCouponToken();

    const displayCode =
      generateDisplayCode();

    if (
      tokens.has(token) ||
      displayCodes.has(
        displayCode
      )
    ) {
      continue;
    }

    tokens.add(token);

    displayCodes.add(
      displayCode
    );

    coupons.push({
      token,
      displayCode,
    });
  }

  return coupons;
}