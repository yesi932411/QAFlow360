// ESLint (flat config) · QAFlow 360 Frontend — React 19 + Vite.
//   npm run lint        revisa el código (lo ejecuta el CI)
//   npm run lint:fix    corrige lo que se pueda de forma automática
// eslint-plugin-react aún no soporta ESLint 10; ESLint 10 ya reconoce el uso de variables en JSX,
// y las reglas de React que importan vienen de react-hooks (incluye las del React Compiler)
// y react-refresh (HMR de Vite).
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist/', 'node_modules/', 'coverage/', 'e2e/node_modules/', 'e2e/test-results/', 'e2e/playwright-report/'] },

  js.configs.recommended,
  reactHooks.configs.flat['recommended-latest'],
  reactRefresh.configs.vite,
  // Los contextos exportan su proveedor y su hook (useAuth, useProyecto, useAvisos): patrón estándar.
  {
    files: ['src/context/**/*.jsx'],
    rules: { 'react-refresh/only-export-components': ['error', { allowExportNames: ['useAuth', 'useProyecto', 'useAvisos'] }] },
  },

  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-shadow': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-console': 'warn',
      curly: ['error', 'multi-line'],
      'object-shorthand': ['error', 'always'],
      'prefer-template': 'error',
    },
  },

  // Configuración de Vite y de ESLint: corren en Node.
  {
    files: ['vite.config.js', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },

  // Pruebas E2E (Playwright): corren en Node, no en el navegador.
  {
    files: ['e2e/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];
