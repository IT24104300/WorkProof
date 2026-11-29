import { test } from '@playwright/test';

/**
 * Onboarding: register a company, sign in, invite a user (AC-01, AC-11).
 * Built in Phase 1 (F1-F4). Each step below becomes a real test when its feature lands.
 */
test.describe('onboarding', () => {
  test.fixme('owner registers a company and lands on the onboarding checklist', async () => {});
  test.fixme('owner signs out and signs back in', async () => {});
  test.fixme('owner invites a dispatcher who accepts and sees only permitted pages', async () => {});
  test.fixme('a user from another company cannot open these records (AC-02)', async () => {});
});
