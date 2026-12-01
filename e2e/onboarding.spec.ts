import { test } from '@playwright/test';

/**
 * Onboarding: register a company, sign in, invite a user (AC-01, AC-11).
 * The rest is built in Phase 1 (F2-F4). Each step below becomes a real test when its feature lands.
 */
test.describe('onboarding', () => {
  // Registration, the checklist, sign-in and sign-out are covered in identity.spec.ts (F1).
  test.fixme('owner invites a dispatcher who accepts and sees only permitted pages', async () => {});
  test.fixme('a user from another company cannot open these records (AC-02)', async () => {});
});
