const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, mocks = {}) {
  const full = path.resolve(__dirname, '..', file);
  const output = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => {
    if (name in mocks) return mocks[name];
    if (name.startsWith('@/')) return load(name.slice(2) + '.ts', mocks);
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(full), name + '.ts')), mocks);
    throw new Error(`Unexpected import: ${name}`);
  }, module, module.exports);
  return module.exports;
}
const tax = load('src/features/billing/receipt-tax.ts');
const { buildPrintableBill } = load('src/features/billing/bill-formatter.service.ts');
const { buildReceiptText } = load('src/features/billing/receipt-text.service.ts');
const { buildReceiptHtml } = load('src/features/billing/receipt-html.ts');
const item = { id: 'coffee', menuItemId: 'coffee', name: 'Caffè latte', quantity: 2, unitPrice: 105, lineTotal: 210, taxMode: 'inclusive', taxRate: 5, taxName: 'GST' };
const order = { id: '1', orderNumber: 42, status: 'paid', paymentMethod: 'cash', paidAt: { toDate: () => new Date('2026-09-30T12:00:00Z') }, items: [item], subtotal: 210, discountTotal: 0, taxTotal: 0, grandTotal: 210, type: 'dine_in', tableName: 'Garden 1' };
const business = { name: 'Flore D’Amore', addressLines: ['Bhopal'], state: 'Madhya Pradesh', stateCode: '23', gstin: '23TEST' };
const bill = patch => buildPrintableBill({ order: { ...order, ...patch }, business });

