const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, mocks) {
  const output = ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => { if (name in mocks) return mocks[name]; throw Error(`Unexpected import ${name}`); }, module, module.exports);
  return module.exports;
}
const owner = { uid: 'owner', businessId: 'flore-damore', name: 'Owner', email: 'owner@example.com', role: 'owner', active: true };
function resolver(records) {
  const reads = [];
  const api = load('src/features/members/member-access.service.ts', { '@/src/constants/business': { BUSINESS_ID: 'flore-damore' }, './member.service': { getBusinessMember: async (branch, uid) => { reads.push([branch, uid]); return records[branch] ?? null; } } });
  return { ...api, reads };
}
test('existing owner resolves another branch without invitation or email verification', async () => {
  const { resolveBusinessMember, reads } = resolver({ 'flore-damore': owner });
  assert.deepEqual(await resolveBusinessMember('real', 'owner'), { ...owner, businessId: 'real' });
  assert.deepEqual(reads, [['flore-damore', 'owner']]);
  assert.equal(owner.businessId, 'flore-damore');
});
test('testing branch retains existing owner membership unchanged', async () => {
  const { resolveBusinessMember } = resolver({ 'flore-damore': owner });
  assert.deepEqual(await resolveBusinessMember('flore-damore', 'owner'), owner);
});
test('disabled owners, managers, wrong identities and new employees never inherit owner access', async () => {
  for (const primary of [null, { ...owner, active: false }, { ...owner, role: 'manager' }, { ...owner, uid: 'someone-else' }, { ...owner, businessId: 'other' }]) {
    const { resolveBusinessMember } = resolver({ 'flore-damore': primary });
    assert.equal(await resolveBusinessMember('real', 'owner'), null);
  }
});
test('branch-specific staff membership remains unchanged', async () => {
  const member = { ...owner, role: 'staff', businessId: 'real' };
  const { resolveBusinessMember } = resolver({ real: member });
  assert.deepEqual(await resolveBusinessMember('real', 'owner'), member);
});
test('staff testing branch remains visible when absent or disabled in directory', async () => {
  for (const rows of [[], [{ id: 'flore-damore', active: false, name: 'Hidden test' }]]) {
    const api = load('src/features/branches/branch.service.ts', {
      '@/src/config/firebase': { db: {} }, '@/src/constants/business': { BUSINESS_ID: 'flore-damore' },
      '@/src/features/offline/local-data': { cachedRead: (_key, fetch) => fetch() },
      'firebase/firestore': { collection: () => 'branches', getDocsFromServer: async () => ({ docs: [...rows, { id: 'real', name: 'Real café', active: true }, { id: 'closed', active: false }].map(row => ({ id: row.id, data: () => row })) }) },
    });
    const result = await api.getCafeBranches();
    assert.deepEqual(result.map(branch => branch.businessId), ['flore-damore', 'real']);
    assert.equal(result[0].name, "Flore D'Amore");
    assert.equal(result[0].active, true);
  }
});
