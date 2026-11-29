const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { initializeApp, deleteApp } = require('firebase/app');
const authSdk = require('firebase/auth');
const sdk = require('firebase/firestore');
const projectId = 'demo-employee-activation';
const root = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
const clients = [];
async function client(email) {
  const app = initializeApp({ projectId, apiKey: 'demo-key' }, email);
  const auth = authSdk.getAuth(app); authSdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = sdk.getFirestore(app); sdk.connectFirestoreEmulator(db, '127.0.0.1', 8189);
  await authSdk.createUserWithEmailAndPassword(auth, email, 'Password123!');
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync('src/features/account/account.service.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', source)(name => {
    if (name === 'firebase/firestore') return sdk;
    if (name === '@/src/config/firebase') return { auth, db };
    throw Error(name);
  }, module, module.exports);
  const result = { app, auth, db, uid: auth.currentUser.uid, email, api: module.exports }; clients.push(result); return result;
}
async function seed(path, data) {
  const fields = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value === null ? { nullValue: null } : value instanceof Date ? { timestampValue: value.toISOString() } : typeof value === 'boolean' ? { booleanValue: value } : { stringValue: value }]));
  const response = await fetch(`${root}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.ok(response.ok, await response.text());
}
async function member(person, role) {
  await seed(`businesses/flore-damore/members/${person.uid}`, { uid: person.uid, businessId: 'flore-damore', name: role, email: person.email, role, active: true });
}
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
(async () => {
  const owner = await client('spark-owner@example.com'); await member(owner, 'owner');
  const staff = await client('spark-staff@example.com'); await member(staff, 'staff');
  const stranger = await client('spark-stranger@example.com');
  assert.equal(await staff.api.isAccountPaused(staff.uid), false);
  await denied(stranger.api.requestAccountDeletion('flore-damore'));
  await denied(owner.api.requestAccountDeletion('flore-damore'));
  const own = sdk.doc(staff.db, 'staffAccountDeletions', staff.uid);
  const forged = { uid: staff.uid, businessId: 'flore-damore', email: staff.email, status: 'pending', requestedAt: sdk.Timestamp.fromMillis(Date.now() + 86400000), restoredAt: null, restoredBy: null };
  await denied(sdk.setDoc(own, forged));
  await staff.api.requestAccountDeletion('flore-damore');
  assert.equal(await staff.api.isAccountPaused(staff.uid), true);
  await staff.api.requestAccountDeletion('flore-damore'); // lost-response retry
  await denied(sdk.getDocFromServer(sdk.doc(staff.db, 'businesses/flore-damore/members', staff.uid)));
  await denied(staff.api.restoreAccount(staff.uid));
  await denied(sdk.deleteDoc(own));
  await denied(stranger.api.listAccountDeletions());
  await denied(sdk.getDoc(sdk.doc(stranger.db, 'staffAccountDeletions', staff.uid)));
  const pending = (await owner.api.listAccountDeletions()).filter(request => request.kind === "staff");
  assert.equal(pending.length, 1);
  assert.equal(pending[0].uid, staff.uid);
  assert.ok(Math.abs(pending[0].deleteAt - Date.now() - 30 * 86400000) < 15000);
  await owner.api.restoreAccount(staff.uid);
  assert.equal(await staff.api.isAccountPaused(staff.uid), false);
  await sdk.getDocFromServer(sdk.doc(staff.db, 'businesses/flore-damore/members', staff.uid));
  await staff.api.requestAccountDeletion('flore-damore'); // a new request resets the period
  const raw = (await sdk.getDoc(own)).data();
  await seed(`staffAccountDeletions/${staff.uid}`, { ...raw, requestedAt: new Date(Date.now() - 31 * 86400000) });
  await denied(owner.api.restoreAccount(staff.uid));
  assert.equal(await staff.api.isAccountPaused(staff.uid), true);
  await authSdk.signOut(staff.auth);
  await authSdk.signInWithEmailAndPassword(staff.auth, staff.email, 'Password123!');
  assert.equal(await staff.api.isAccountPaused(staff.uid), true, 'Auth login survives; app access stays paused');
  console.log('PASS: Spark request, immediate rule denial, owner recovery, expired-window rejection, Auth unchanged, forged/self-restore/other-user rejection, and retry/re-request.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { for (const c of clients) { await sdk.terminate(c.db); await deleteApp(c.app); } });
