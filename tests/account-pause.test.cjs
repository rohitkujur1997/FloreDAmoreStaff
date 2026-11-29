const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function api(read, overrides = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync('src/features/account/account.service.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', source)(name => {
    if (name === 'firebase/firestore') return { doc: (_, collection, uid) => ({ collection, uid }), getDocFromServer: read, ...overrides };
    if (name === '@/src/config/firebase') return { db: {}, auth: {} };
    throw Error(name);
  }, module, module.exports);
  return module.exports;
}
test('older rules denying the pause collection produce unknown status instead of failing login', async () => {
  const service = api(async reference => {
    assert.equal(reference.uid, 'staff');
    assert.ok(['staffAccountDeletions', 'customerAccountDeletions'].includes(reference.collection));
    throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  });
  assert.equal(await service.isAccountPaused('staff'), null);
});
test('pending accounts remain paused; restored and missing requests are not paused', async () => {
  for (const [status, expected] of [['pending', true], ['restored', false], [null, false]]) {
    assert.equal(await api(async () => ({ exists: () => status !== null, data: () => ({ status }) })).isAccountPaused('staff'), expected);
  }
});
test('network, quota and authentication errors are not hidden by rollout compatibility', async () => {
  for (const code of ['unavailable', 'resource-exhausted', 'unauthenticated']) {
    const error = Object.assign(new Error(code), { code });
    await assert.rejects(api(async () => { throw error; }).isAccountPaused('staff'), { code });
  }
});

test('customer deletion also pauses the same account in the staff app', async () => {
  assert.equal(await api(async ref => ({ exists: () => ref.collection === 'customerAccountDeletions', data: () => ({ status: 'pending' }) })).isAccountPaused('staff'), true);
});

test('staff recovery list survives customer rules not yet deployed but retains other failures', async () => {
  const dependencies = {
    collection: (_, name) => name, query: name => name, where: () => null,
    getDocs: async name => {
      if (name === 'customerAccountDeletions') throw { code: 'permission-denied' };
      return { docs: [{ id: 'employee', data: () => ({ email: 'employee@example.com', status: 'pending', requestedAt: { toMillis: () => 1000 } }) }] };
    },
  };
  const result = await api(null, dependencies).listAccountDeletions();
  assert.equal(result.length, 1);
  assert.equal(result[0].kind, 'staff');
  await assert.rejects(api(null, { ...dependencies, getDocs: async () => { throw { code: 'unavailable' }; } }).listAccountDeletions(), { code: 'unavailable' });
});
