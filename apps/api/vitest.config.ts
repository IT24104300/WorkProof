import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    // Database tests sign people up (Argon2) and share one local database; give them room.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
