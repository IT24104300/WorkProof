import { execFileSync } from 'node:child_process';
import { test as setup, expect } from '@playwright/test';
import { OWNER_STATE } from '../playwright.config';
import { newCompany } from './helpers';

/**
 * Registers one company through the real API, confirms the owner's email (as if
 * they clicked the emailed link) and saves the session cookie for the other tests.
 */
setup('register a company owner', async ({ request }) => {
  const company = newCompany();
  const res = await request.post('/api/v1/auth/register', { data: company });
  expect(res.status(), await res.text()).toBe(201);
  execFileSync(process.execPath, ['e2e/support/verify-email.mjs', company.email], {
    stdio: 'inherit',
  });
  await request.storageState({ path: OWNER_STATE });
});
