import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { sentEmails } from '../../src/adapters/email/provider';
import { totpCode } from '../../src/common/security/totp';
import { hashToken, newToken } from '../../src/common/security/tokens';
import {
  GOOD_PASSWORD,
  client,
  linkTokenFor,
  registeredOwner,
  registration,
  uniqueEmail,
} from '../helpers';

/**
 * F1 identity, authentication and tenant onboarding, end to end over HTTP against
 * a real Postgres (DB_TESTS=1; CI runs it as the restricted app role).
 */
describe.skipIf(process.env.DB_TESTS !== '1')('F1 identity and onboarding', () => {
  afterAll(() => prisma.$disconnect());

  describe('registration (AC-01)', () => {
    it('creates an isolated company workspace with the user as owner', async () => {
      const { me, input, get } = await registeredOwner();
      expect(me.user.email).toBe(input.email);
      expect(me.user.emailVerified).toBe(false);
      expect(me.activeTenant).toMatchObject({
        name: input.companyName,
        timezone: 'Asia/Colombo',
        baseCurrency: 'LKR',
        defaultLanguage: 'en',
      });
      expect(me.membership.role.key).toBe('owner');
      expect(me.membership.permissions).toContain('company.update');

      const again = await get('/api/v1/auth/me');
      expect(again.status).toBe(200);

      const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: me.activeTenant.id } });
      expect(tenant.businessCategory).toBe('cleaning');
      const legal = await prisma.legalAcceptance.findMany({ where: { userId: me.user.id } });
      expect(legal.map((l) => l.document).sort()).toEqual(['privacy', 'terms']);
    });

    it('sets a secure session cookie', async () => {
      const c = client();
      const res = await c.post('/api/v1/auth/register', registration());
      const cookie = res.headers['set-cookie']?.[0] ?? '';
      expect(cookie).toMatch(/^wp_session=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
    });

    it('refuses a second account with the same email', async () => {
      const { input } = await registeredOwner();
      const res = await client().post(
        '/api/v1/auth/register',
        registration({ email: input.email }),
      );
      expect(res.status).toBe(409);
      expect(res.body.error.details[0]).toEqual({ field: 'email', issue: 'email_taken' });
    });

    it('refuses common passwords and missing terms acceptance', async () => {
      const weak = await client().post(
        '/api/v1/auth/register',
        registration({ password: 'password1234' }),
      );
      expect(weak.status).toBe(400);
      expect(weak.body.error.details[0]).toEqual({
        field: 'password',
        issue: 'password_too_common',
      });

      const noTerms = await client().post(
        '/api/v1/auth/register',
        registration({ acceptTerms: false }),
      );
      expect(noTerms.status).toBe(400);
      expect(noTerms.body.error.details[0].field).toBe('acceptTerms');
    });

    it('rejects unknown time zones and currencies', async () => {
      const res = await client().post(
        '/api/v1/auth/register',
        registration({ timezone: 'Mars/Base', baseCurrency: 'XYZ1' }),
      );
      expect(res.status).toBe(400);
      expect(res.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'baseCurrency',
        'timezone',
      ]);
    });
  });

  describe('sign in, sessions and sign out', () => {
    it('gives the same answer for a wrong password and an unknown email', async () => {
      const { input } = await registeredOwner();
      const wrong = await client().post('/api/v1/auth/login', {
        email: input.email,
        password: 'not the password',
      });
      const unknown = await client().post('/api/v1/auth/login', {
        email: uniqueEmail('nobody'),
        password: 'not the password',
      });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body.error.message).toBe(unknown.body.error.message);
    });

    it('signs in, then signs out so the session stops working', async () => {
      const { input } = await registeredOwner();
      const c = client();
      const login = await c.post('/api/v1/auth/login', {
        email: input.email.toUpperCase(),
        password: GOOD_PASSWORD,
      });
      expect(login.status).toBe(200);
      expect(login.body.data.user.email).toBe(input.email);
      expect((await c.get('/api/v1/auth/me')).status).toBe(200);

      expect((await c.post('/api/v1/auth/logout')).status).toBe(200);
      expect((await c.get('/api/v1/auth/me')).status).toBe(401);
    });

    it('signs out on every device at once', async () => {
      const { input } = await registeredOwner();
      const phone = client();
      const laptop = client();
      for (const device of [phone, laptop]) {
        await device.post('/api/v1/auth/login', { email: input.email, password: GOOD_PASSWORD });
      }
      expect((await phone.post('/api/v1/auth/logout-all')).status).toBe(200);
      expect((await phone.get('/api/v1/auth/me')).status).toBe(401);
      expect((await laptop.get('/api/v1/auth/me')).status).toBe(401);
    });

    it('rotates the session token on refresh; the old token stops working', async () => {
      const owner = await registeredOwner();
      const oldCookie = (await owner.get('/api/v1/auth/me')).request.cookies;
      const refreshed = await owner.post('/api/v1/auth/refresh');
      expect(refreshed.status).toBe(200);
      expect(refreshed.headers['set-cookie']?.[0]).toMatch(/^wp_session=/);
      expect((await owner.get('/api/v1/auth/me')).status).toBe(200);

      const stale = client();
      const res = await stale.agent.get('/api/v1/auth/me').set('Cookie', String(oldCookie));
      expect(res.status).toBe(401);
    });

    it('locks the account after 10 wrong passwords', async () => {
      const { input } = await registeredOwner();
      for (let i = 0; i < 10; i++) {
        await client().post('/api/v1/auth/login', { email: input.email, password: `wrong-${i}` });
      }
      const res = await client().post('/api/v1/auth/login', {
        email: input.email,
        password: GOOD_PASSWORD,
      });
      expect(res.status).toBe(429);
      // The owner is told by email (spec §19: alerts for account takeover).
      expect(sentEmails.some((m) => m.to === input.email && /was locked/.test(m.subject))).toBe(
        true,
      );
    });

    it('rejects state-changing requests from another website', async () => {
      const owner = await registeredOwner();
      const res = await owner.agent
        .patch('/api/v1/company')
        .set('Origin', 'https://evil.example')
        .send({ name: 'Hacked' });
      expect(res.status).toBe(403);
    });
  });

  describe('email verification and password reset', () => {
    it('confirms the email address through the emailed link, once', async () => {
      const owner = await registeredOwner();
      const token = linkTokenFor(owner.input.email, '/verify-email');
      expect((await client().post('/api/v1/auth/verify-email', { token })).status).toBe(200);
      expect((await owner.get('/api/v1/auth/me')).body.data.user.emailVerified).toBe(true);
      expect((await client().post('/api/v1/auth/verify-email', { token })).status).toBe(400);
    });

    it('resets the password, signs out everywhere, and the link works once', async () => {
      const owner = await registeredOwner();
      const forgot = await client().post('/api/v1/auth/forgot-password', {
        email: owner.input.email,
      });
      expect(forgot.status).toBe(200);
      const token = linkTokenFor(owner.input.email, '/reset-password');

      const newPassword = 'monsoon rain on the hills';
      const reset = await client().post('/api/v1/auth/reset-password', {
        token,
        password: newPassword,
      });
      expect(reset.status).toBe(200);
      expect((await owner.get('/api/v1/auth/me')).status).toBe(401);

      const login = await client().post('/api/v1/auth/login', {
        email: owner.input.email,
        password: newPassword,
      });
      expect(login.status).toBe(200);
      expect(
        sentEmails.some(
          (m) => m.to === owner.input.email && /password was changed/.test(m.subject),
        ),
      ).toBe(true);
      expect(
        (await client().post('/api/v1/auth/reset-password', { token, password: newPassword }))
          .status,
      ).toBe(400);
    });

    it('answers the same whether or not the account exists', async () => {
      const res = await client().post('/api/v1/auth/forgot-password', {
        email: uniqueEmail('ghost'),
      });
      expect(res.status).toBe(200);
    });
  });

  describe('two-step sign-in (MFA)', () => {
    it('needs a confirmed email address first', async () => {
      const owner = await registeredOwner();
      const res = await owner.post('/api/v1/auth/mfa/setup');
      expect(res.status).toBe(403);
    });

    it('requires the authenticator code after the password', async () => {
      const owner = await registeredOwner();
      const verifyToken = linkTokenFor(owner.input.email, '/verify-email');
      await client().post('/api/v1/auth/verify-email', { token: verifyToken });
      const setup = await owner.post('/api/v1/auth/mfa/setup');
      expect(setup.status).toBe(200);
      const { secret, otpauthUri } = setup.body.data;
      expect(otpauthUri).toContain('otpauth://totp/');

      expect((await owner.post('/api/v1/auth/mfa/enable', { code: '000000' })).status).toBe(400);
      expect((await owner.post('/api/v1/auth/mfa/enable', { code: totpCode(secret) })).status).toBe(
        200,
      );
      expect(
        sentEmails.some(
          (m) => m.to === owner.input.email && /Two-step sign-in is now on/.test(m.subject),
        ),
      ).toBe(true);
      const stored = await prisma.user.findUniqueOrThrow({ where: { email: owner.input.email } });
      expect(stored.mfaSecretEnc).not.toContain(secret);

      const c = client();
      const login = await c.post('/api/v1/auth/login', {
        email: owner.input.email,
        password: GOOD_PASSWORD,
      });
      expect(login.body.data).toEqual({ mfaRequired: true });
      expect((await c.get('/api/v1/auth/me')).status).toBe(401);

      const verified = await c.post('/api/v1/auth/mfa/verify', { code: totpCode(secret) });
      expect(verified.status).toBe(200);
      expect(verified.body.data.user.mfaEnabled).toBe(true);
      expect((await c.get('/api/v1/auth/me')).status).toBe(200);
    });
  });

  describe('company profile and setup checklist', () => {
    it('reads and updates the company, and records who changed what', async () => {
      const owner = await registeredOwner();
      expect((await owner.get('/api/v1/company')).body.data.timezone).toBe('Asia/Colombo');

      const res = await owner.patch('/api/v1/company', {
        timezone: 'Asia/Kolkata',
        defaultLanguage: 'ta',
      });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ timezone: 'Asia/Kolkata', defaultLanguage: 'ta' });

      const bad = await owner.patch('/api/v1/company', { baseCurrency: 'RS' });
      expect(bad.status).toBe(400);

      const onboarding = await owner.get('/api/v1/company/onboarding');
      const profile = onboarding.body.data.steps.find(
        (s: { key: string }) => s.key === 'companyProfile',
      );
      expect(profile.done).toBe(true);
      expect(onboarding.body.data.total).toBe(5);
    });
  });

  describe('branches', () => {
    it('creates, lists, reads and updates branches', async () => {
      const owner = await registeredOwner();
      const created = await owner.post('/api/v1/branches', {
        name: 'Kandy',
        address: 'Peradeniya Road',
      });
      expect(created.status).toBe(201);
      const id = created.body.data.id;

      const list = await owner.get('/api/v1/branches?limit=10');
      expect(list.body.data.map((b: { id: string }) => b.id)).toContain(id);
      expect(list.body.meta.nextCursor).toBeNull();

      const updated = await owner.patch(`/api/v1/branches/${id}`, { status: 'INACTIVE' });
      expect(updated.body.data.status).toBe('INACTIVE');
      expect((await owner.get(`/api/v1/branches/${id}`)).body.data.name).toBe('Kandy');
    });

    it('lets only roles with branch.manage add branches', async () => {
      const owner = await registeredOwner();
      const staff = await registeredOwner();
      const fieldStaff = await prisma.role.findFirstOrThrow({
        where: { tenantId: null, key: 'field_staff' },
      });
      // Make the second user a field-staff member of the first company.
      await prisma.membership.create({
        data: {
          tenantId: owner.me.activeTenant.id,
          userId: staff.me.user.id,
          roleId: fieldStaff.id,
        },
      });
      await staff.post('/api/v1/auth/switch-tenant', { tenantId: owner.me.activeTenant.id });
      const res = await staff.post('/api/v1/branches', { name: 'Galle' });
      expect(res.status).toBe(403);
    });
  });

  describe('tenant isolation over HTTP (AC-02)', () => {
    it('never shows, changes or lists another company’s branch', async () => {
      const a = await registeredOwner();
      const b = await registeredOwner();
      const branchA = (await a.post('/api/v1/branches', { name: 'A only' })).body.data.id;

      expect((await b.get(`/api/v1/branches/${branchA}`)).status).toBe(404);
      expect((await b.patch(`/api/v1/branches/${branchA}`, { name: 'Hijacked' })).status).toBe(404);
      const listB = await b.get('/api/v1/branches');
      expect(listB.body.data.map((x: { id: string }) => x.id)).not.toContain(branchA);
      expect((await a.get(`/api/v1/branches/${branchA}`)).body.data.name).toBe('A only');
    });

    it('ignores a tenantId sent in the request body', async () => {
      const a = await registeredOwner();
      const b = await registeredOwner();
      const res = await b.post('/api/v1/branches', {
        name: 'Smuggled',
        tenantId: a.me.activeTenant.id,
      });
      expect(res.status).toBe(201);
      const row = await prisma.branch.findFirst({
        where: { id: res.body.data.id },
        select: { tenantId: true },
      });
      // Reading by owner account (no RLS context) may return null under RLS; check via B instead.
      expect((await b.get(`/api/v1/branches/${res.body.data.id}`)).status).toBe(200);
      expect((await a.get(`/api/v1/branches/${res.body.data.id}`)).status).toBe(404);
      if (row) expect(row.tenantId).toBe(b.me.activeTenant.id);
    });

    it('cannot switch into a company it is not a member of', async () => {
      const a = await registeredOwner();
      const b = await registeredOwner();
      const res = await b.post('/api/v1/auth/switch-tenant', {
        tenantId: a.me.activeTenant.id,
      });
      expect(res.status).toBe(404);
    });
  });

  describe('invitations', () => {
    it('lets an invited person join with the invited role', async () => {
      const owner = await registeredOwner();
      const dispatcher = await prisma.role.findFirstOrThrow({
        where: { tenantId: null, key: 'dispatcher' },
      });
      const token = newToken();
      const inviteeEmail = uniqueEmail('invitee');
      await prisma.invitation.create({
        data: {
          tenantId: owner.me.activeTenant.id,
          email: inviteeEmail,
          roleId: dispatcher.id,
          tokenHash: hashToken(token),
          invitedBy: owner.me.user.id,
          expiresAt: new Date(Date.now() + 86_400_000),
        },
      });

      const lookup = await client().post('/api/v1/invitations/lookup', { token });
      expect(lookup.body.data).toMatchObject({
        email: inviteeEmail,
        companyName: owner.input.companyName,
        existingAccount: false,
      });

      const invitee = client();
      const accepted = await invitee.post('/api/v1/invitations/accept', {
        token,
        name: 'New Dispatcher',
        password: 'kandy lake evening walk',
        acceptTerms: true,
      });
      expect(accepted.status).toBe(200);
      expect(accepted.body.data.membership.role.key).toBe('dispatcher');
      expect(accepted.body.data.activeTenant.id).toBe(owner.me.activeTenant.id);
      expect(accepted.body.data.user.emailVerified).toBe(true);

      const reuse = await client().post('/api/v1/invitations/accept', {
        token,
        name: 'Someone else',
        password: 'kandy lake evening walk',
        acceptTerms: true,
      });
      expect(reuse.status).toBe(404);
    });
  });
});
