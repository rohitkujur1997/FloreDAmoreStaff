// Session-only cache preserves Firestore Timestamps without persisting staff data.
export function createReadCache(now = Date.now) {
  const values = new Map<string, { value: unknown; expires: number }>();
  const pending = new Map<string, Promise<unknown>>();
  let generation = 0, hits = 0, fetches = 0;
  return {
    stats: () => ({ entries: values.size, hits, fetches }),
    clear() { generation++; values.clear(); pending.clear(); },
    async get<T>(key: string, fetch: () => Promise<T>): Promise<T> {
      const value = values.get(key);
      if (value && value.expires > now()) { hits++; return value.value as T; }
      if (pending.has(key)) { hits++; return pending.get(key) as Promise<T>; }
      const epoch = generation;
      fetches++;
      const request = fetch().then(result => {
        if (generation === epoch) {
          values.delete(key);
          values.set(key, { value: result, expires: now() + 60_000 });
          while (values.size > 40) values.delete(values.keys().next().value!);
        }
        return result;
      }).finally(() => { if (pending.get(key) === request) pending.delete(key); });
      pending.set(key, request);
      return request;
    },
  };
}
export const staffReadCache = createReadCache();
