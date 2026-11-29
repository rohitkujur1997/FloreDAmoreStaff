const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(file, mocks = {}) {
  const output = ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', output)(name => { if (name in mocks) return mocks[name]; throw new Error(`Unexpected import ${name}`); }, module, module.exports);
  return module.exports;
}
test('managers have team viewing but not team administration permission', () => {
  const { ROLE_PERMISSIONS, PERMISSIONS } = load('src/constants/permissions.ts');
  assert.ok(ROLE_PERMISSIONS.manager.includes(PERMISSIONS.VIEW_MEMBERS));
  assert.ok(!ROLE_PERMISSIONS.manager.includes(PERMISSIONS.MANAGE_MEMBERS));
  assert.ok(ROLE_PERMISSIONS.owner.includes(PERMISSIONS.MANAGE_MEMBERS));
  assert.ok(!ROLE_PERMISSIONS.staff.includes(PERMISSIONS.VIEW_MEMBERS));
});
test('read-only team directory never requests owner-only invitation data', async () => {
  const calls = [];
  const { getTeamDirectory } = load('src/features/members/member-directory.service.ts', {
    './member.service': { getBusinessMembers: async branch => { calls.push(branch); return [{ uid: 'staff' }]; } },
    './invitation.service': { getPendingBusinessInvitations: async () => { throw new Error('permission-denied'); } },
  });
  const result = await getTeamDirectory('branch-two', false);
  assert.deepEqual(calls, ['branch-two']);
  assert.deepEqual(result, { members: [{ uid: 'staff' }], invitations: [] });
});
test('owner directory continues to load pending invitations for the selected branch', async () => {
  const calls = [];
  const { getTeamDirectory } = load('src/features/members/member-directory.service.ts', {
    './member.service': { getBusinessMembers: async branch => { calls.push(['members', branch]); return []; } },
    './invitation.service': { getPendingBusinessInvitations: async branch => { calls.push(['invitations', branch]); return [{ id: 'pending' }]; } },
  });
  const result = await getTeamDirectory('branch-two', true);
  assert.deepEqual(calls, [['members', 'branch-two'], ['invitations', 'branch-two']]);
  assert.deepEqual(result.invitations, [{ id: 'pending' }]);
});
