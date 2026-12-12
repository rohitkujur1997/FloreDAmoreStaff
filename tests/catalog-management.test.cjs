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
    if (name.startsWith('.')) return load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(full), name + '.ts')), mocks);
    throw new Error(`Unexpected dependency: ${name}`);
  }, module, module.exports);
  return module.exports;
}
function service(file, { records = [], current = null } = {}) {
  const writes = [];
  const firestore = {
    collection: (...args) => args,
    doc: (...args) => ({ id: 'generated-id', path: args }),
    serverTimestamp: () => 'SERVER_TIME',
    getDocsFromServer: async () => ({ docs: records.map(data => ({ id: data.id, data: () => data })) }),
    runTransaction: async (_db, callback) => callback({
      get: async () => ({ exists: () => current !== null, data: () => current }),
      update: (ref, data) => writes.push({ kind: 'update', ref, data }),
    }),
    setDoc: async (ref, data) => writes.push({ kind: 'create', ref, data }),
    updateDoc: async (ref, data) => writes.push({ kind: 'update', ref, data }),
  };
  const mocks = {
    'firebase/firestore': firestore, '@/src/config/firebase': { db: 'DB' },
    '@/src/features/offline/local-data': { cachedRead: (_key, fetch) => fetch() },
    '@/src/features/offline/pos-store': { mergePosRows: (_path, rows) => rows },
  };
  return { api: load(file, mocks), writes };
}
const table = { businessId: 'cafe', name: ' Patio ', number: 1, capacity: 4 };
const dish = { businessId: 'cafe', categoryId: 'coffee', name: ' Latte ', price: 120, sortOrder: 1 };

test('only owners and managers have catalog management permissions', () => {
  const { ROLE_PERMISSIONS, PERMISSIONS } = load('src/constants/permissions.ts');
  for (const role of ['owner', 'manager']) {
    assert.ok(ROLE_PERMISSIONS[role].includes(PERMISSIONS.MANAGE_TABLES));
    assert.ok(ROLE_PERMISSIONS[role].includes(PERMISSIONS.MANAGE_MENU));
  }
  assert.ok(!ROLE_PERMISSIONS.staff.includes(PERMISSIONS.MANAGE_TABLES));
  assert.ok(!ROLE_PERMISSIONS.staff.includes(PERMISSIONS.MANAGE_MENU));
});
test('table creation starts available with no active order', async () => {
  const { api, writes } = service('src/features/tables/table.service.ts');
  await api.createCafeTable(table);
  assert.equal(writes[0].data.name, 'Patio');
  assert.equal(writes[0].data.status, 'available');
  assert.equal(writes[0].data.activeOrderId, null);
});
test('table edits cannot overwrite occupancy, identity, or active order', async () => {
  const { api, writes } = service('src/features/tables/table.service.ts');
  await api.updateCafeTable({ ...table, tableId: 'table-1', status: 'available', activeOrderId: null });
  assert.deepEqual(Object.keys(writes[0].data).sort(), ['capacity', 'name', 'number', 'updatedAt']);
  assert.equal(writes[0].ref.path.at(-1), 'table-1');
});
test('invalid table details fail before any database write', async () => {
  const { api, writes } = service('src/features/tables/table.service.ts');
  for (const patch of [{ name: ' ' }, { number: 0 }, { number: 1.5 }, { capacity: -1 }, { capacity: NaN }, { capacity: Infinity }]) {
    await assert.rejects(api.createCafeTable({ ...table, ...patch }));
    await assert.rejects(api.updateCafeTable({ ...table, tableId: '1', ...patch }));
  }
  assert.equal(writes.length, 0);
});
test('dish creation writes defaults required by the deployed rules', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await api.createMenuItem(dish);
  const saved = writes[0].data;
  assert.equal(saved.name, 'Latte');
  assert.equal(saved.available, true);
  assert.equal(saved.active, true);
  assert.equal(saved.taxMode, 'inclusive');
  assert.equal(saved.stockQuantity, null);
  assert.equal(saved.createdAt, 'SERVER_TIME');
});
test('dish edits preserve identity while supporting availability and tax changes', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await api.updateMenuItem({ ...dish, itemId: 'latte', imageUrl: 'https://example.com/latte.jpg', taxMode: 'exclusive', taxRate: 5, taxName: 'GST', trackStock: false, stockQuantity: null, favourite: true, active: true, available: false });
  const saved = writes[0].data;
  assert.equal(saved.available, false);
  assert.equal(saved.taxMode, 'exclusive');
  assert.equal(saved.imageUrl, 'https://example.com/latte.jpg');
  for (const field of ['id', 'businessId', 'createdAt']) assert.ok(!(field in saved));
});
test('invalid prices, tax rates, categories and stock fail before a dish write', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  const patches = [{ name: '' }, { categoryId: '' }, { price: NaN }, { price: Infinity }, { price: -1 }, { taxRate: 101 }, { taxRate: NaN }, { trackStock: true, stockQuantity: null }, { trackStock: true, stockQuantity: 0.5 }];
  for (const patch of patches) {
    await assert.rejects(api.createMenuItem({ ...dish, ...patch }));
    await assert.rejects(api.updateMenuItem({ ...dish, itemId: 'latte', taxMode: 'inclusive', taxRate: 5, taxName: 'GST', trackStock: false, stockQuantity: null, favourite: false, active: true, available: true, ...patch }));
  }
  assert.equal(writes.length, 0);
});
test('zero price and zero stock remain valid', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await api.createMenuItem({ ...dish, price: 0, trackStock: true, stockQuantity: 0 });
  assert.equal(writes[0].data.price, 0);
  assert.equal(writes[0].data.stockQuantity, 0);
});
test('category creation rejects blank names and invalid ordering', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await assert.rejects(api.createMenuCategory({ businessId: 'cafe', name: ' ', sortOrder: 1 }));
  await assert.rejects(api.createMenuCategory({ businessId: 'cafe', name: 'Coffee', sortOrder: NaN }));
  assert.equal(writes.length, 0);
});

