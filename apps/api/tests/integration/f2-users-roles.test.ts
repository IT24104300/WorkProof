import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { assertKeepsAnOwner } from '../../src/modules/users/users.policy';
import { client, inviteTokenFor, registeredOwner, uniqueEmail, verifyEmailOf } from '../helpers';

/**
 * F2 users, roles and team management over HTTP against Postgres (DB_TESTS=1).
 * Each test maps to a line of the F2 spec page.
 */
describe.skipIf(process.env.DB_TESTS !== '1')('F2 users, roles and team', () => {
  afterAll(() => prisma.$disconnect());

  async function roleId(owner: Awaited<ReturnType<typeof registeredOwner>>, key: string) {
    const roles = (await owner.get('/api/v1/roles')).body.data as { id: string; key: string }[];
    const r = roles.find((x) => x.key === key);
    if (!r) throw new Error(`no role ${key}`);
    return r.id;
  }

  /** A verified owner, ready to invite people. */
  async function verifiedOwner() {
    const owner = await registeredOwner();
    await verifyEmailOf(owner.input.email);
    return owner;
  }

  /** Invites someone with a role and has them accept; returns their signed-in client. */
  async function addMember(
    owner: Awaited<ReturnType<typeof registeredOwner>>,
    roleKey: string,
    extra: Record<string, unknown> = {},
  ) {
    const email = uniqueEmail(roleKey);
    const res = await owner.post('/api/v1/users', {
      email,
      roleId: await roleId(owner, roleKey),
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

  describe('inviting by email (single-use, expiring)', () => {
    it('needs a confirmed email before inviting', async () => {
      const owner = await registeredOwner();
      const res = await owner.post('/api/v1/users', {
        email: uniqueEmail(),
        roleId: await roleId(owner, 'dispatcher'),
      });
      expect(res.status).toBe(403);
    });

    it('emails an invitation that works once and expires in 7 days', async () => {
      const owner = await verifiedOwner();
      const email = uniqueEmail('invitee');
      const res = await owner.post('/api/v1/users', {
        email,
        roleId: await roleId(owner, 'dispatcher'),
        jobTitle: 'Senior dispatcher',
        employmentType: 'EMPLOYEE',
      });
      expect(res.status).toBe(201);
      const days = (Date.parse(res.body.data.expiresAt) - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThanOrEqual(7);

      const pending = await owner.get('/api/v1/invitations');
      expect(pending.body.data.map((i: { email: string }) => i.email)).toContain(email);

      const token = inviteTokenFor(email);
      const accept = (name: string) =>
        client().post('/api/v1/invitations/accept', {
          token,
          name,
          password: 'galle fort lighthouse',
          acceptTerms: true,
        });
      const first = await accept('New Dispatcher');
      expect(first.status).toBe(200);
      expect((await accept('Again')).status).toBe(404);

      const members = await owner.get('/api/v1/users');
      const joined = members.body.data.find((m: { email: string }) => m.email === email);
      expect(joined).toMatchObject({
        status: 'ACTIVE',
        role: { key: 'dispatcher' },
        jobTitle: 'Senior dispatcher',
        employmentType: 'EMPLOYEE',
      });
    });

    it('resending replaces the link; cancelling kills it', async () => {
      const owner = await verifiedOwner();
      const email = uniqueEmail('resend');
      const inv = await owner.post('/api/v1/users', {
        email,
        roleId: await roleId(owner, 'supervisor'),
      });
      const oldToken = inviteTokenFor(email);
      expect((await owner.post(`/api/v1/invitations/${inv.body.data.id}/resend`)).status).toBe(200);
      const newToken = inviteTokenFor(email);
      expect(newToken).not.toBe(oldToken);
      expect((await client().post('/api/v1/invitations/lookup', { token: oldToken })).status).toBe(
        404,
      );
      expect((await client().post('/api/v1/invitations/lookup', { token: newToken })).status).toBe(
        200,
      );

      expect((await owner.post(`/api/v1/invitations/${inv.body.data.id}/revoke`)).status).toBe(200);
      expect((await client().post('/api/v1/invitations/lookup', { token: newToken })).status).toBe(
        404,
      );
    });

    it('refuses to invite someone who is already a member', async () => {
      const owner = await verifiedOwner();
      const res = await owner.post('/api/v1/users', {
        email: owner.input.email,
        roleId: await roleId(owner, 'dispatcher'),
      });
      expect(res.status).toBe(409);
    });

    it('expired invitations cannot be accepted', async () => {
      const owner = await verifiedOwner();
      const email = uniqueEmail('late');
      const inv = await owner.post('/api/v1/users', {
        email,
        roleId: await roleId(owner, 'dispatcher'),
      });
      await prisma.invitation.update({
        where: { id: inv.body.data.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      expect(
        (await client().post('/api/v1/invitations/lookup', { token: inviteTokenFor(email) }))
          .status,
      ).toBe(404);
    });
  });

  describe('user states: active, invited, suspended, deactivated', () => {
    it('suspending signs the person out; reactivating lets them back in', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      expect((await staff.get('/api/v1/auth/me')).status).toBe(200);

      const suspended = await owner.patch(`/api/v1/users/${staff.userId}`, {
        status: 'SUSPENDED',
        statusReason: 'Under review',
      });
      expect(suspended.body.data).toMatchObject({
        status: 'SUSPENDED',
        statusReason: 'Under review',
      });
      expect((await staff.get('/api/v1/auth/me')).status).toBe(401);

      const login = client();
      await login.post('/api/v1/auth/login', {
        email: staff.email,
        password: 'galle fort lighthouse',
      });
      expect((await login.get('/api/v1/company')).status).toBe(403);

      await owner.patch(`/api/v1/users/${staff.userId}`, { status: 'ACTIVE' });
      expect((await login.get('/api/v1/auth/me')).status).toBe(200);
    });

    it('deactivated people stay in the list with their history (never deleted)', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      await owner.patch(`/api/v1/users/${staff.userId}`, { status: 'DEACTIVATED' });
      const list = await owner.get('/api/v1/users?status=DEACTIVATED');
      expect(list.body.data.map((m: { id: string }) => m.id)).toContain(staff.userId);
      const history = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.tenant_id', ${owner.me.activeTenant.id}, true)`;
        return tx.activityEvent.findMany({
          where: { entityId: staff.userId },
          select: { action: true },
        });
      });
      expect(history.map((h) => h.action)).toContain('user.deactivated');
    });
  });

  describe('role assignment and branch scope', () => {
    it('changes a member’s role and branch', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      const branch = (await owner.post('/api/v1/branches', { name: 'Jaffna' })).body.data.id;
      const res = await owner.patch(`/api/v1/users/${staff.userId}`, {
        roleId: await roleId(owner, 'supervisor'),
        branchId: branch,
      });
      expect(res.body.data).toMatchObject({
        role: { key: 'supervisor' },
        branch: { id: branch, name: 'Jaffna' },
      });
    });

    it('a member limited to a branch only sees that branch’s people', async () => {
      const owner = await verifiedOwner();
      const kandy = (await owner.post('/api/v1/branches', { name: 'Kandy' })).body.data.id;
      const lead = await addMember(owner, 'operations_manager', { branchId: kandy });
      const other = await addMember(owner, 'field_staff');
      const seen = (await lead.get('/api/v1/users')).body.data.map((m: { id: string }) => m.id);
      expect(seen).toContain(lead.userId);
      expect(seen).not.toContain(other.userId);
    });
  });

  describe('custom roles within safe limits', () => {
    it('lists built-in roles and the permission catalogue', async () => {
      const owner = await verifiedOwner();
      const roles = (await owner.get('/api/v1/roles')).body.data;
      expect(roles.filter((r: { isSystemRole: boolean }) => r.isSystemRole)).toHaveLength(8);
      const catalogue = (await owner.get('/api/v1/permissions')).body.data;
      const keys = catalogue.map((p: { key: string }) => p.key);
      expect(keys).toContain('user.invite');
      expect(keys).not.toContain('tenant.suspend');
    });

    it('creates a custom role and replaces its permissions', async () => {
      const owner = await verifiedOwner();
      const created = await owner.post('/api/v1/roles', {
        name: 'Team lead',
        description: 'Leads a small crew',
        permissions: ['job.read', 'user.read'],
      });
      expect(created.status).toBe(201);
      expect(created.body.data).toMatchObject({
        key: 'custom_team_lead',
        editable: true,
        permissions: ['job.read', 'user.read'],
      });

      const replaced = await owner.agent
        .put(`/api/v1/roles/${created.body.data.id}/permissions`)
        .set('Origin', 'http://localhost:3000')
        .send({ permissions: ['job.read', 'job.assign'] });
      expect(replaced.body.data.permissions).toEqual(['job.assign', 'job.read']);
    });

    it('built-in roles cannot be changed', async () => {
      const owner = await verifiedOwner();
      const res = await owner.agent
        .put(`/api/v1/roles/${await roleId(owner, 'field_staff')}/permissions`)
        .set('Origin', 'http://localhost:3000')
        .send({ permissions: ['job.read'] });
      expect(res.status).toBe(409);
    });

    it('platform permissions can never go into a company role', async () => {
      const owner = await verifiedOwner();
      const res = await owner.post('/api/v1/roles', {
        name: 'Sneaky',
        permissions: ['tenant.suspend'],
      });
      expect(res.status).toBe(400);
    });

    it('nobody can hand out permissions they do not hold', async () => {
      const owner = await verifiedOwner();
      const hr = await owner.post('/api/v1/roles', {
        name: 'People admin',
        permissions: [
          'user.read',
          'user.invite',
          'user.update',
          'role.assign',
          'role.read',
          'role.manage',
        ],
      });
      const peopleAdmin = await addMember(owner, hr.body.data.key);
      await verifyEmailOf(peopleAdmin.email).catch(() => undefined); // invitees are already verified

      // Cannot invite someone as admin (admin has far more permissions).
      const asAdmin = await peopleAdmin.post('/api/v1/users', {
        email: uniqueEmail(),
        roleId: await roleId(owner, 'admin'),
      });
      expect(asAdmin.status).toBe(403);

      // Cannot create a role with permissions they lack.
      const bigger = await peopleAdmin.post('/api/v1/roles', {
        name: 'Finance plus',
        permissions: ['invoice.issue'],
      });
      expect(bigger.status).toBe(403);
    });

    it('only an owner can make someone an owner, and nobody changes their own role', async () => {
      const owner = await verifiedOwner();
      const admin = await addMember(owner, 'admin');
      const staff = await addMember(owner, 'field_staff');
      const promote = await admin.patch(`/api/v1/users/${staff.userId}`, {
        roleId: await roleId(owner, 'owner'),
      });
      expect(promote.status).toBe(403);

      const self = await admin.patch(`/api/v1/users/${admin.userId}`, {
        roleId: await roleId(owner, 'field_staff'),
      });
      expect(self.status).toBe(403);

      const ownerChange = await admin.patch(`/api/v1/users/${owner.me.user.id}`, {
        status: 'SUSPENDED',
      });
      expect(ownerChange.status).toBe(403);
    });

    it('the company always keeps an active owner', () => {
      expect(() => assertKeepsAnOwner(1, true)).toThrow(/at least one active owner/);
      expect(() => assertKeepsAnOwner(2, true)).not.toThrow();
    });
  });

  describe('sensitive fields', () => {
    it('phone and employee number are only shown to people who can edit users', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      await owner.patch(`/api/v1/users/${staff.userId}`, {
        phone: '+94 77 123 4567',
        employeeNumber: 'EMP-0042',
      });
      const asOwner = await owner.get(`/api/v1/users/${staff.userId}`);
      expect(asOwner.body.data).toMatchObject({
        phone: '+94 77 123 4567',
        employeeNumber: 'EMP-0042',
      });

      const dispatcher = await addMember(owner, 'dispatcher'); // has user.read only
      const asDispatcher = await dispatcher.get(`/api/v1/users/${staff.userId}`);
      expect(asDispatcher.status).toBe(200);
      expect(asDispatcher.body.data).not.toHaveProperty('phone');
      expect(asDispatcher.body.data).not.toHaveProperty('employeeNumber');
    });

    it('people without user.update cannot change anyone', async () => {
      const owner = await verifiedOwner();
      const dispatcher = await addMember(owner, 'dispatcher');
      const staff = await addMember(owner, 'field_staff');
      const res = await dispatcher.patch(`/api/v1/users/${staff.userId}`, { jobTitle: 'Boss' });
      expect(res.status).toBe(403);
    });
  });

  describe('tenant isolation (AC-02)', () => {
    it('cannot see, change or use another company’s people and roles', async () => {
      const a = await verifiedOwner();
      const b = await verifiedOwner();
      const staffA = await addMember(a, 'field_staff');
      const customA = (await a.post('/api/v1/roles', { name: 'A only', permissions: ['job.read'] }))
        .body.data.id;

      expect((await b.get(`/api/v1/users/${staffA.userId}`)).status).toBe(404);
      expect((await b.patch(`/api/v1/users/${staffA.userId}`, { jobTitle: 'x' })).status).toBe(404);
      const listB = (await b.get('/api/v1/users')).body.data.map((m: { id: string }) => m.id);
      expect(listB).not.toContain(staffA.userId);

      const rolesB = (await b.get('/api/v1/roles')).body.data.map((r: { id: string }) => r.id);
      expect(rolesB).not.toContain(customA);
      const useA = await b.post('/api/v1/users', { email: uniqueEmail(), roleId: customA });
      expect(useA.status).toBe(400);
      const editA = await b.agent
        .put(`/api/v1/roles/${customA}/permissions`)
        .set('Origin', 'http://localhost:3000')
        .send({ permissions: [] });
      expect(editA.status).toBe(404);
    });
  });
});
