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
function setup({ status = 'billing', customer = { businessId: 'cafe', status: 'active', firstName: 'New', lastName: 'Name', email: 'new@example.com' } } = {}) {
  const writes = [];
  const order = { businessId: 'cafe', status };
  const snapshot = data => ({ data: () => data, exists: () => !!data, id: 'customer-1' });
  const firestore = {
    doc: (_db, ...parts) => parts.join('/'),
    serverTimestamp: () => 'SERVER_TIME',
    getDocFromServer: async () => snapshot(customer),
    runTransaction: async (_db, callback) => callback({
      get: async ref => snapshot(ref.startsWith('customers/') ? customer : order),
      update: (ref, data) => writes.push({ ref, data }),
    }),
  };
  const mocks = {
    'firebase/firestore': firestore,
    '@/src/config/firebase': { db: {} },
    '@/src/features/offline/connectivity': {},
    '@/src/features/offline/local-data': {},
    '@/src/features/offline/pos-store': {
      readPosDocument: async () => customer,
      runPosTransaction: (_order, callback) => firestore.runTransaction({}, callback),
    },
  };
  return { writes, api: load('src/features/customers/customer.service.ts', mocks) };
}
const selection = { businessId: 'cafe', orderId: 'order-1', customerId: 'customer-1', fields: ['firstName', 'email'] };

test('bill persists only a customer reference and chosen fields', async () => {
  const { api, writes } = setup();
  await api.saveBillCustomer(selection);
  assert.deepEqual(writes, [{ ref: 'businesses/cafe/orders/order-1', data: { customerId: 'customer-1', customerDisplayFields: ['firstName', 'email'], updatedAt: 'SERVER_TIME' } }]);
});
test('removing optional customer clears display fields', async () => {
  const { api, writes } = setup();
  await api.saveBillCustomer({ ...selection, customerId: null, fields: [] });
  assert.equal(writes[0].data.customerId, null);
  assert.deepEqual(writes[0].data.customerDisplayFields, []);
});
test('open and legacy active orders accept a customer before checkout', async () => {
  for (const status of ['open', 'kot_sent', 'preparing', 'ready', 'served']) {
    const { api, writes } = setup({ status });
    await api.saveBillCustomer(selection);
    assert.equal(writes[0].data.customerId, 'customer-1');
  }
});
test('paid and cancelled orders reject customer edits', async () => {
  for (const status of ['paid', 'cancelled']) {
    const { api, writes } = setup({ status });
    await assert.rejects(api.saveBillCustomer(selection), /before payment/);
    assert.equal(writes.length, 0);
  }
});
test('missing, inactive and other-business customers cannot be linked', async () => {
  for (const customer of [null, { businessId: 'other', status: 'active' }, { businessId: 'cafe', status: 'deleted' }]) {
    const { api, writes } = setup({ customer });
    await assert.rejects(api.saveBillCustomer(selection), /no longer available/);
    assert.equal(writes.length, 0);
    assert.equal(await api.getBillCustomer('cafe', 'customer-1'), null);
  }
});
test('invalid selections fail without writing', async () => {
  const { api, writes } = setup();
  for (const patch of [{ fields: [] }, { fields: ['phone'] }, { fields: ['email', 'email'] }, { customerId: 'bad/path' }, { customerId: ' ' }]) {
    await assert.rejects(api.saveBillCustomer({ ...selection, ...patch }));
  }
  assert.equal(writes.length, 0);
});
test('receipt resolves renamed customer and respects selected display fields', () => {
  const { buildPrintableBill } = load('src/features/billing/bill-formatter.service.ts', { '@/src/features/coupons/coupon-discount.utils': { roundMoney: value => Math.round(value * 100) / 100 } });
  const { buildReceiptText } = load('src/features/billing/receipt-text.service.ts');
  const order = { id: 'order-1', orderNumber: 1, status: 'paid', paymentMethod: 'cash', paidAt: { toDate: () => new Date('2026-09-27') }, items: [], subtotal: 0, discountTotal: 0, taxTotal: 0, grandTotal: 0, customerId: 'customer-1', customerDisplayFields: ['firstName', 'email'] };
  const business = { name: 'Cafe', addressLines: [], state: 'MP', stateCode: '23' };
  const customer = { id: 'customer-1', firstName: 'Updated', lastName: 'Hidden', email: 'new@example.com' };
  const receipt = buildReceiptText(buildPrintableBill({ order, business, customer }));
  assert.match(receipt, /Customer: Updated/);
  assert.match(receipt, /Email: new@example.com/);
  assert.doesNotMatch(receipt, /Hidden/);
  assert.equal(buildPrintableBill({ order, business, customer: { ...customer, id: 'other' } }).customer, null);
  assert.equal(buildPrintableBill({ order: { ...order, customerId: undefined }, business, customer }).customer, null);
  assert.doesNotMatch(buildReceiptText(buildPrintableBill({ order: { ...order, customerId: undefined }, business })), /Customer:|Email:/);
});

test('branch labels are optional for legacy bills and wrap safely without altering totals', () => {
  const { buildPrintableBill } = load('src/features/billing/bill-formatter.service.ts', { '@/src/features/coupons/coupon-discount.utils': { roundMoney: value => Math.round(value * 100) / 100 } });
  const { buildReceiptText } = load('src/features/billing/receipt-text.service.ts');
  const order = { id: 'order-1', orderNumber: 1, status: 'paid', paymentMethod: 'cash', paidAt: { toDate: () => new Date('2026-09-27') }, items: [], subtotal: 140, discountTotal: 0, taxTotal: 0, grandTotal: 140 };
  const business = { name: 'Cafe', addressLines: [], state: 'MP', stateCode: '23' };
  const old = buildReceiptText(buildPrintableBill({ order, business }));
  assert.doesNotMatch(old, /Branch:/);
  const receipt = buildReceiptText(buildPrintableBill({ order, business, branchName: 'Indrapuri\n' + 'West '.repeat(12) }));
  assert.match(receipt, /Branch: Indrapuri West/);
  assert.ok(receipt.split('\n').every(line => line.length <= 42));
  assert.equal(receipt.split('\n').find(line => line.startsWith('TOTAL')), old.split('\n').find(line => line.startsWith('TOTAL')));
});
