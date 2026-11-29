const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
class FirebaseError extends Error { constructor(code) { super(code); this.code = code; } }
function service(overrides = {}, currentUser = null) {
  const calls = [];
  const sdk = {
    sendPasswordResetEmail: async (_, email) => calls.push(email),
    createUserWithEmailAndPassword: async (_, email, password) => calls.push([email, password]),
    reload: async () => {}, getIdToken: async () => calls.push('token'),
    ...overrides,
  };
  const module = { exports: {} };
  const output = ts.transpileModule(fs.readFileSync('src/features/auth/auth.service.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', output)(name => {
    if (name === 'firebase/auth') return sdk;
    if (name === 'firebase/app') return { FirebaseError };
    if (name === '@/src/config/firebase') return { auth: { currentUser } };
    throw Error(name);
  }, module, module.exports);
  return { ...module.exports, calls };
}
test('password reset normalizes the address and hides missing accounts', async () => {
  const api = service();
  await api.sendResetPasswordEmail(' Staff@Example.com ');
  assert.deepEqual(api.calls, ['staff@example.com']);
  await service({ sendPasswordResetEmail: async () => { throw new FirebaseError('auth/user-not-found'); } }).sendResetPasswordEmail('new@example.com');
});
test('password reset preserves network and throttling failures', async () => {
  for (const code of ['auth/network-request-failed', 'auth/too-many-requests', 'auth/invalid-email']) {
    await assert.rejects(service({ sendPasswordResetEmail: async () => { throw new FirebaseError(code); } }).sendResetPasswordEmail('staff@example.com'), { code });
  }
});
test('signup validates password before creating an account and normalizes email', async () => {
  const api = service();
  await assert.rejects(api.createEmployeeAccount({ email: 'staff@example.com', password: 'short' }), /at least 8/);
  assert.deepEqual(api.calls, []);
  await api.createEmployeeAccount({ email: ' Staff@Example.com ', password: 'Password123!' });
  assert.deepEqual(api.calls, [['staff@example.com', 'Password123!']]);
});
test('verification reloads the user and refreshes the token before activation', async () => {
  const user = { emailVerified: false };
  const api = service({ reload: async () => { user.emailVerified = true; } }, user);
  assert.equal(await api.refreshEmployeeVerification(), true);
  assert.deepEqual(api.calls, ['token']);
  await assert.rejects(service().refreshEmployeeVerification(), /Sign in/);
});
