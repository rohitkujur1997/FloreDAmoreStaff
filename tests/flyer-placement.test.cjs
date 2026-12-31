const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const source = fs.readFileSync("src/features/flyers/placement.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const { moveQr, resizeQr } = new Function("exports", outputText + "\nreturn exports;")({});

test("dragging keeps the entire square on portrait and landscape artwork", () => {
  const start = { x: 0.25, y: 0.2, size: 0.2 };
  assert.deepEqual(moveQr(start, 1, 1, 2), { x: 0.8, y: 0.6, size: 0.2 });
  assert.deepEqual(moveQr(start, 1, 1, 0.5), { x: 0.8, y: 0.9, size: 0.2 });
  assert.deepEqual(moveQr(start, -1, -1, 1), { x: 0, y: 0, size: 0.2 });
});

test("resizing keeps the top left fixed and respects the closest edge", () => {
  const start = { x: 0.25, y: 0.5, size: 0.1 };
  assert.deepEqual(resizeQr(start, 1, 2), { ...start, size: 0.25 });
  assert.deepEqual(resizeQr(start, 1, 0.5), { ...start, size: 0.75 });
  assert.equal(resizeQr(start, -1, 1).size, 0.05);
  assert.equal(resizeQr({ ...start, x: 0, y: 0 }, 10, 1).size, 0.9);
});
