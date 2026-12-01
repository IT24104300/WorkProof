import { randomUUID } from 'node:crypto';

/** Signed-out browser state, for pages that must be seen without a session. */
export const SIGNED_OUT = { cookies: [], origins: [] };

export const PASSWORD = 'tea plantation sunrise';

export function newCompany() {
  const id = randomUUID().slice(0, 8);
  return {
    companyName: `E2E Services ${id}`,
    name: 'E2E Owner',
    email: `e2e-${id}@example.com`,
    password: PASSWORD,
    countryCode: 'LK',
    timezone: 'Asia/Colombo',
    baseCurrency: 'LKR',
    language: 'en',
    businessCategory: 'cleaning',
    acceptTerms: true,
  };
}
