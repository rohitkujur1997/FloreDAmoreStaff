const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleUnderTest = { exports: {} };
new Function('module', 'exports', ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../src/features/notifications/dispatch-pacing.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(moduleUnderTest, moduleUnderTest.exports);
const { createDispatchPacing } = moduleUnderTest.exports;
test('idle checks wait five minutes and cannot overlap', () => {
  let now = 0; const pacing = createDispatchPacing(() => now);
  assert.equal(pacing.begin(), true); assert.equal(pacing.begin(), false);
  pacing.success(false); now = 299999; assert.equal(pacing.begin(), false);
  now++; assert.equal(pacing.begin(), true);
});
test('active work keeps the existing thirty-second cadence', () => {
  let now = 0; const pacing = createDispatchPacing(() => now);
  pacing.begin(); pacing.success(true); now = 29999; assert.equal(pacing.begin(), false);
  now++; assert.equal(pacing.begin(), true);
});
test('quota errors pause dispatch thirty minutes, including repeated foreground attempts', () => {
  for (const code of ['resource-exhausted', 'firestore/resource-exhausted']) {
    let now = 0; const pacing = createDispatchPacing(() => now);
    pacing.begin(); pacing.failure({ code });
    for (now = 30000; now < 1800000; now += 30000) assert.equal(pacing.begin(), false);
    assert.equal(pacing.begin(), true);
  }
});
test('other errors back off and a successful cycle resets failure count', () => {
  let now = 0; const pacing = createDispatchPacing(() => now);
  pacing.begin(); pacing.failure({ code: 'unavailable' }); now = 30000; assert.equal(pacing.begin(), true);
  pacing.failure({ code: 'unavailable' }); now = 60000; assert.equal(pacing.begin(), false);
  now = 90000; assert.equal(pacing.begin(), true); pacing.success(true);
  now = 120000; assert.equal(pacing.begin(), true); pacing.failure({ code: 'unavailable' });
  now = 150000; assert.equal(pacing.begin(), true);
});
