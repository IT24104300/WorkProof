import { base, react } from '@workproof/config/eslint';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/next-env.d.ts',
      'apps/web/public/sw.js',
    ],
  },
  ...base,
  ...react.map((c) => ({ ...c, files: ['apps/web/**/*.{ts,tsx}'] })),
];
