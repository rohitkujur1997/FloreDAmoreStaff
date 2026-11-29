const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { initializeApp, deleteApp } = require('firebase/app');
const authSdk = require('firebase/auth');
const firestore = require('firebase/firestore');
const projectId = 'demo-employee-activation';
const fireRoot = `http://127.0.0.1:8189/v1/projects/${projectId}/databases/(default)/documents`;
const clients = [];
function client(name) {
  const app = initializeApp({ projectId, apiKey: 'demo-api-key' }, name);
  const auth = authSdk.getAuth(app);
  authSdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = firestore.getFirestore(app);
  firestore.connectFirestoreEmulator(db, '127.0.0.1', 8189);
  const config = { auth, db };
  clients.push({ app, ...config });
  const load = file => {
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
  };
  return { ...config, invitations: load('src/features/members/invitation.service.ts'), authentication: load('src/features/auth/auth.service.ts') };
}
function value(input) {
  if (input === null) return { nullValue: null };
  if (typeof input === 'boolean') return { booleanValue: input };
  return { stringValue: input };
}
async function seed(location, data) {
  const response = await fetch(`${fireRoot}/${location}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([key, input]) => [key, value(input)])) }) });
  assert.ok(response.ok, await response.text());
}
async function oob(email, requestType) {
  const response = await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${projectId}/oobCodes`);
  assert.ok(response.ok);
  const codes = (await response.json()).oobCodes;
  const code = codes.filter(code => code.email === email && code.requestType === requestType).at(-1);
  assert.ok(code, `Expected local ${requestType} email`);
  return code.oobCode;
}
async function verify(employee) {
  await employee.authentication.sendEmployeeVerification();
  await authSdk.applyActionCode(employee.auth, await oob(employee.auth.currentUser.email, 'VERIFY_EMAIL'));
  assert.equal(await employee.authentication.refreshEmployeeVerification(), true);
}
const businessId = 'flore-damore';
function claimBatch(employee, invitation, patch = {}, acceptOnly = false) {
  const uid = employee.auth.currentUser.uid;
  const batch = firestore.writeBatch(employee.db);
  if (!acceptOnly) batch.set(firestore.doc(employee.db, 'businesses', invitation.businessId, 'members', uid), {
    uid, businessId: invitation.businessId, invitationId: invitation.id, name: invitation.name, email: invitation.email,
    role: invitation.role, active: true, createdBy: invitation.createdBy,
    createdAt: firestore.serverTimestamp(), updatedAt: firestore.serverTimestamp(), ...patch,
  });
  batch.update(firestore.doc(employee.db, 'businesses', invitation.businessId, 'invitations', invitation.id), {
    status: 'accepted', acceptedBy: uid, acceptedAt: firestore.serverTimestamp(),
  });
  return batch.commit();
}
async function denied(promise) { await assert.rejects(promise, error => error.code === 'permission-denied'); }
(async () => {
  for (const url of [`http://127.0.0.1:8189/emulator/v1/projects/${projectId}/databases/(default)/documents`, `http://127.0.0.1:9099/emulator/v1/projects/${projectId}/accounts`]) {
    const response = await fetch(url, { method: 'DELETE' }); assert.ok(response.ok);
  }
  const owner = client('owner');
  await owner.authentication.createEmployeeAccount({ email: 'owner@example.com', password: 'OwnerPassword123!' });
  await seed(`businesses/${businessId}/members/${owner.auth.currentUser.uid}`, { uid: owner.auth.currentUser.uid, businessId, name: 'Owner', email: 'owner@example.com', role: 'owner', active: true });
  const employee = client('employee');
  const inviteInput = { businessId, name: 'Employee', email: ' Employee@Example.com ', role: 'staff', createdBy: owner.auth.currentUser.uid };
  await owner.invitations.createBusinessInvitation(inviteInput);
  await assert.rejects(owner.invitations.createBusinessInvitation(inviteInput), /pending invitation already exists/);
  const pending = await owner.invitations.getPendingBusinessInvitations(businessId);
  assert.equal(pending.length, 1);
  const invitation = pending[0];
  assert.equal(invitation.email, 'employee@example.com');
  await employee.authentication.createEmployeeAccount({ email: invitation.email, password: 'EmployeePassword123!' });
  assert.ok(employee.auth.currentUser.uid, 'Account exists in Firebase Authentication');
  await assert.rejects(employee.invitations.claimBusinessInvitation(businessId, invitation.id, employee.auth.currentUser.uid, invitation.email), /Verify your email/);
  await denied(claimBatch(employee, invitation));
  await verify(employee);
  assert.equal((await employee.invitations.findPendingInvitation(businessId, invitation.email)).id, invitation.id);
  await denied(claimBatch(employee, invitation, { role: 'owner' }));
  await denied(claimBatch(employee, invitation, { name: 'Forged name' }));
  await denied(claimBatch(employee, invitation, { createdBy: employee.auth.currentUser.uid }));
  await denied(claimBatch(employee, invitation, {}, true));
  const stranger = client('stranger');
  await stranger.authentication.createEmployeeAccount({ email: 'stranger@example.com', password: 'StrangerPassword123!' });
  await verify(stranger);
  await denied(claimBatch(stranger, invitation));
  await denied(firestore.getDoc(firestore.doc(stranger.db, 'businesses', businessId, 'invitations', invitation.id)));
  await employee.invitations.claimBusinessInvitation(businessId, invitation.id, employee.auth.currentUser.uid, invitation.email);
  await employee.invitations.claimBusinessInvitation(businessId, invitation.id, employee.auth.currentUser.uid, invitation.email);
  assert.equal((await firestore.getDoc(firestore.doc(employee.db, 'businesses', businessId, 'members', employee.auth.currentUser.uid))).get('role'), 'staff');
  assert.equal((await owner.invitations.getPendingBusinessInvitations(businessId)).length, 0);
  // Existing employee accounts can activate another branch; no collection-group query is needed.
  await seed('organizations/flore-damore/branches/second', { businessId: 'second', name: 'Second branch', active: true });
  await owner.invitations.createBusinessInvitation({ ...inviteInput, businessId: 'second' });
  const other = await employee.invitations.findPendingInvitationAcrossBranches(invitation.email);
  assert.equal(other.businessId, 'second');
  await owner.invitations.cancelBusinessInvitation('second', other.id);
  await assert.rejects(employee.invitations.claimBusinessInvitation('second', other.id, employee.auth.currentUser.uid, invitation.email), /no longer pending/);
  await owner.invitations.createBusinessInvitation({ ...inviteInput, businessId: 'second' });
  await employee.invitations.claimBusinessInvitation('second', other.id, employee.auth.currentUser.uid, invitation.email);
  await denied(firestore.updateDoc(firestore.doc(employee.db, 'businesses', businessId, 'members', employee.auth.currentUser.uid), { role: 'owner' }));
  // Existing Google users use a reset link to add password sign-in while keeping their UID.
  const google = client('google');
  const credential = authSdk.GoogleAuthProvider.credential(JSON.stringify({ sub: 'google-user', email: 'google@example.com', email_verified: true }));
  const googleUser = await authSdk.signInWithCredential(google.auth, credential);
  const googleUid = googleUser.user.uid;
  await authSdk.signOut(google.auth);
  await google.authentication.sendResetPasswordEmail('google@example.com');
  await authSdk.confirmPasswordReset(google.auth, await oob('google@example.com', 'PASSWORD_RESET'), 'NewPassword123!');
  await google.authentication.loginWithEmailAndPassword({ email: 'google@example.com', password: 'NewPassword123!' });
  assert.equal(google.auth.currentUser.uid, googleUid);
  console.log('PASS: owner invitations; duplicate prevention; Auth account creation; verification email; atomic activation; wrong-email/unverified/forged-role rejection; pending list; cancellation/re-invitation; other-branch activation; existing Google password setup preserves UID.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  for (const config of clients) { await firestore.terminate(config.db); await deleteApp(config.app); }
});
