export function getAccountErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
  switch (code) {
    case 'unavailable':
    case 'deadline-exceeded':
      return 'Unable to confirm the request. Check your connection and try again. Contact the owner to check whether your app access is paused.';
    case 'unauthenticated':
      return 'Please sign out and sign in again, then retry.';
    case 'permission-denied':
      return 'This request was not permitted. The owner should check the account-request rules and recovery deadline.';
    default:
      return error instanceof Error && !code ? error.message : 'Unable to complete this request. Please try again or contact the café owner.';
  }
}
