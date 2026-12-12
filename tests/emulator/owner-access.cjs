const { shims } = require('./native-shims.cjs');
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { initializeApp, deleteApp } = require('firebase/app');
const firestore = require('firebase/firestore');
const host = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT || 'demo-customer-rules';
if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host) || !projectId.startsWith('demo-')) throw new Error('Run with a local Firestore emulator and a demo project.');
const [hostname, port] = host.split(':');
const root = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`;
const clients = [];
function client(uid) {
  const app = initializeApp({ projectId, apiKey: 'demo-key' }, `team-menu-${uid || 'anonymous'}`);
  const db = firestore.getFirestore(app);
  firestore.connectFirestoreEmulator(db, hostname, Number(port), uid ? { mockUserToken: { sub: uid, user_id: uid, email: `${uid}@example.com`, email_verified: false } } : {});
  clients.push({ db, app });
  return db;
}
function value(input) {
  if (input === null) return { nullValue: null };
  if (input instanceof Date) return { timestampValue: input.toISOString() };
  if (typeof input === 'boolean') return { booleanValue: input };
  if (typeof input === 'number') return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input };
  return { stringValue: input };
}
async function seed(location, data) {
  const response = await fetch(`${root}/${location}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, input]) => [key, value(input)])) }) });
  assert.ok(response.ok, await response.text());
}
function load(file, db) {
  const full = path.resolve(__dirname, '../..', file);
  const output = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (name in shims) return shims[name];
    if (name === '@/src/config/firebase') return { db };
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts', db);
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '../..'), path.resolve(path.dirname(full), name + '.ts')), db);
    return require(name);
  }, module, module.exports);
  return module.exports;
}

after(async () => { for (const { db, app } of clients) { await firestore.terminate(db); await deleteApp(app); } });
test('unverified existing organization owner can enter real and testing branches without employee activation', async () => {
  const db = client('org-owner');
  await seed('businesses/flore-damore/members/org-owner', { uid: 'org-owner', businessId: 'flore-damore', name: 'Owner', email: 'org-owner@example.com', role: 'owner', active: true });
  await seed('organizations/flore-damore/branches/flore-damore', { businessId: 'flore-damore', name: "Flore D'Amore", active: false });
  await seed('organizations/flore-damore/branches/real', { businessId: 'real', name: 'Real café', active: true });
  const access = load('src/features/members/member-access.service.ts', db);
  const branches = await load('src/features/branches/branch.service.ts', db).getCafeBranches();
  assert.ok(branches.some(branch => branch.businessId === 'flore-damore' && branch.active));
  for (const branch of ['flore-damore', 'real']) {
    const member = await access.resolveBusinessMember(branch, 'org-owner');
    assert.equal(member.role, 'owner');
    assert.equal(member.businessId, branch);
    await firestore.setDoc(firestore.doc(db, 'organizations/flore-damore/staffAccess/org-owner'), { businessId: branch });
    await firestore.getDocs(firestore.collection(db, 'businesses', branch, 'orders'));
    await firestore.getDocs(firestore.collection(db, 'businesses', branch, 'menuItems'));
    await firestore.getDocs(firestore.collection(db, 'businesses', branch, 'members'));
    await seed(`businesses/${branch}/menuCategories/coffee`, { id: 'coffee', businessId: branch, name: 'Coffee', active: true, sortOrder: 0, createdAt: new Date(), updatedAt: new Date() });
    await firestore.updateDoc(firestore.doc(db, 'businesses', branch, 'menuCategories/coffee'), { name: 'Coffee updated', updatedAt: firestore.serverTimestamp() });
  }
  assert.equal((await firestore.getDoc(firestore.doc(db, 'businesses/real/members/org-owner'))).exists(), false);
});