test('inclusive menu prices separate GST without changing the paid total', () => {
  const result = bill();
  assert.equal(result.taxableAmount, 200); assert.equal(result.taxTotal, 10); assert.equal(result.grandTotal, 210);
  assert.deepEqual(result.taxSummary.map(row => [row.taxLabel, row.taxAmount]), [['CGST 2.5%', 5], ['SGST 2.5%', 5]]);
});
test('exclusive prices and coupon discounts calculate added GST once', () => {
  const items = [{ ...item, unitPrice: 100, lineTotal: 200, taxMode: 'exclusive' }];
  const taxBefore = tax.addedOrderTax(items);
  assert.equal(taxBefore, 10);
  const added = tax.discountedAddedTax(taxBefore, 200, 20);
  assert.equal(added, 9);
  const result = bill({ items, subtotal: 200, discountTotal: 20, taxTotal: added, grandTotal: 189 });
  assert.equal(result.taxableAmount, 180); assert.equal(result.taxTotal, 9);
  assert.deepEqual(result.taxSummary.map(row => row.taxAmount), [4.5, 4.5]);
});
test('mixed GST rates, tax modes and zero-rate dishes reconcile to the paise', () => {
  const items = [item, { ...item, taxMode: 'exclusive', taxRate: 18, lineTotal: 100, unitPrice: 50 }, { ...item, taxRate: 0, lineTotal: 40, unitPrice: 20 }];
  const result = bill({ items, subtotal: 350, taxTotal: 18, grandTotal: 368 });
  assert.equal(result.taxableAmount, 340); assert.equal(result.taxTotal, 28);
  assert.deepEqual(result.taxSummary.map(row => row.taxAmount), [5, 5, 9, 9]);
});
test('full discounts and free items never produce negative tax or NaN', () => {
  for (const result of [bill({ discountTotal: 210, grandTotal: 0 }), bill({ items: [{ ...item, unitPrice: 0, lineTotal: 0 }], subtotal: 0, grandTotal: 0 })]) {
    assert.equal(result.taxableAmount, 0); assert.equal(result.taxTotal, 0);
    assert.ok(result.taxSummary.every(row => row.taxAmount === 0));
  }
});
test('odd paise tax splits preserve the exact saved total', () => {
  const result = bill({ items: [{ ...item, taxMode: 'exclusive', taxRate: 5, lineTotal: 1, unitPrice: 0.5 }], subtotal: 1, taxTotal: 0.05, grandTotal: 1.05 });
  assert.deepEqual(result.taxSummary.map(row => row.taxAmount), [0.03, 0.02]);
  assert.equal(tax.money(result.taxableAmount + result.taxTotal), result.grandTotal);
});
test('legacy orders keep recorded totals and do not invent a 5% rate', () => {
  const legacy = { ...item }; delete legacy.taxRate; delete legacy.taxMode;
  const result = bill({ items: [legacy], taxTotal: 8, grandTotal: 218 });
  assert.equal(result.taxTotal, 8); assert.equal(result.taxableAmount, 210);
  assert.ok(result.taxSummary.every(row => row.taxRate === null));
  assert.match(result.taxNote, /not recorded/);
});
test('receipt text wraps long names, branch and contact lines within both paper widths', () => {
  const result = bill({ items: [{ ...item, name: 'Long special coffee '.repeat(12) }] });
  result.branchName = 'Branch '.repeat(30);
  result.customer = { firstName: 'A'.repeat(100), email: 'email'.repeat(20) + '@example.com' };
  for (const [paper, columns] of [[58, 32], [80, 48]]) {
    const text = buildReceiptText(result, paper);
    assert.ok(text.split('\n').every(line => line.length <= columns));
    assert.match(text, /Amount without GST/); assert.match(text, /CGST 2.5%/); assert.match(text, /SGST 2.5%/);
    assert.match(text, /TOTAL \(INR\)/);
  }
});
test('receipt HTML escapes names and contacts and declares the chosen paper width', () => {
  const result = bill({ items: [{ ...item, name: '<script>alert(1)</script>\x1b' }] });
  const html = buildReceiptHtml(result, 58);
  assert.doesNotMatch(html, /<script>|\x1b/);
  assert.match(html, /&lt;script&gt;/); assert.match(html, /size: 58mm auto/);
  assert.match(html, /<th>Item<\/th>/); assert.match(html, /Amount without GST/);
});
test('unpaid and incomplete payment records cannot print a paid invoice', () => {
  for (const patch of [{ status: 'billing' }, { status: 'cancelled' }, { paymentMethod: null }, { paidAt: null }]) assert.throws(() => bill(patch));
});
function printerSetup({ os = 'android', settings = null, print } = {}) {
  const stored = new Map([['flore/receipt-printer/v1/cafe', settings]]);
  const jobs = [];
  const api = load('src/features/printers/printer.service.ts', {
    'react-native': { Platform: { OS: os } },
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async key => stored.get(key) ?? null, setItem: async (key, value) => { stored.set(key, value); } } },
    'expo-print': { printAsync: print || (async options => jobs.push(options)), printToFileAsync: async () => ({ uri: 'file:///receipt.pdf' }) },
    'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async () => {} },
    './bluetooth-printer': { printBluetoothReceipt: async (...args) => jobs.push(args) },
  });
  return { api, jobs };
}
test('printer settings recover from corrupt data and reject malformed Bluetooth addresses', async () => {
  assert.deepEqual(await printerSetup({ settings: '{invalid' }).api.loadPrinterSettings('cafe'), { paperWidth: 58 });
  const result = await printerSetup({ settings: JSON.stringify({ paperWidth: 99, bluetoothAddress: 'bad' }) }).api.loadPrinterSettings('cafe');
  assert.equal(result.paperWidth, 58); assert.equal(result.bluetoothAddress, undefined);
});
test('Bluetooth printing requires a chosen printer and sends one width-specific receipt', async () => {
  const { api, jobs } = printerSetup();
  await assert.rejects(api.printReceipt(bill(), { paperWidth: 58, connection: 'bluetooth' }), /select your paired/);
  await api.printReceipt(bill(), { paperWidth: 58, connection: 'bluetooth', bluetoothAddress: 'AA:BB:CC:DD:EE:FF' });
  assert.equal(jobs.length, 1); assert.equal(jobs[0][2], 58); assert.match(jobs[0][1], /CGST/);
});
test('duplicate print taps are rejected and a failed job can be retried', async () => {
  let reject;
  const { api } = printerSetup({ print: () => new Promise((_resolve, failure) => { reject = failure; }) });
  const first = api.printReceipt(bill(), { paperWidth: 58 });
  await assert.rejects(api.printReceipt(bill(), { paperWidth: 58 }), /already open/);
  reject(new Error('offline')); await assert.rejects(first, /offline/);
  const next = api.printReceipt(bill(), { paperWidth: 58 });
  reject(new Error('cancelled')); await assert.rejects(next, /cancelled/);
});
test('system print acknowledges handoff rather than claiming paper was printed', async () => {
  const { api, jobs } = printerSetup();
  assert.match(await api.printReceipt(bill(), { paperWidth: 80 }), /handed to the system/);
  assert.match(jobs[0].html, /size: 80mm auto/);
});

