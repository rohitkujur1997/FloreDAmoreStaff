const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleUnderTest = { exports: {} };
new Function('module', 'exports', ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../src/utils/service-error.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(moduleUnderTest, moduleUnderTest.exports);
const { describeServiceError } = moduleUnderTest.exports;
test('quota failures are never described as internet or employee activation failures', () => {
  for (const error of [{ code: 'resource-exhausted' }, { code: 'firestore/resource-exhausted' }, new Error('Quota exceeded.')]) {
    const result = describeServiceError(error);
    assert.equal(result.kind, 'quota');
    assert.match(result.action, /If the daily allowance/);
    assert.match(result.action, /Clearing cache or reinstalling will not reset/);
  }
});
test('structured error codes distinguish connection, permissions, sessions and setup', () => {
  for (const [code, kind] of [['unavailable', 'connection'], ['deadline-exceeded', 'connection'], ['auth/network-request-failed', 'connection'], ['permission-denied', 'access'], ['unauthenticated', 'session'], ['auth/user-token-expired', 'session'], ['failed-precondition', 'setup']]) {
    assert.equal(describeServiceError({ code }).kind, kind);
  }
});
test('unknown failures provide safe guidance without exposing raw details', () => {
  const result = describeServiceError(new Error('secret project/path/internal stack'));
  assert.equal(result.kind, 'unknown');
  assert.ok(!JSON.stringify(result).includes('secret'));
});
