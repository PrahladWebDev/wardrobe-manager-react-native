// ESLint (flat config) — run with `npm run lint`.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['node_modules/**', 'dist/**', '.expo/**', 'web-build/**'],
  },
  {
    rules: {
      'react/display-name': 'off',
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['warn', { caughtErrors: 'none', ignoreRestSiblings: true }],
      // React Compiler checks: useful hints, but the app predates them.
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/static-components': 'warn',
      'react-hooks/use-memo': 'warn',
      'import/no-named-as-default-member': 'off',
      'import/no-unresolved': ['error', { ignore: ['\\.ttf$'] }],
    },
  },
]);
