const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { initializeApp, deleteApp } = require('firebase/app');
const authSdk = require('firebase/auth');
const sdk = require('firebase/firestore');
const projectId = 'demo-employee-activation';
const root = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
const clients = [];
function load(file, config, extra = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', source)(name => {
    if (name in extra) return extra[name];
    if (name === 'firebase/firestore') return sdk;
    if (name === 'firebase/auth') return authSdk;
    if (['@/src/config/firebase', '@/src/firebase/auth', '@/src/firebase/firestore'].includes(name)) return config;
    throw Error(name);
  }, module, module.exports);
  return module.exports;
}
async function client(email) {
  const app = initializeApp({ projectId, apiKey: 'demo-key' }, email);
  const auth = authSdk.getAuth(app); authSdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = sdk.getFirestore(app); sdk.connectFirestoreEmulator(db, '127.0.0.1', 8189);
  await authSdk.createUserWithEmailAndPassword(auth, email, 'Password123!');
  const events = [];
  const config = { auth, db };
  const api = load(require('node:path').resolve(__dirname, '../../../flore-damore-customer/src/features/account/account.service.ts'), config, {
    '@/src/cache/read-cache': { readCache: { clear: async () => events.push('cache-cleared') } },
    '@/src/features/notifications/notification.service': { unregisterPushToken: async () => events.push('push-removed') },
  });
  const staff = load('src/features/account/account.service.ts', config);
  const result = { app, auth, db, uid: auth.currentUser.uid, email, api, staff, events }; clients.push(result); return result;
}
async function seed(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value === null ? { nullValue: null } : value instanceof Date ? { timestampValue: value.toISOString() } : typeof value === 'boolean' ? { booleanValue: value } : { stringValue: value }]));
  const response = await fetch(`${root}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.ok(response.ok, await response.text());
}
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
(async () => {
  const owner = await client('customer-recovery-owner@example.com');
  await seed(`businesses/flore-damore/members/${owner.uid}`, { uid: owner.uid, businessId: 'flore-damore', name: 'Owner', email: owner.email, role: 'owner', active: true });
  const alice = await client('deleting-customer@example.com');
  const stranger = await client('customer-stranger@example.com');
  for (const c of [alice, owner]) await seed(`customers/${c.uid}`, { businessId: 'flore-damore', status: 'active', email: c.email, firstName: 'Customer' });
  await denied(stranger.api.requestCustomerDeletion());
  await denied(owner.api.requestCustomerDeletion());
  const reference = sdk.doc(alice.db, 'customerAccountDeletions', alice.uid);
  const forged = { uid: alice.uid, email: 'forged@example.com', phone: null, status: 'pending', requestedAt: sdk.serverTimestamp(), restoredAt: null, restoredBy: null };
  await denied(sdk.setDoc(reference, forged));
  await denied(sdk.setDoc(reference, { ...forged, email: alice.email, requestedAt: sdk.Timestamp.fromMillis(Date.now() + 86400000) }));
  await alice.api.requestCustomerDeletion();
  assert.equal(alice.auth.currentUser, null);
  assert.deepEqual(alice.events, ['push-removed', 'cache-cleared']);
  await authSdk.signInWithEmailAndPassword(alice.auth, alice.email, 'Password123!');
  assert.equal(await alice.staff.isAccountPaused(alice.uid), true);
  await denied(sdk.getDocFromServer(sdk.doc(alice.db, 'customers', alice.uid)));
  await denied(alice.staff.restoreAccount(alice.uid, 'customer'));
  await denied(sdk.deleteDoc(reference));
  await denied(sdk.getDoc(sdk.doc(stranger.db, 'customerAccountDeletions', alice.uid)));
  const pending = await owner.staff.listAccountDeletions();
  const request = pending.find(row => row.uid === alice.uid);
  assert.equal(request.kind, 'customer');
  assert.ok(Math.abs(request.deleteAt - Date.now() - 30 * 86400000) < 15000);
  await owner.staff.restoreAccount(alice.uid, 'customer');
  assert.equal(await alice.staff.isAccountPaused(alice.uid), false);
  await sdk.getDocFromServer(sdk.doc(alice.db, 'customers', alice.uid));
  await alice.api.requestCustomerDeletion();
  await seed(`customerAccountDeletions/${alice.uid}`, { uid: alice.uid, email: alice.email, phone: null, status: 'pending', requestedAt: new Date(Date.now() - 31 * 86400000), restoredAt: null, restoredBy: null });
  await denied(owner.staff.restoreAccount(alice.uid, 'customer'));
  console.log('PASS: customer request service, sign-out/cache/push cleanup, owner recovery, preserved Auth, expired deadline, forged identity/time rejection, no self-restoration, shared staff pause.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { for (const c of clients) { await sdk.terminate(c.db); await deleteApp(c.app); } });
