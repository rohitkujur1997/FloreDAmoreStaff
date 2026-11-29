export function isNetworkError(
  error: unknown,
): boolean {
  if (!error) {
    return false;
  }

  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error
      ? String(error.code)
      : "";

  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error).toLowerCase();

  return (
    code === "unavailable" ||
    code === "firestore/unavailable" ||
    code === "network-request-failed" ||
    code === "auth/network-request-failed" ||
    message.includes("network") ||
    message.includes("offline") ||
    message.includes("failed to fetch")
  );
}