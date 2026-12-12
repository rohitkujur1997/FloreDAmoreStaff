const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', js)(name => { if (name in mocks) return mocks[name]; throw Error(name); }, module, module.exports);
  return module.exports;
}
const { createReadCache } = load('src/cache/read-cache.ts');
test('menu cache shares concurrent reads, expires, and isolates accounts and branches', async () => {
  let now = 0, reads = 0; const cache = createReadCache(() => now); const fetch = async () => ++reads;
  assert.deepEqual(await Promise.all([cache.get('a/one', fetch), cache.get('a/one', fetch)]), [1, 1]);
  assert.equal(await cache.get('a/one', fetch), 1);
  assert.equal(await cache.get('b/one', fetch), 2);
  assert.equal(await cache.get('a/two', fetch), 3);
  now = 60000; assert.equal(await cache.get('a/one', fetch), 4);
});
test('clear blocks late fetches from repopulating and retries failures', async () => {
  const cache = createReadCache(); let finish;
  const request = cache.get('key', () => new Promise(resolve => { finish = resolve; }));
  cache.clear(); finish('old'); await request;
  assert.equal(cache.stats().entries, 0);
  await assert.rejects(cache.get('key', async () => { throw Error('offline'); }));
  assert.equal(await cache.get('key', async () => 'fresh'), 'fresh');
});
test('push registration skips unchanged registrations and writes changed tokens without forbidden reads', async () => {
  const storage = new Map(); let writes = 0, token = 'token-1', effect;
  const mocks = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => { storage.set(key, value); } } },
    'expo-constants': { __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'test' } } } } },
    'expo-device': { isDevice: true },
    'expo-notifications': { setNotificationHandler() {}, getPermissionsAsync: async () => ({ status: 'granted' }), getExpoPushTokenAsync: async () => ({ data: token }) },
    'firebase/firestore': { doc: () => 'tokenRef', serverTimestamp: () => 'now', setDoc: async () => { writes++; } },
    react: { useEffect: fn => { effect = fn; } }, 'react-native': { Platform: { OS: 'ios' } },
    '@/src/features/offline/useOffline': { useOffline: () => false },
    '@/src/config/firebase': { db: {} }, '@/src/features/members/useRole': { useRole: () => ({ businessId: 'real', member: { uid: 'owner', role: 'owner' } }) },
  };
  const { StaffPushRegistration } = load('src/features/notifications/StaffPushRegistration.tsx', mocks);
  async function run() { StaffPushRegistration(); effect(); await new Promise(resolve => setImmediate(resolve)); }
  await run(); assert.equal(writes, 1);
  await run(); assert.equal(writes, 1);
  token = 'token-2'; await run(); assert.equal(writes, 2);
});
