import { test } from '@playwright/test';

/**
 * Evidence and approval: capture photos, inspect, customer approves (AC-05, AC-06, AC-08).
 * Built in Phase 3 (F10-F11). Each step below becomes a real test when its feature lands.
 */
test.describe('evidence and approval', () => {
  test.fixme('staff uploads photos and they appear in the job gallery', async () => {});
  test.fixme('customer approves through the one-time link', async () => {});
  test.fixme('customer requests rework and the job returns to the staff member', async () => {});
});
