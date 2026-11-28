import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  clean: true,
  sourcemap: true,
  // Workspace packages ship TypeScript source, so bundle them into the output.
  noExternal: [/^@workproof\//],
  // Prisma loads its query engine at runtime, so it must stay a real dependency.
  external: ['@prisma/client', '.prisma/client'],
});
