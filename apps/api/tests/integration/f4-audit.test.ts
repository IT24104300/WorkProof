import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { redact } from '../../src/common/events/activity';
import { addMember, registeredOwner, verifiedOwner } from '../helpers';

type Event = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  actor: { id: string; name: string | null } | null;
  source: string;
  reason: string | null;
  requestId: string | null;
  before: unknown;
  after: unknown;
  metadata: unknown;
  correctsEventId: string | null;
  corrections: { id: string; reason: string | null }[];
};

/** F4 audit and activity timeline over HTTP against Postgres (DB_TESTS=1). */
describe.skipIf(process.env.DB_TESTS !== '1')('F4 audit and activity timeline', () => {
  afterAll(() => prisma.$disconnect());

  type Owner = Awaited<ReturnType<typeof registeredOwner>>;
  const events = async (c: Owner, url: string) => {
    const res = await c.get(url);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as Event[];
  };

  describe('AC-11: critical changes appear in an audit timeline', () => {
    it('role changes, suspensions and exports are recorded with actor, time, request id and reason', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      const adminRole = (await owner.get('/api/v1/roles')).body.data.find(
        (r: { key: string }) => r.key === 'dispatcher',
      ).id;

      const change = await owner.patch(`/api/v1/users/${staff.userId}`, { roleId: adminRole });
      expect(change.status).toBe(200);
      await owner.patch(`/api/v1/users/${staff.userId}`, {
        status: 'SUSPENDED',
        statusReason: 'Missed three shifts',
      });
      await owner.agent.get('/api/v1/customers/export');

      const timeline = await events(owner, `/api/v1/users/${staff.userId}/activity`);
      const roleChanged = timeline.find((e) => e.action === 'user.role_changed')!;
      expect(roleChanged).toMatchObject({
        entityType: 'user',
        entityId: staff.userId,
        source: 'user',
        before: { role: 'field_staff' },
        after: { role: 'dispatcher' },
      });
      expect(roleChanged.actor?.name).toBe('Test Owner');
      expect(roleChanged.requestId).toBe(change.headers['x-request-id']);
      expect(Date.parse(roleChanged.occurredAt)).not.toBeNaN();

      const suspended = timeline.find((e) => e.action === 'user.suspended')!;
      expect(suspended.reason).toBe('Missed three shifts');
      // Newest first.
      expect(timeline[0]!.action).toBe('user.suspended');

      const log = await events(owner, '/api/v1/activity?action=customer.exported');
      expect(log).toHaveLength(1);
      expect(log[0]).toMatchObject({ entityType: 'tenant', metadata: { rows: 0, format: 'csv' } });
    });

    it("a customer's timeline lists its changes, without personal values", async () => {
      const owner = await registeredOwner();
      const id = (
        await owner.post('/api/v1/customers', {
          customerType: 'INDIVIDUAL',
          name: 'Nimal Perera',
          email: 'nimal@example.com',
        })
      ).body.data.id;
      await owner.patch(`/api/v1/customers/${id}`, { email: 'nimal.p@example.com' });
      await owner.post(`/api/v1/customers/${id}/notes`, { body: 'Prefers mornings' });

      const timeline = await events(owner, `/api/v1/customers/${id}/activity`);
      expect(timeline.map((e) => e.action)).toEqual([
        'customer.note_added',
        'customer.updated',
        'customer.created',
      ]);
      expect(JSON.stringify(timeline)).not.toContain('nimal.p@example.com');
    });

    it('the company log filters by record, person, action group and date, and pages with a cursor', async () => {
      const owner = await registeredOwner();
      for (const name of ['North', 'South', 'East']) {
        await owner.post('/api/v1/branches', { name });
      }
      const branches = await events(owner, '/api/v1/activity?action=branch');
      expect(branches.map((e) => e.action)).toEqual([
        'branch.created',
        'branch.created',
        'branch.created',
      ]);

      const first = await owner.get('/api/v1/activity?action=branch&limit=2');
      expect(first.body.data).toHaveLength(2);
      const next = await owner.get(
        `/api/v1/activity?action=branch&limit=2&cursor=${first.body.meta.nextCursor}`,
      );
      expect(next.body.data).toHaveLength(1);
      expect(next.body.meta.nextCursor).toBeNull();
      const ids = [...first.body.data, ...next.body.data].map((e: Event) => e.id);
      expect(new Set(ids).size).toBe(3);

      const ownerId = branches[0]!.actor!.id;
      expect((await events(owner, `/api/v1/activity?actorId=${ownerId}`)).length).toBeGreaterThan(
        3,
      );
      const one = branches[0]!;
      expect(
        await events(owner, `/api/v1/activity?entityType=branch&entityId=${one.entityId}`),
      ).toHaveLength(1);
      const future = new Date(Date.now() + 86_400_000).toISOString();
      expect(await events(owner, `/api/v1/activity?from=${future}`)).toHaveLength(0);

      // Several areas at once.
      const mixed = await events(owner, '/api/v1/activity?action=tenant,branch.created');
      expect(mixed.map((e) => e.action).sort()).toEqual([
        'branch.created',
        'branch.created',
        'branch.created',
        'tenant.created',
      ]);

      // Bad filters are refused, not ignored.
      expect((await owner.get('/api/v1/activity?entityId=' + one.entityId)).status).toBe(400);
      expect((await owner.get('/api/v1/activity?from=yesterday')).status).toBe(400);
      expect((await owner.get('/api/v1/activity?limit=500')).status).toBe(400);
    });
  });

  describe('who may read the log', () => {
    it('needs audit.read for the company log; branch-limited members only see record timelines', async () => {
      const owner = await verifiedOwner();
      const staff = await addMember(owner, 'field_staff');
      expect((await staff.get('/api/v1/activity')).status).toBe(403);

      const branch = (await owner.post('/api/v1/branches', { name: 'Kandy' })).body.data.id;
      const supervisor = await addMember(owner, 'supervisor', { branchId: branch });
      expect((await supervisor.get('/api/v1/activity')).status).toBe(403);

      const manager = await addMember(owner, 'operations_manager');
      expect((await manager.get('/api/v1/activity')).status).toBe(200);

      // A record timeline follows the record's own rules: customer.read for customers.
      const customer = (
        await owner.post('/api/v1/customers', { customerType: 'BUSINESS', name: 'Hill Hotel' })
      ).body.data.id;
      expect((await supervisor.get(`/api/v1/customers/${customer}/activity`)).status).toBe(200);
      expect((await staff.get(`/api/v1/customers/${customer}/activity`)).status).toBe(403);
    });
  });

  describe('append-only history with correction records (spec §8)', () => {
    it('a correction is a new record pointing at the old one; both stay visible', async () => {
      const owner = await verifiedOwner();
      const branch = (await owner.post('/api/v1/branches', { name: 'Galle' })).body.data.id;
      const [created] = await events(
        owner,
        `/api/v1/activity?entityType=branch&entityId=${branch}`,
      );

      const res = await owner.post(`/api/v1/activity/${created!.id}/corrections`, {
        reason: 'Branch was opened for the Matara team, not Galle',
      });
      expect(res.status).toBe(201);
      expect(res.body.data.corrections).toHaveLength(1);
      expect(res.body.data.corrections[0].reason).toContain('Matara');

      const log = await events(owner, `/api/v1/activity?entityType=branch&entityId=${branch}`);
      expect(log.map((e) => e.action)).toEqual(['activity.corrected', 'branch.created']);
      expect(log[0]).toMatchObject({
        correctsEventId: created!.id,
        metadata: { correctedAction: 'branch.created' },
      });
      // The original is unchanged.
      expect(log[1]!.after).toEqual(created!.after);

      // A correction is not corrected; the original gets another one.
      const again = await owner.post(`/api/v1/activity/${log[0]!.id}/corrections`, {
        reason: 'Another note here',
      });
      expect(again.status).toBe(409);
      expect(
        (await owner.post(`/api/v1/activity/${created!.id}/corrections`, { reason: 'x' })).status,
      ).toBe(400);
    });

    it('corrections need audit.correct and a confirmed email', async () => {
      const unverified = await registeredOwner();
      await unverified.post('/api/v1/branches', { name: 'Jaffna' });
      const [e] = await events(unverified, '/api/v1/activity?action=branch.created');
      expect(
        (await unverified.post(`/api/v1/activity/${e!.id}/corrections`, { reason: 'Wrong town' }))
          .status,
      ).toBe(403);

      const owner = await verifiedOwner();
      const manager = await addMember(owner, 'operations_manager');
      const [own] = await events(owner, '/api/v1/activity');
      expect(
        (await manager.post(`/api/v1/activity/${own!.id}/corrections`, { reason: 'Not mine' }))
          .status,
      ).toBe(403);
    });

    it('the database refuses to edit or delete a record, even for the app role', async () => {
      const owner = await registeredOwner();
      const [e] = await events(owner, '/api/v1/activity');
      await expect(
        prisma.$executeRaw`UPDATE activity_events SET action = 'x' WHERE id = ${e!.id}::uuid`,
      ).rejects.toThrow();
      await expect(
        prisma.$executeRaw`DELETE FROM activity_events WHERE id = ${e!.id}::uuid`,
      ).rejects.toThrow();
    });
  });

  describe('redaction (spec §20)', () => {
    it('removes secrets anywhere in before/after values', () => {
      expect(
        redact({
          password: 'x',
          nested: { mfaSecret: 'y', name: 'ok', list: [{ resetToken: 'z' }] },
          passwordHash: 'h',
          sha256Hash: 'abc',
          count: 3,
        }),
      ).toEqual({
        password: '[redacted]',
        nested: { mfaSecret: '[redacted]', name: 'ok', list: [{ resetToken: '[redacted]' }] },
        passwordHash: '[redacted]',
        // A file fingerprint proves integrity; it is not a secret.
        sha256Hash: 'abc',
        count: 3,
      });
    });
  });
});
