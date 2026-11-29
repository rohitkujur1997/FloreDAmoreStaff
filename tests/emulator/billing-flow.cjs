const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { initializeApp } = require('firebase/app');
const firestore = require('firebase/firestore');
const projectId = 'demo-bill-customer';
const db = firestore.getFirestore(initializeApp({ projectId, apiKey: 'demo-key' }, 'billing-flow'));
firestore.connectFirestoreEmulator(db, '127.0.0.1', 8189, { mockUserToken: { sub: 'operator', user_id: 'operator' } });
const root = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
const config = { db, auth: { currentUser: { uid: 'operator' } } };
function load(file) {
  const full = path.resolve(__dirname, '../..', file);
  const output = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (name === '@/src/config/firebase') return config;
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts');
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '../..'), path.resolve(path.dirname(full), name + '.ts')));
    return require(name);
  }, module, module.exports);
  return module.exports;
}
function value(input) {
  if (input === null) return { nullValue: null };
  if (input instanceof Date) return { timestampValue: input.toISOString() };
  if (typeof input === 'boolean') return { booleanValue: input };
  if (typeof input === 'number') return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input };
  if (typeof input === 'string') return { stringValue: input };
  if (Array.isArray(input)) return { arrayValue: { values: input.map(value) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(input).map(([key, item]) => [key, value(item)])) } };
}
async function seed(location, data) {
  const result = await fetch(`${root}/${location}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: value(data).mapValue.fields }) });
  assert.ok(result.ok, await result.text());
}
const base = 'businesses/billing-cafe';
const now = new Date();
const item = { id: 'coffee', menuItemId: 'coffee', name: 'Coffee', unitPrice: 100, quantity: 3, sentQuantity: 3, notes: null, lineTotal: 300 };
const order = { id: 'order', businessId: 'billing-cafe', orderNumber: 1, type: 'dine_in', tableId: 'table', tableName: 'Table 1', status: 'preparing', items: [item], subtotal: 300, discountTotal: 0, taxTotal: 0, grandTotal: 300, coupon: null, createdBy: 'operator', createdAt: now, updatedAt: now, paidAt: null, paymentId: null, paymentMethod: null };
let stage = "setup";
(async () => {
  const cleared = await fetch(`http://127.0.0.1:8189/emulator/v1/projects/${projectId}/databases/(default)/documents`, { method: 'DELETE' });
  assert.ok(cleared.ok, 'Clear local demo test fixtures');
  await seed(`${base}/members/operator`, { uid: 'operator', businessId: 'billing-cafe', active: true, role: 'staff', name: 'Owner', email: 'owner@example.com', createdAt: now });
  await seed(`${base}/orders/order`, order);
  await seed(`${base}/tables/table`, { id: 'table', businessId: 'billing-cafe', name: 'Table 1', number: 1, capacity: 4, active: true, status: 'occupied', activeOrderId: 'order', createdAt: now, updatedAt: now });
  const billing = load('src/features/billing/billing.service.ts');
  const orders = load('src/features/orders/order.service.ts');
  const editableItem = { id: 'coffee', menuItemId: 'coffee', name: 'Coffee', unitPrice: 100, quantity: 1, notes: null, lineTotal: 100 };
  const args = { businessId: 'billing-cafe', orderId: 'order', tableId: 'table' };
  const denied = { code: 'permission-denied' };
  await assert.rejects(firestore.updateDoc(firestore.doc(db, `${base}/orders/order`), {
    status: 'ready',
    updatedAt: firestore.serverTimestamp(),
  }), denied);
  await assert.rejects(firestore.setDoc(firestore.doc(db, `${base}/kots/blocked`), {
    orderId: 'order',
  }), denied);
  await orders.saveOrderItems({ businessId: args.businessId, orderId: args.orderId, items: [{ ...editableItem }] });
  assert.equal((await orders.getOrder(args.businessId, args.orderId)).grandTotal, 100);
  stage = "legacy checkout";
  await billing.startBilling(args);
  assert.equal((await firestore.getDoc(firestore.doc(db, `${base}/orders/order`))).get('status'), 'billing');
  assert.equal((await firestore.getDoc(firestore.doc(db, `${base}/tables/table`))).get('status'), 'billing');
  await billing.startBilling(args);
  stage = "legacy payment";
  await billing.completePayment({ businessId: 'billing-cafe', orderId: 'order', userId: 'operator', method: 'cash' });
  await seed('customers/analytics-customer', { businessId: 'billing-cafe', status: 'active', firstName: 'Current', lastName: 'Name', email: 'current@example.com' });
  await seed(`${base}/orders/history`, { ...order, id: 'history', status: 'paid', tableId: null, customerId: 'analytics-customer', orderNumber: 2, paidAt: now, coupon: { token: 'history-coupon', displayCode: 'SAVE10' } });
  await seed('coupons/history-coupon', { businessId: 'billing-cafe', displayCode: 'SAVE10', offerLabel: 'Coffee offer', status: 'redeemed' });
  await seed(`${base}/redemptions/history-coupon`, { businessId: 'billing-cafe', couponToken: 'history-coupon', orderId: 'history', orderNumber: 2, redeemedAt: now, createdAt: now });
  await seed(`${base}/redemptions/standalone`, { businessId: 'billing-cafe', couponToken: 'standalone', displayCode: 'LEGACY', offerLabel: 'Legacy offer', redeemedAt: now, createdAt: now });
  const redemptions = await load('src/features/redemptions/redemption.service.ts').getRecentRedemptions('billing-cafe');
  const linked = redemptions.find(entry => entry.id === 'history-coupon');
  assert.equal(linked.couponCode, 'SAVE10');
  assert.equal(linked.orderId, 'history');
  assert.equal(linked.customerId, 'analytics-customer');
  assert.equal(redemptions.find(entry => entry.id === 'standalone').orderId, null);
  const analyticsService = load('src/features/customers/customer-analytics.service.ts');
  await assert.rejects(analyticsService.getCustomerAnalytics('billing-cafe', 'analytics-customer'), /Only the owner/);
  await seed(`${base}/members/operator`, { uid: 'operator', businessId: 'billing-cafe', active: true, role: 'owner', name: 'Owner', email: 'owner@example.com', createdAt: now });
  const analytics = await analyticsService.getCustomerAnalytics('billing-cafe', 'analytics-customer');
  assert.equal(analytics.summary.paidBills, 1);
  assert.equal(analytics.summary.totalSpent, 300);
  assert.equal(analytics.customer.firstName, 'Current');
  await seed(`${base}/counters/orders`, { value: 2, updatedAt: now });
  const businessId = 'billing-cafe';
  const userId = 'operator';
  const orderId = await orders.createOrder({ businessId, userId });
  await orders.saveOrderItems({ businessId, orderId, items: [{ ...editableItem }] });
  const created = await orders.getOrder(businessId, orderId);
  assert.equal(created.orderNumber, 3);
  assert.equal(created.tableId, null);
  assert.equal(created.grandTotal, 100);

  const { saveBillCustomer } = load('src/features/customers/customer.service.ts');
  stage = "new order customer";
  await saveBillCustomer({ businessId, orderId, customerId: 'analytics-customer', fields: ['firstName'] });
  stage = "new order checkout";
  await billing.startBilling({ businessId, orderId, tableId: null });
  await billing.completePayment({ businessId, orderId, userId, method: 'cash' });
  const paid = await orders.getOrder(businessId, orderId);
  assert.equal(paid.status, 'paid');
  assert.equal(paid.customerId, 'analytics-customer');
  assert.deepEqual(paid.customerDisplayFields, ['firstName']);

  await assert.rejects(firestore.getDocs(firestore.collection(db, `${base}/kots`)), denied);
  const response = await fetch(`${root}/${base}/kots`, { headers: { Authorization: 'Bearer owner' } });
  assert.ok(response.ok, await response.clone().text());
  assert.deepEqual((await response.json()).documents ?? [], []);
  const checkoutId = 'editable-checkout';
  const tableId = 'checkout-table';
  const checkoutPath = `${base}/orders/${checkoutId}`;
  const tablePath = `${base}/tables/${tableId}`;
  const savedItems = [{ ...editableItem, taxMode: 'exclusive', taxRate: 5, taxName: 'GST' }];
  const checkoutFixture = {
    ...order, id: checkoutId, orderNumber: 4, status: 'billing', tableId, items: savedItems,
    subtotal: 100, discountTotal: 10, taxTotal: 4.5, grandTotal: 94.5,
    coupon: { token: 'applied-only', originalTaxTotal: 5 }, customerId: 'analytics-customer',
  };
  await seed(checkoutPath, checkoutFixture);
  await seed(tablePath, { id: tableId, businessId, name: 'Table 2', number: 2, capacity: 4,
    active: true, status: 'billing', activeOrderId: checkoutId, createdAt: now, updatedAt: now });

  const checkoutArgs = { businessId, orderId: checkoutId };
  await seed(`${base}/members/operator`, { uid: 'operator', businessId, active: true, role: 'staff' });
  await orders.saveOrderItems({ ...checkoutArgs, items: savedItems, expectedStatus: 'billing' });
  assert.equal((await orders.getOrder(businessId, checkoutId)).coupon.token, 'applied-only');
  await assert.rejects(orders.saveOrderItems({ ...checkoutArgs, items: [] }), /at least one item/);
  const tea = { id: 'tea', menuItemId: 'tea', name: 'Tea', unitPrice: 50, quantity: 1, notes: null, lineTotal: 50 };
  stage = "checkout edit";
  await orders.saveOrderItems({ ...checkoutArgs, items: [{ ...savedItems[0], quantity: 2 }, tea] });
  let edited = await orders.getOrder(businessId, checkoutId);
  assert.equal(edited.status, 'billing');
  assert.equal(edited.coupon, null);
  assert.equal(edited.grandTotal, 260);
  assert.equal(edited.customerId, 'analytics-customer');
  await assert.rejects(billing.completePayment({ ...checkoutArgs, userId, method: 'cash', expectedTotal: 94.5 }), /total changed/);
  await orders.saveOrderItems({ ...checkoutArgs, items: [tea] });
  edited = await orders.getOrder(businessId, checkoutId);
  assert.equal(edited.grandTotal, 50);
  assert.deepEqual(edited.items.map(item => item.menuItemId), ['tea']);

  await seed(checkoutPath, checkoutFixture);
  stage = "leave checkout";
  await orders.cancelCheckout(checkoutArgs);
  const reopened = await orders.getOrder(businessId, checkoutId);
  assert.equal(reopened.status, 'open');
  assert.equal(reopened.grandTotal, 105);
  assert.equal(reopened.coupon, null);
  assert.ok(!(await orders.getCheckoutOrders(businessId)).some(order => order.id === checkoutId));
  const reopenedTable = await firestore.getDoc(firestore.doc(db, tablePath));
  assert.equal(reopenedTable.get('status'), 'occupied');
  assert.equal(reopenedTable.get('activeOrderId'), checkoutId);
  stage = "reenter checkout";
  await billing.startBilling({ ...checkoutArgs, tableId });
  await assert.rejects(orders.cancelOrder(checkoutArgs), denied);
  await seed(`${base}/members/operator`, { uid: 'operator', businessId, active: true, role: 'manager' });
  stage = "manager cancellation";
  await orders.cancelOrder(checkoutArgs);
  assert.equal((await orders.getOrder(businessId, checkoutId)).status, 'cancelled');
  const released = await firestore.getDoc(firestore.doc(db, tablePath));
  assert.equal(released.get('status'), 'available');
  assert.equal(released.get('activeOrderId'), null);
  await assert.rejects(billing.completePayment({ ...checkoutArgs, userId, method: 'cash' }), /not ready for payment/);
  console.log('PASS: Checkout item edits, coupon reset, stale payment confirmation, checkout reopening, and role-restricted cancellation.');
  console.log('PASS: New and legacy orders can check out without ticket writes. Legacy statuses are editable and payable, and retired ticket access is denied.');
})().catch(error => { console.error(stage, error); process.exitCode = 1; }).finally(() => firestore.terminate(db));
