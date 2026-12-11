import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      'apps/desktop/release/**',
      '**/generated/**',
      '**/coverage/**',
      '.specify/**',
      '.claude/**',
      '**/playwright-report/**',
      '**/test-results/**',
      'apps/client/android/**',
      'apps/client/ios/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } },
  { languageOptions: { globals: { ...globals.node, ...globals.browser } } },
);
