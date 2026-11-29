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
  firestore.connectFirestoreEmulator(db, hostname, Number(port), uid ? { mockUserToken: { sub: uid, user_id: uid, email: `${uid}@example.com`, email_verified: true } } : {});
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
    if (name === '@/src/config/firebase') return { db };
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts', db);
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '../..'), path.resolve(path.dirname(full), name + '.ts')), db);
    return require(name);
  }, module, module.exports);
  return module.exports;
}
const denied = promise => assert.rejects(promise, error => error.code === 'permission-denied');
let manager, owner, staff, customer, disabled, outsider, anonymous;
before(async () => {
  manager = client('manager'); owner = client('owner'); staff = client('staff'); customer = client('customer'); disabled = client('disabled'); outsider = client('outsider'); anonymous = client(null);
  for (const [uid, role, active, businessId] of [['manager', 'manager', true, 'team-cafe'], ['owner', 'owner', true, 'team-cafe'], ['staff', 'staff', true, 'team-cafe'], ['disabled', 'manager', false, 'team-cafe'], ['outsider', 'manager', true, 'other-cafe']]) {
    await seed(`businesses/${businessId}/members/${uid}`, { uid, businessId, role, active, name: uid, email: `${uid}@example.com`, createdBy: 'owner', createdAt: new Date(), updatedAt: new Date() });
  }
  await seed('customers/customer', { businessId: 'team-cafe', status: 'active' });
  await seed('businesses/team-cafe/invitations/pending', { businessId: 'team-cafe', name: 'New employee', email: 'new@example.com', role: 'staff', status: 'pending', createdBy: 'owner', acceptedBy: null });
});
after(async () => { for (const { db, app } of clients) { await firestore.terminate(db); await deleteApp(app); } });
test('manager loads branch team with the real service without reading invitations', async () => {
  const directory = load('src/features/members/member-directory.service.ts', manager);
  const result = await directory.getTeamDirectory('team-cafe', false);
  assert.deepEqual(result.members.map(member => member.uid), ['owner', 'disabled', 'manager', 'staff']);
  assert.deepEqual(result.invitations, []);
  await firestore.getDoc(firestore.doc(manager, 'businesses/team-cafe/members/staff'));
  await denied(firestore.getDocs(firestore.collection(manager, 'businesses/team-cafe/invitations')));
});
test('team visibility is branch-scoped and not granted to ordinary staff or customers', async () => {
  for (const db of [staff, customer, disabled, outsider, anonymous]) await denied(firestore.getDocs(firestore.collection(db, 'businesses/team-cafe/members')));
  await denied(firestore.getDocs(firestore.collection(manager, 'businesses/other-cafe/members')));
  await denied(firestore.getDoc(firestore.doc(manager, 'businesses/other-cafe/members/outsider')));
  await firestore.getDoc(firestore.doc(staff, 'businesses/team-cafe/members/staff'));
});
test('manager cannot invite, change roles or disable members; owner retains management', async () => {
  await denied(firestore.updateDoc(firestore.doc(manager, 'businesses/team-cafe/members/staff'), { active: false }));
  await denied(firestore.updateDoc(firestore.doc(manager, 'businesses/team-cafe/members/manager'), { role: 'owner' }));
  await denied(firestore.setDoc(firestore.doc(manager, 'businesses/team-cafe/invitations/new'), { businessId: 'team-cafe', name: 'New', email: 'new@example.com', role: 'staff', status: 'pending', createdBy: 'manager', createdAt: firestore.serverTimestamp(), acceptedBy: null, acceptedAt: null }));
  await firestore.updateDoc(firestore.doc(owner, 'businesses/team-cafe/members/staff'), { name: 'Updated employee', updatedAt: firestore.serverTimestamp() });
  const directory = load('src/features/members/member-directory.service.ts', owner);
  assert.equal((await directory.getTeamDirectory('team-cafe', true)).invitations.length, 1);
});
test('staff highlights appear in customer queries and can be preserved or removed', async () => {
  const menu = load('src/features/menu/menu.service.ts', manager);
  const categoryId = await menu.createMenuCategory({ businessId: 'team-cafe', name: 'Coffee', sortOrder: 1 });
  const id = await menu.createMenuItem({ businessId: 'team-cafe', categoryId, name: 'Latte', price: 140, sortOrder: 1, imageUrl: 'https://example.com/latte.jpg', videoUrl: 'https://example.com/latte.mp4', gifUrl: 'https://example.com/latte.gif', popular: true });
  const query = firestore.query(firestore.collection(customer, 'businesses/team-cafe/menuItems'), firestore.where('businessId', '==', 'team-cafe'), firestore.where('active', '==', true));
  const published = (await firestore.getDocs(query)).docs.find(doc => doc.id === id);
  assert.equal(published.get('videoUrl'), 'https://example.com/latte.mp4');
  assert.equal(published.get('gifUrl'), 'https://example.com/latte.gif');
  assert.equal(published.get('popular'), true);
  assert.equal(published.get('imageUrl'), 'https://example.com/latte.jpg');
  const item = (await menu.getMenuItems('team-cafe')).find(item => item.id === id);
  assert.equal(item.videoUrl, 'https://example.com/latte.mp4');
  const { imageUrl, videoUrl, gifUrl, popular, ...withoutHighlights } = item;
  await menu.updateMenuItem({ ...withoutHighlights, itemId: id, name: 'Iced latte' });
  assert.equal((await firestore.getDoc(published.ref)).get('videoUrl'), videoUrl);
  assert.equal((await firestore.getDoc(published.ref)).get('gifUrl'), gifUrl);
  assert.equal((await firestore.getDoc(published.ref)).get('popular'), popular);
  await menu.updateMenuItem({ ...item, itemId: id, videoUrl: '', gifUrl: '', popular: false });
  assert.equal((await firestore.getDoc(published.ref)).get('videoUrl'), null);
  const cleared = await firestore.getDoc(published.ref);
  assert.equal(cleared.get('gifUrl'), null);
  assert.equal(cleared.get('popular'), false);
  assert.equal(cleared.get('imageUrl'), imageUrl);
  const managerDish = firestore.doc(manager, 'businesses/team-cafe/menuItems', id);
  await denied(firestore.updateDoc(managerDish, { gifUrl: 'http://example.com/dish.gif', updatedAt: firestore.serverTimestamp() }));
  await denied(firestore.updateDoc(managerDish, { popular: 'true', updatedAt: firestore.serverTimestamp() }));

  await denied(firestore.updateDoc(firestore.doc(staff, 'businesses/team-cafe/menuItems', id), { videoUrl: 'https://example.com/other.mp4', updatedAt: firestore.serverTimestamp() }));
  await denied(firestore.updateDoc(published.ref, { videoUrl: 'https://example.com/other.mp4' }));
});

