import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { sentEmails } from '../src/adapters/email/provider';
import { createApp } from '../src/app';

export const app = createApp();
export const ORIGIN = 'http://localhost:3000';

/** A cookie-keeping client that sends the web app's Origin (CSRF check). */
export function client() {
  const agent = request.agent(app);
  return {
    agent,
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set('Origin', ORIGIN).send(body),
    patch: (url: string, body?: object) => agent.patch(url).set('Origin', ORIGIN).send(body),
  };
}

export function uniqueEmail(label = 'user') {
  return `${label}-${randomUUID().slice(0, 8)}@example.com`;
}

export const GOOD_PASSWORD = 'tea plantation sunrise';

export function registration(overrides: Record<string, unknown> = {}) {
  return {
    companyName: `Test Co ${randomUUID().slice(0, 6)}`,
    name: 'Test Owner',
    email: uniqueEmail('owner'),
    password: GOOD_PASSWORD,
    countryCode: 'LK',
    timezone: 'Asia/Colombo',
    baseCurrency: 'LKR',
    language: 'en',
    businessCategory: 'cleaning',
    acceptTerms: true,
    ...overrides,
  };
}

/** Registers a new company and returns its signed-in owner client. */
export async function registeredOwner(overrides: Record<string, unknown> = {}) {
  const c = client();
  const input = registration(overrides);
  const res = await c.post('/api/v1/auth/register', input);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { ...c, input, me: res.body.data };
}

/** The newest one-time link token sent to `to` whose URL contains `path`. */
export function linkTokenFor(to: string, path: string) {
  const mail = [...sentEmails].reverse().find((m) => m.to === to && m.text.includes(path));
  const match = mail?.text.match(new RegExp(`${path}\\?token=([A-Za-z0-9_-]+)`));
  if (!match?.[1]) throw new Error(`no ${path} email for ${to}`);
  return match[1];
}

/** Confirms the owner's email through the emailed link (needed before inviting people). */
export async function verifyEmailOf(email: string) {
  const token = linkTokenFor(email, '/verify-email');
  const res = await client().post('/api/v1/auth/verify-email', { token });
  if (res.status !== 200) throw new Error(`verify failed: ${JSON.stringify(res.body)}`);
}

/** The newest invitation token emailed to `to`. */
export function inviteTokenFor(to: string) {
  const mail = [...sentEmails].reverse().find((m) => m.to === to && m.text.includes('/invite/'));
  const match = mail?.text.match(/\/invite\/([A-Za-z0-9_-]+)/);
  if (!match?.[1]) throw new Error(`no invitation email for ${to}`);
  return match[1];
}
