const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const host = tag => ({ children, accessibilityLabel }) => React.createElement(tag, { "aria-label": accessibilityLabel }, children);
function page(member) {
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync('src/components/StaffPage.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mocks = {
    '@/src/constants/appearance': { appearance: {}, fontSize: {}, controls: {}, layout: {}, space: {}, radius: {}, textStyles: {} },
    './WorkspaceHeader': { WorkspaceHeader: ({ title, subtitle, action }) => React.createElement('header', null, title, subtitle, action) },
    'expo-router': { router: {} },
    'react/jsx-runtime': require('react/jsx-runtime'),
    'react-native': { Pressable: host('button'), ScrollView: host('main'), Text: host('span'), View: host('div'), StyleSheet: { create: x => x } },
    'react-native-safe-area-context': { SafeAreaView: host('section') },
    '../features/members/useRole': { useRole: () => ({ member }) },
    './navigation/StaffNavigation': { StaffIcon: () => null },
  };
  new Function('require', 'module', 'exports', source)(name => {
    if (name in mocks) return mocks[name];
    throw Error(name);
  }, module, module.exports);
  return props => renderToStaticMarkup(React.createElement(module.exports.StaffPage, { title: 'Activate invitation', ...props }, 'Create my account'));
}
test('activation content renders without a member and does not expose settings', () => {
  const html = page(null)({ allowWithoutMember: true });
  assert.match(html, /Create my account/);
  assert.match(html, /Staff account setup/);
  assert.doesNotMatch(html, /Settings/);
});
test('staff pages still require a member by default', () => {
  assert.equal(page(null)({}), '');
  assert.match(page({ role: 'staff' })({}), /Create my account/);
});