test('primary-branch manager can add dishes and edit imported dishes without metadata', async () => {
  const businessId = 'flore-damore';
  await seed(`businesses/${businessId}/members/manager`, { businessId, role: 'manager', active: true });
  const menu = load('src/features/menu/menu.service.ts', manager);
  const categoryId = await menu.createMenuCategory({ businessId, name: 'Tea', sortOrder: 1 });
  const newId = await menu.createMenuItem({ businessId, categoryId, name: 'New tea', price: 100, sortOrder: 1 });
  const legacyPath = `businesses/${businessId}/menuItems/imported-tea`;
  await seed(legacyPath, { businessId, categoryId, name: 'Imported tea', price: 90, sortOrder: 2, active: true, available: true });

  for (const id of [newId, 'imported-tea']) {
    const item = (await menu.getMenuItems(businessId)).find(item => item.id === id);
    await menu.updateMenuItem({ ...item, itemId: id, name: 'Updated tea', price: 120, imageUrl: '', videoUrl: '' });
    const ref = firestore.doc(manager, `businesses/${businessId}/menuItems/${id}`);
    assert.equal((await firestore.getDoc(ref)).get('price'), 120);
    await denied(firestore.updateDoc(ref, { id: 'replacement', updatedAt: firestore.serverTimestamp() }));
    await denied(firestore.updateDoc(ref, { createdAt: firestore.serverTimestamp(), updatedAt: firestore.serverTimestamp() }));
    await denied(firestore.updateDoc(ref, { businessId: 'other-cafe', updatedAt: firestore.serverTimestamp() }));
    for (const db of [staff, disabled, outsider, anonymous]) {
      await denied(firestore.updateDoc(firestore.doc(db, ref.path), { name: 'Unauthorized', updatedAt: firestore.serverTimestamp() }));
    }
  }
  const legacy = (await firestore.getDoc(firestore.doc(manager, legacyPath))).data();
  assert.equal(Object.hasOwn(legacy, 'id'), false);
  assert.equal(Object.hasOwn(legacy, 'createdAt'), false);
});