test('KOT opt-in is branch-specific and prints a kitchen ticket without prices', async () => {
  const { api, jobs } = printerSetup({
    settings: JSON.stringify({ connection: 'bluetooth', bluetoothAddress: '01:23:45:67:89:AB', paperWidth: 58 }),
  });
  const ticket = { orderNumber: 42, tableName: 'Garden 1', items: [{ name: 'Coffee', quantity: 2, notes: 'No sugar' }] };
  await api.printKitchenTicket('cafe', ticket);
  assert.equal(jobs.length, 0);
  await api.saveAutoPrintKot('cafe', true);
  await api.printKitchenTicket('other-cafe', ticket);
  await api.printKitchenTicket('cafe', { ...ticket, items: [] });
  assert.equal(jobs.length, 0);
  await api.printKitchenTicket('cafe', ticket);
  assert.equal(jobs.length, 1);
  const [address, text, width] = jobs[0];
  assert.equal(address, '01:23:45:67:89:AB');
  assert.equal(width, 58);
  assert.match(text, /KITCHEN ORDER TICKET\nOrder #42\nGarden 1/);
  assert.match(text, /2 × Coffee\nNote: No sugar/);
  assert.doesNotMatch(text, /TOTAL|GST|INR/);
});

test('Home sales use date-bounded payment documents and survive an order count error', async () => {
  const { getTodayTotals } = load('src/features/orders/today-totals.ts', {
    '@/src/config/firebase': { db: {} },
    '@/src/features/offline/connectivity': { shouldUseLocalData: () => false },
    '@/src/features/offline/local-data': { cachedRead: (_key, fetch) => fetch() },
    '@/src/features/offline/pos-store': { mergePosRows: (_path, rows) => rows },
    './order.service': {},

    'firebase/firestore': {
      collection: (_db, ...parts) => parts.join('/'),
      where: (...constraint) => constraint,
      query: (path, ...filters) => ({ path, filters }),
      getCountFromServer: async () => { throw new Error('Count unavailable'); },
      getDocsFromServer: async ({ path, filters }) => {
        assert.equal(path, 'businesses/cafe/payments');
        assert.deepEqual(filters.map(([field, op]) => [field, op]), [['createdAt', '>='], ['createdAt', '<']]);
        assert.equal(filters[0][2].toISOString().slice(11, 16), '18:30');
        assert.equal(filters[1][2] - filters[0][2], 86_400_000);
        return { docs: [32.03, 10.08].map(amount => ({ get: field => field === 'amount' ? amount : undefined })) };
      },
    },
  });
  assert.deepEqual(await getTodayTotals('cafe', { orders: true, sales: true }), {
    orders: undefined, sales: 42.11, failed: true, local: false,
  });
});

test('printer picker supports the native Bluetooth prompt and the older settings fallback', async () => {
  const loadBluetooth = native => load('src/features/printers/bluetooth-printer.ts', {
    'react-native': { Platform: { OS: 'android', Version: 30 } },
    'expo-modules-core': { requireOptionalNativeModule: () => native },
  });
  const calls = [];
  const current = loadBluetooth({ requestEnableBluetooth: async () => false });
  assert.equal(await current.requestBluetoothEnable(() => calls.push('fallback')), 'declined');
  assert.deepEqual(calls, []);

  const older = loadBluetooth({ openSettings: async () => calls.push('settings') });
  assert.equal(await older.requestBluetoothEnable(() => calls.push('fallback')), 'settings');
  assert.deepEqual(calls, ['fallback', 'settings']);
  assert.equal(older.bluetoothPickerIssue(new Error("CafeThermal.listPairedPrinters: Bluetooth is off.")), 'off');
});
