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
    put: (url: string, body?: object) => agent.put(url).set('Origin', ORIGIN).send(body),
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

type Owner = Awaited<ReturnType<typeof registeredOwner>>;

/** The id of a role (built-in or custom) as the owner's company sees it. */
export async function roleIdFor(owner: Owner, key: string) {
  const roles = (await owner.get('/api/v1/roles')).body.data as { id: string; key: string }[];
  const role = roles.find((r) => r.key === key);
  if (!role) throw new Error(`no role ${key}`);
  return role.id;
}

/** A registered owner whose email is confirmed (needed for invites and exports). */
export async function verifiedOwner() {
  const owner = await registeredOwner();
  await verifyEmailOf(owner.input.email);
  return owner;
}

/** Invites someone with a role and has them accept; returns their signed-in client. */
export async function addMember(
  owner: Owner,
  roleKey: string,
  extra: Record<string, unknown> = {},
) {
  const email = uniqueEmail(roleKey);
  const res = await owner.post('/api/v1/users', {
    email,
    roleId: await roleIdFor(owner, roleKey),
    ...extra,
  });
  if (res.status !== 201) throw new Error(`invite failed: ${JSON.stringify(res.body)}`);
  const member = client();
  const accepted = await member.post('/api/v1/invitations/accept', {
    token: inviteTokenFor(email),
    name: `Member ${roleKey}`,
    password: 'galle fort lighthouse',
    acceptTerms: true,
  });
  if (accepted.status !== 200) throw new Error(`accept failed: ${JSON.stringify(accepted.body)}`);
  return { ...member, email, userId: accepted.body.data.user.id as string };
}
