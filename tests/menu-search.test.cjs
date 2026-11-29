const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync('src/features/menu/menu-search.ts', 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const search = { exports: {} };
new Function('module', 'exports', outputText)(search, search.exports);
const { filterMenuItems } = search.exports;

const categories = [{ id: 'beverages', name: 'Drinks' }, { id: 'food', name: 'Breakfast' }];
const latte = { categoryId: 'beverages', name: 'Café Latte', description: 'Espresso and oat milk' };
const toast = { categoryId: 'food', name: 'Avocado Toast', description: 'Lemon and chilli' };
const cake = { categoryId: 'unknown', name: 'Chocolate Cake', description: null };
const dishes = [latte, toast, cake];

test('menu search finds dishes across categories by name, description, and category', () => {
  assert.deepEqual(filterMenuItems(dishes, categories, 'food', ' cafe OAT drinks '), [latte]);
  assert.deepEqual(filterMenuItems(dishes, categories, 'beverages', 'breakfast chilli'), [toast]);
  assert.deepEqual(filterMenuItems(dishes, categories, 'beverages', 'choc'), [cake]);
  assert.deepEqual(filterMenuItems(dishes, categories, null, 'cafe chilli'), []);
});

test('clearing search restores the selected category and All dishes includes uncategorized entries', () => {
  assert.deepEqual(filterMenuItems(dishes, categories, 'food', '   '), [toast]);
  assert.deepEqual(filterMenuItems(dishes, categories, null, ''), dishes);
});
