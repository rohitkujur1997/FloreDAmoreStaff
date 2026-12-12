const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Load the real services with an in-memory Firestore boundary: no live writes.
function load(file, mocks = {}) {
  const full = path.resolve(__dirname, '..', file);
  const output = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (name in mocks) return mocks[name];
    if (name === '@/src/constants/business') return load('src/constants/business.ts', mocks);
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(full), name + '.ts')), mocks);
    throw new Error(`Unexpected dependency: ${name}`);
  }, module, module.exports);
  return module.exports;
}

const orderPath = 'businesses/cafe/orders/order';
const checkout = { businessId: 'cafe', orderId: 'order', tableId: null };
const coffee = { id: 'item', menuItemId: 'coffee', name: 'Coffee', unitPrice: 100, quantity: 3, lineTotal: 300 };

function billingSetup({ status = 'open', items = [coffee], failCheckout = false } = {}) {
  const records = new Map([[orderPath, { id: 'order', businessId: 'cafe', status, tableId: null, items }]]);
  const touchedPaths = [];
  let shouldFail = failCheckout;
  const firestore = {
    doc: (_db, ...parts) => ({ path: parts.join('/') }),
    serverTimestamp: () => 'SERVER_TIME',
    runTransaction: async (_db, callback) => {
      const writes = [];
      const result = await callback({
        get: async ref => ({ exists: () => records.has(ref.path), data: () => records.get(ref.path) }),
        update: (ref, data) => writes.push(() => {
          touchedPaths.push(ref.path);
          records.set(ref.path, { ...records.get(ref.path), ...data });
        }),
      });
      if (shouldFail) {
        shouldFail = false;
        throw new Error('temporary checkout failure');
      }
      writes.forEach(write => write());
      return result;
    },
  };
  const mocks = {
    'firebase/firestore': firestore,
    'expo-crypto': { getRandomBytes: count => new Uint8Array(count) },
    '@/src/config/firebase': { db: {} },
    '@/src/features/offline/local-data': { cachedRead: (_key, fetch) => fetch() },
    '@/src/features/offline/pos-store': { runPosTransaction: (_order, callback) => firestore.runTransaction({}, callback) },
  };
  return { api: load('src/features/billing/billing.service.ts', mocks), orders: load('src/features/orders/order.service.ts', mocks), records, touchedPaths };
}

test('checkout moves the order to billing without side writes and can be tapped again', async () => {
  const { api, records, touchedPaths } = billingSetup();
  await api.startBilling(checkout);
  await api.startBilling(checkout);
  assert.equal(records.get(orderPath).status, 'billing');
  assert.deepEqual(records.get(orderPath).items, [coffee]);
  assert.deepEqual(touchedPaths, [orderPath]);
});

test('legacy order statuses and quantities remain payable', async () => {
  const items = [{ ...coffee, sentQuantity: 1 }];
  for (const status of ['kot_sent', 'preparing', 'ready', 'served']) {
    const { api, records } = billingSetup({ status, items });
    await api.startBilling(checkout);
    assert.equal(records.get(orderPath).status, 'billing');
    assert.deepEqual(records.get(orderPath).items, items);
  }
});

test('a failed checkout can be retried', async () => {
  const { api, records, touchedPaths } = billingSetup({ failCheckout: true });
  await assert.rejects(api.startBilling(checkout), /temporary checkout failure/);
  assert.equal(records.get(orderPath).status, 'open');
  assert.deepEqual(touchedPaths, []);
  await api.startBilling(checkout);
  assert.equal(records.get(orderPath).status, 'billing');
});

test('checkout rejects empty, paid, and cancelled orders', async () => {
  for (const options of [{ items: [] }, { status: 'paid' }, { status: 'cancelled' }]) {
    const { api, touchedPaths } = billingSetup(options);
    await assert.rejects(api.startBilling(checkout));
    assert.deepEqual(touchedPaths, []);
  }
});

test('customer spending includes only paid bills and handles customers with no purchases', () => {
  const { summarizeCustomerBills } = load('src/features/customers/customer-analytics.utils.ts');
  const orders = [
    { status: 'paid', grandTotal: 100.10, discountTotal: 10, coupon: {}, paidAt: { toMillis: () => 1000 } },
    { status: 'paid', grandTotal: 200.20, discountTotal: 0, coupon: null, paidAt: { toMillis: () => 2000 } },
    { status: 'billing', grandTotal: 500, discountTotal: 100 },
    { status: 'cancelled', grandTotal: 900, discountTotal: 300 },
  ];
  const result = summarizeCustomerBills(orders);
  assert.equal(result.paidBills, 2);
  assert.equal(result.pendingBills, 1);
  assert.equal(result.totalSpent, 300.30);
  assert.equal(result.averageBill, 150.15);
  assert.equal(result.totalDiscount, 10);
  assert.equal(result.couponBills, 1);
  assert.equal(result.firstVisit.getTime(), 1000);
  assert.equal(result.lastVisit.getTime(), 2000);
  const empty = summarizeCustomerBills([]);
  assert.equal(empty.averageBill, 0);
  assert.equal(empty.firstVisit, null);
});
test('customer analytics permission is owner-only', () => {
  const { ROLE_PERMISSIONS, PERMISSIONS } = load('src/constants/permissions.ts');
  assert.ok(ROLE_PERMISSIONS.owner.includes(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS));
  assert.ok(!ROLE_PERMISSIONS.manager.includes(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS));
  assert.ok(!ROLE_PERMISSIONS.staff.includes(PERMISSIONS.VIEW_CUSTOMER_ANALYTICS));
});
test('analytics service refuses non-owner callers before reading customer or bill data', async () => {
  let reads = 0;
  const { getCustomerAnalytics } = load('src/features/customers/customer-analytics.service.ts', {
    'firebase/firestore': { getDoc: () => { reads++; }, getDocs: () => { reads++; } },
    '@/src/config/firebase': { auth: { currentUser: { uid: 'staff' } }, db: {} },
    '@/src/features/members/member-access.service': { resolveBusinessMember: async () => ({ businessId: 'cafe', active: true, role: 'staff' }) },
  });
  await assert.rejects(getCustomerAnalytics('cafe', 'customer'), /Only the owner/);
  assert.equal(reads, 0);
});

test('order edits produce KOT quantities only for newly added units', async () => {
  const { orders, records } = billingSetup();
  const earlier = { ...coffee, id: 'tea', menuItemId: 'tea', name: 'Tea', quantity: 2, notes: 'Lemon' };
  records.set(orderPath, { ...records.get(orderPath), orderNumber: 42, items: [coffee, earlier], taxTotal: 0 });
  const changed = [
    { ...coffee, quantity: 5 },
    { ...earlier, quantity: 1 },
    { ...earlier, id: 'juice', menuItemId: 'juice', name: 'Juice', quantity: 1 },
  ];
  const ticket = await orders.saveOrderItems({ ...checkout, items: changed });
  assert.deepEqual(ticket, {
    orderNumber: 42, tableName: undefined,
    items: [{ name: 'Coffee', quantity: 2, notes: undefined }, { name: 'Juice', quantity: 1, notes: 'Lemon' }],
  });
  assert.equal(await orders.saveOrderItems({ ...checkout, items: changed }), null);
});
