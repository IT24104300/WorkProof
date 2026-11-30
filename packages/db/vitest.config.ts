import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // DB tests share one database; run files one at a time.
    fileParallelism: false,
  },
});