test('dish creation publishes optional customer photo and video metadata', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await api.createMenuItem({ ...dish, imageUrl: '  https://example.com/latte.jpg  ', videoUrl: 'https://example.com/latte.mp4' });
  assert.equal(writes[0].data.imageUrl, 'https://example.com/latte.jpg');
  assert.equal(writes[0].data.videoUrl, 'https://example.com/latte.mp4');
});
test('dish updates preserve omitted media and allow intentional removal', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  const update = { ...dish, itemId: 'latte', taxMode: 'inclusive', taxRate: 5, taxName: 'GST', trackStock: false, stockQuantity: null, favourite: false, active: true, available: true };
  await api.updateMenuItem(update);
  assert.ok(!('imageUrl' in writes[0].data));
  assert.ok(!('videoUrl' in writes[0].data));
  await api.updateMenuItem({ ...update, imageUrl: '', videoUrl: ' ' });
  assert.equal(writes[1].data.imageUrl, null);
  assert.equal(writes[1].data.videoUrl, null);
});
test('unsafe media links fail before writing either new or existing dishes', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  const update = { ...dish, itemId: 'latte', taxMode: 'inclusive', taxRate: 5, taxName: 'GST', trackStock: false, stockQuantity: null, favourite: false, active: true, available: true };
  for (const field of ['imageUrl', 'videoUrl']) {
    for (const url of ['file:///photo.jpg', 'http://example.com/photo.jpg', 'javascript:alert(1)', 'https://user:password@example.com/photo.jpg', 'https://example.com/' + 'a'.repeat(2048)]) {
      await assert.rejects(api.createMenuItem({ ...dish, [field]: url }));
      await assert.rejects(api.updateMenuItem({ ...update, [field]: url }));
    }
  }
  assert.equal(writes.length, 0);
});


test('deleting an available table preserves its identity and order history', async () => {
  const { api, writes } = service('src/features/tables/table.service.ts', { current: { active: true, status: 'available', activeOrderId: null } });
  await api.deleteCafeTable('cafe', 'patio');
  assert.equal(writes[0].ref.path.at(-1), 'patio');
  assert.deepEqual(writes[0].data, { active: false, updatedAt: 'SERVER_TIME' });
});
test('table deletion rejects missing, occupied, billing and inconsistent assignments', async () => {
  for (const current of [null, { status: 'occupied', activeOrderId: 'order' }, { status: 'billing', activeOrderId: 'order' }, { status: 'available', activeOrderId: 'order' }]) {
    const { api, writes } = service('src/features/tables/table.service.ts', { current });
    await assert.rejects(api.deleteCafeTable('cafe', 'patio'));
    assert.equal(writes.length, 0);
  }
});
test('deleted dishes become inactive and unavailable without erasing dish details', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts');
  await api.deleteMenuItem('cafe', 'latte');
  assert.deepEqual(writes[0].data, { active: false, available: false, updatedAt: 'SERVER_TIME' });
  assert.equal(writes[0].ref.path.at(-1), 'latte');
});
test('categories containing active dishes cannot be deleted, including unavailable dishes', async () => {
  for (const available of [true, false]) {
    const { api, writes } = service('src/features/menu/menu.service.ts', { records: [{ id: 'latte', categoryId: 'coffee', active: true, available }] });
    await assert.rejects(api.deleteMenuCategory('cafe', 'coffee'), /Move or delete/);
    assert.equal(writes.length, 0);
  }
});
test('empty categories can be deleted while preserving inactive dish references', async () => {
  const { api, writes } = service('src/features/menu/menu.service.ts', { records: [
    { id: 'latte', categoryId: 'coffee', active: false },
    { id: 'cake', categoryId: 'dessert', active: true },
  ] });
  await api.deleteMenuCategory('cafe', 'coffee');
  assert.deepEqual(writes[0].data, { active: false, updatedAt: 'SERVER_TIME' });
  assert.equal(writes[0].ref.path.at(-1), 'coffee');
});
