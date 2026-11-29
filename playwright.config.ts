import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (plan: e2e/, spec §21). Runs against the production build of
 * the web app, on a desktop and a phone-sized browser.
 *
 *   pnpm build && pnpm e2e
 *
 * Set PW_CHANNEL=msedge (or chrome) to use an installed browser instead of
 * downloading Playwright's Chromium (`pnpm e2e:install`).
 */
const channel = process.env.PW_CHANNEL || undefined;
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm --filter @workproof/web start',
        url: `${baseURL}/login`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
