import { test as setup, expect } from '@playwright/test';
import { OWNER_STATE } from '../playwright.config';
import { newCompany } from './helpers';

/** Registers one company through the real API and saves the owner's session cookie. */
setup('register a company owner', async ({ request }) => {
  const res = await request.post('/api/v1/auth/register', { data: newCompany() });
  expect(res.status(), await res.text()).toBe(201);
  await request.storageState({ path: OWNER_STATE });
});
