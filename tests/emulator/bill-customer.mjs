import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, updateDoc, getDocs, collection, query, where, serverTimestamp, terminate } from 'firebase/firestore';

// Uses only a local demo project. Start the emulator with firestore.rules on port 8189.
const projectId = 'demo-bill-customer';
const root = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
function value(input) {
  if (input === null) return { nullValue: null };
  if (typeof input === 'boolean') return { booleanValue: input };
  if (Array.isArray(input)) return { arrayValue: { values: input.map(value) } };
  return { stringValue: input };
}
async function seed(path, data) {
  const response = await fetch(`${root}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, input]) => [key, value(input)])) }) });
  assert.equal(response.ok, true, await response.text());
}
const apps = [];
function client(uid) {
  const app = initializeApp({ projectId, apiKey: 'demo-key' }, uid);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8189, { mockUserToken: { sub: uid, user_id: uid } });
  apps.push(db);
  return db;
}
const staff = client('staff');
const stranger = client('stranger');
const selected = { customerId: 'customer', customerDisplayFields: ['firstName', 'email'], updatedAt: serverTimestamp() };
const orderPath = 'businesses/cafe/orders/bill';
const freshOrder = status => seed(orderPath, { businessId: 'cafe', status, id: 'bill' });
async function denied(db, patch) {
  await assert.rejects(updateDoc(doc(db, orderPath), patch), error => error.code === 'permission-denied');
}
try {
  await seed('businesses/cafe/members/staff', { businessId: 'cafe', active: true, role: 'staff' });
  await seed('customers/customer', { businessId: 'cafe', status: 'active', firstName: 'Ada', email: 'ada@example.com' });
  await seed('customers/foreign', { businessId: 'other', status: 'active' });
  await seed('customers/inactive', { businessId: 'cafe', status: 'inactive' });
  await freshOrder('billing');
  await updateDoc(doc(staff, orderPath), selected);
  await updateDoc(doc(staff, orderPath), { customerId: null, customerDisplayFields: [], updatedAt: serverTimestamp() });
  const list = await getDocs(query(collection(staff, 'customers'), where('businessId', '==', 'cafe'), where('status', '==', 'active')));
  assert.equal(list.size, 1);
  await assert.rejects(getDocs(query(collection(stranger, 'customers'), where('businessId', '==', 'cafe'), where('status', '==', 'active'))), error => error.code === 'permission-denied');
  await assert.rejects(getDocs(query(collection(staff, 'customers'), where('businessId', '==', 'other'), where('status', '==', 'active'))), error => error.code === 'permission-denied');
  await denied(stranger, selected);
  for (const patch of [
    { customerId: 'foreign' }, { customerId: 'inactive' }, { customerId: 'missing' },
    { customerDisplayFields: ['phone'] }, { customerDisplayFields: [] },
    { customerDisplayFields: ['email', 'email'] }, { grandTotal: 0 },
    { status: 'paid' }, { businessId: 'other' }, { customerName: 'snapshot' },
    { updatedAt: new Date('2020-01-01') },
  ]) await denied(staff, { ...selected, ...patch });
  for (const status of ['open', 'preparing']) {
    await freshOrder(status);
    await updateDoc(doc(staff, orderPath), selected);
    await denied(stranger, selected);
    await denied(staff, { ...selected, customerId: 'foreign' });
    await denied(staff, { ...selected, status: 'billing' });
    await updateDoc(doc(staff, orderPath), { customerId: null, customerDisplayFields: [], updatedAt: serverTimestamp() });
  }
  for (const status of ['paid', 'cancelled']) {
    await freshOrder(status);
    await denied(staff, selected);
  }
  console.log('PASS: selection, removal, scoped lookup, unauthorized access, invalid fields, stale timestamps, immutable totals and locked orders.');
} finally {
  await Promise.all(apps.map(db => terminate(db)));
}
