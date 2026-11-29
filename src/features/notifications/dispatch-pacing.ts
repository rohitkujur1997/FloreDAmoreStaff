// Shared across effect remounts and branch switches; does not alter SDK backoff.
export function createDispatchPacing(now = Date.now) {
  let nextAttempt = 0;
  let failures = 0;
  let busy = false;
  return {
    begin() {
      if (busy || now() < nextAttempt) return false;
      busy = true;
      return true;
    },
    success(hadWork: boolean) {
      failures = 0;
      nextAttempt = now() + (hadWork ? 30_000 : 300_000);
      busy = false;
    },
    failure(error: unknown) {
      failures++;
      const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
      nextAttempt = now() + (code === 'resource-exhausted' || code === 'firestore/resource-exhausted'
        ? 1_800_000 : Math.min(300_000, 30_000 * 2 ** Math.min(failures - 1, 4)));
      busy = false;
    },
  };
}
