import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Rules for every TypeScript/JavaScript file in the repo. */
export const base = [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      // spec §19: no string-built SQL. Use Prisma queries or the tagged
      // $queryRaw`...` / $executeRaw`...` forms, which send values as parameters.
      'no-restricted-properties': [
        'error',
        ...['$queryRawUnsafe', '$executeRawUnsafe'].map((property) => ({
          property,
          message:
            'String-built SQL is not allowed (SQL injection risk). Use the tagged $queryRaw`...` / $executeRaw`...` template instead.',
        })),
      ],
    },
  },
  prettier,
];

/** Extra rules for React code (apps/web). */
export const react = [
  {
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser } },
    rules: reactHooks.configs.recommended.rules,
  },
];

export default base;
