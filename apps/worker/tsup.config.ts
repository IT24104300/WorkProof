import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  clean: true,
  sourcemap: true,
  noExternal: [/^@workproof\//],
  // Prisma loads its query engine at runtime, so it must stay a real dependency.
  external: ['@prisma/client', '.prisma/client'],
});
