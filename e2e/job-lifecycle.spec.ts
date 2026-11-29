import { test } from '@playwright/test';

/**
 * Job lifecycle: create, assign, start and submit a job (AC-03, AC-04, AC-07, AC-12).
 * Built in Phase 2 (F5-F9). Each step below becomes a real test when its feature lands.
 */
test.describe('job lifecycle', () => {
  test.fixme('manager creates a job for a customer site and assigns staff', async () => {});
  test.fixme('staff accepts, starts and completes the checklist on a phone', async () => {});
  test.fixme('staff submits while offline and the update syncs on reconnect', async () => {});
  test.fixme('invalid status changes are refused', async () => {});
});
