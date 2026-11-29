const TOKEN_PATTERN =
  /^[A-Za-z0-9]{20,40}$/;

function validateToken(
  token: string
): string | null {
  const normalized = token.trim();

  if (!TOKEN_PATTERN.test(normalized)) {
    return null;
  }

  return normalized;
}

export function extractCouponToken(
  qrValue: string
): string | null {
  const rawValue = qrValue.trim();

  if (!rawValue) {
    return null;
  }

  try {
    const url = new URL(rawValue);

    const queryToken =
      url.searchParams.get("token") ??
      url.searchParams.get("coupon");

    if (queryToken) {
      return validateToken(
        decodeURIComponent(queryToken)
      );
    }

    const segments = url.pathname
      .split("/")
      .filter(Boolean);

    const couponIndex =
      segments.findIndex(
        (segment) =>
          segment.toLowerCase() === "coupon"
      );

    if (
      couponIndex >= 0 &&
      segments[couponIndex + 1]
    ) {
      return validateToken(
        decodeURIComponent(
          segments[couponIndex + 1]
        )
      );
    }

    const lastSegment =
      segments[segments.length - 1];

    return lastSegment
      ? validateToken(
          decodeURIComponent(lastSegment)
        )
      : null;
  } catch {
    return validateToken(rawValue);
  }
}