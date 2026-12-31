const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const { outputText } = ts.transpileModule(fs.readFileSync("src/constants/appearance.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const { appearance, controls } = new Function("require", "exports", outputText + "\nreturn exports;")(
  () => ({ Platform: { select: options => options.default } }), {},
);

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
    const c = parseInt(channel, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(fg, bg, minimum = 4.5) {
  const a = luminance(fg);
  const b = luminance(bg);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= minimum, fg + " on " + bg + " has contrast " + ratio.toFixed(2));
}

test("text, links and secondary labels are legible on the light service surfaces", () => {
  for (const bg of [appearance.background, appearance.surface, appearance.surfaceRaised, appearance.cream]) {
    for (const fg of [appearance.text, appearance.muted, appearance.accent]) checkContrast(fg, bg);
  }
  checkContrast(appearance.error, appearance.errorSurface);
  checkContrast(appearance.success, appearance.background);
});

test("actions and input outlines have sufficient contrast", () => {
  checkContrast(controls.primaryText.color, controls.primary.backgroundColor);
  checkContrast(appearance.onAccent, appearance.danger);
  checkContrast(controls.field.borderColor, appearance.background, 3);
  checkContrast(controls.field.borderColor, controls.field.backgroundColor, 3);
});
