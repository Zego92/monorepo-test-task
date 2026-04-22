import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      // Disabled: rule is unaware of TypeScript `design:paramtypes` metadata
      // emitted for NestJS DI. Its auto-fix rewrites constructor-injected
      // classes to `import type`, which is erased at runtime and breaks
      // dependency resolution (`Nest can't resolve dependencies of X`).
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];
