export type ServiceError = { kind: 'quota' | 'connection' | 'access' | 'session' | 'setup' | 'unknown'; title: string; message: string; action: string; reference: string };
export function describeServiceError(error: unknown): ServiceError {
  const rawCode = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  const code = rawCode.replace(/^(firestore|auth)\//, '');
  const message = (error instanceof Error ? error.message : typeof error === 'string' ? error : '').toLowerCase();
  // Prefer structured codes; message fallback supports older callers without a FirebaseError.
  if (code === 'resource-exhausted' || (!code && /quota exceeded|resource-exhausted/.test(message))) return {
    kind: 'quota', title: 'Café service limit reached', reference: 'RESOURCE_EXHAUSTED',
    message: 'Our shared database has reached a usage limit. Your password and staff account are not the cause. Some café features are temporarily unavailable.',
    action: 'Let the owner know so they can check Firebase usage. If the daily allowance is exhausted, service resumes after it resets or the owner increases the allowance. Clearing cache or reinstalling will not reset this limit.',
  };
  if (['unavailable', 'deadline-exceeded', 'network-request-failed'].includes(code) || (!code && /network|offline|failed to fetch/.test(message))) return {
    kind: 'connection', title: 'Unable to reach the café service', reference: 'CONNECTION_UNAVAILABLE',
    message: 'Your connection or the café service may be temporarily unavailable.', action: 'Check Wi-Fi or mobile data, then try again. You do not need to activate your employee account again.',
  };
  if (code === 'permission-denied') return { kind: 'access', title: 'Access could not be confirmed', reference: 'PERMISSION_DENIED', message: 'The café service did not allow this request.', action: 'Check your selected branch or ask the owner to review your access. This does not mean your password is incorrect.' };
  if (['unauthenticated', 'user-token-expired', 'invalid-user-token'].includes(code)) return { kind: 'session', title: 'Please sign in again', reference: 'SESSION_EXPIRED', message: 'Your sign-in session needs to be renewed.', action: 'Sign out below, then sign in again with your existing account.' };
  if (code === 'failed-precondition') return { kind: 'setup', title: 'Café service needs attention', reference: 'SERVICE_SETUP', message: 'The service could not complete this request because a required condition was not met.', action: 'Ask the owner to check the service configuration. Try again once the issue is resolved.' };
  return { kind: 'unknown', title: 'We couldn’t load your workspace', reference: 'SERVICE_ERROR', message: 'Something went wrong while checking your café access.', action: 'Try again. If it keeps happening, share this screen with the owner. No new employee activation is needed just because this request failed.' };
}
