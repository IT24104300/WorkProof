import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember } from '../helpers';
import { MON_0900, MON_1000, MON_1100, MON_1200, jobSetup, move, newJob } from '../jobs-fixture';

/** F5 job management over HTTP against Postgres (DB_TESTS=1), line by line from the spec page. */
describe.skipIf(process.env.DB_TESTS !== '1')('F5 job management', () => {
  afterAll(() => prisma.$disconnect());

  describe('AC-03: a manager creates a job, assigns a valid staff member and schedules it', () => {
    it('creates the job from the spec example with every field', async () => {
      const s = await jobSetup();
      const res = await s.owner.post('/api/v1/jobs', {
        customerId: s.customerId,
        siteId: s.siteId,
        title: 'Office cleaning - Level 2',
        description: 'Clean work areas and meeting rooms.',
        instructions: 'Ask for Mr Perera at reception.',
        materials: '2 bin bags, glass cleaner',
        priority: 'normal',
        scheduledStart: MON_0900,
        scheduledEnd: MON_1100,
        estimatedMinutes: 120,
        billable: true,
        assigneeIds: [s.staff.userId],
        approvalRequired: true,
        requiredEvidence: [{ type: 'photo', minimumCount: 2, visibility: 'customer' }],
        tasks: ['Vacuum floors', 'Empty bins'],
      });
      expect(res.status).toBe(201);
      const job = res.body.data;
      expect(job).toMatchObject({
        number: expect.stringMatching(/^J-\d+$/),
        status: 'ASSIGNED',
        priority: 'NORMAL',
        approvalPolicy: 'SUPERVISOR',
        billable: true,
        estimatedMinutes: 120,
        customer: { id: s.customerId, name: 'Lakeside Hotel' },
        site: { id: s.siteId, accessNotes: 'Gate code 4521' },
        assignees: [{ userId: s.staff.userId, status: 'ASSIGNED' }],
      });
      expect(job.tasks.map((t: { title: string }) => t.title)).toEqual([
        'Vacuum floors',
        'Empty bins',
      ]);
      expect(job.requiredEvidence).toEqual([
        { type: 'photo', minimumCount: 2, visibility: 'customer' },
      ]);
    });

    it('numbers jobs per company: J-1001, J-1002, ...', async () => {
      const s = await jobSetup();
      const a = await newJob(s);
      const b = await newJob(s);
      expect(a.number).toBe('J-1001');
      expect(b.number).toBe('J-1002');
      const found = await s.owner.get('/api/v1/jobs?q=J-1002');
      expect(found.body.data.map((j: { id: string }) => j.id)).toEqual([b.id]);
    });

    it('goes draft -> scheduled -> assigned as details are added', async () => {
      const s = await jobSetup();
      const draft = await newJob(s, { scheduledStart: null, scheduledEnd: null });
      expect(draft.status).toBe('DRAFT');
      expect((await move(s.owner, draft.id, 'SCHEDULED')).status).toBe(400);

      await s.owner.patch(`/api/v1/jobs/${draft.id}`, {
        scheduledStart: MON_0900,
        scheduledEnd: MON_1100,
      });
      expect((await move(s.owner, draft.id, 'SCHEDULED')).body.data.status).toBe('SCHEDULED');
      const assigned = await s.owner.post(`/api/v1/jobs/${draft.id}/assignments`, {
        userIds: [s.staff.userId],
      });
      expect(assigned.body.data.status).toBe('ASSIGNED');
    });

    it('only assigns active people who can do field work', async () => {
      const s = await jobSetup();
      const finance = await addMember(s.owner, 'finance');
      const job = await newJob(s);
      const res = await s.owner.post(`/api/v1/jobs/${job.id}/assignments`, {
        userIds: [finance.userId],
      });
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].issue).toBe('assignee_not_eligible');

      await s.owner.patch(`/api/v1/users/${s.staff.userId}`, {
        status: 'SUSPENDED',
        statusReason: 'Leave',
      });
      const suspended = await s.owner.post(`/api/v1/jobs/${job.id}/assignments`, {
        userIds: [s.staff.userId],
      });
      expect(suspended.status).toBe(400);
    });

    it('validates the customer, site and schedule', async () => {
      const s = await jobSetup();
      const other = await jobSetup();
      const bad = (extra: object) =>
        s.owner.post('/api/v1/jobs', {
          customerId: s.customerId,
          title: 'x',
          ...extra,
        });
      expect((await bad({ siteId: other.siteId })).status).toBe(400);
      expect((await bad({ customerId: other.customerId })).status).toBe(404);
      expect((await bad({ scheduledStart: MON_1100, scheduledEnd: MON_0900 })).status).toBe(400);
      expect((await bad({ scheduledStart: MON_0900 })).status).toBe(400);
      expect((await bad({ status: 'COMPLETED' })).status).toBe(201); // unknown fields are ignored...
      const job = (await bad({})).body.data;
      expect(job.status).toBe('DRAFT'); // ...and never set the status.
    });
  });

  describe('state machine (spec §7)', () => {
    it('runs the whole lifecycle with the right person at each step', async () => {
      const s = await jobSetup();
      const supervisor = await addMember(s.owner, 'supervisor');
      const job = await newJob(s, { assigneeIds: [s.staff.userId], approvalPolicy: 'SUPERVISOR' });

      // The owner cannot accept work for the assignee.
      expect((await move(s.owner, job.id, 'ACCEPTED')).status).toBe(403);
      expect((await move(s.staff, job.id, 'ACCEPTED')).body.data.status).toBe('ACCEPTED');
      const started = await move(s.staff, job.id, 'IN_PROGRESS');
      expect(started.body.data.status).toBe('IN_PROGRESS');
      expect(started.body.data.startedAt).not.toBeNull();

      expect(
        (await move(s.staff, job.id, 'ON_HOLD', { reason: 'Waiting for the key' })).body.data,
      ).toMatchObject({ status: 'ON_HOLD', statusReason: 'Waiting for the key' });
      expect((await move(s.staff, job.id, 'IN_PROGRESS')).body.data.status).toBe('IN_PROGRESS');

      // Needs approval: submitting moves it straight on to awaiting approval.
      const submitted = await move(s.staff, job.id, 'SUBMITTED');
      expect(submitted.body.data.status).toBe('AWAITING_APPROVAL');

      // Staff cannot approve their own work; a rework needs a reason.
      expect((await move(s.staff, job.id, 'COMPLETED')).status).toBe(403);
      expect((await move(supervisor, job.id, 'REWORK_REQUIRED')).status).toBe(400);
      const rework = await move(supervisor, job.id, 'REWORK_REQUIRED', {
        reason: 'Windows missed',
      });
      expect(rework.body.data.status).toBe('REWORK_REQUIRED');
      expect((await move(s.staff, job.id, 'IN_PROGRESS')).body.data.status).toBe('IN_PROGRESS');
      await move(s.staff, job.id, 'SUBMITTED');
      expect((await move(supervisor, job.id, 'COMPLETED')).body.data.status).toBe('COMPLETED');
      expect((await move(s.owner, job.id, 'ARCHIVED')).body.data.status).toBe('ARCHIVED');

      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity?limit=50`)).body.data;
      const actions = log.map((e: { action: string }) => e.action).reverse();
      expect(actions).toEqual(
        expect.arrayContaining([
          'job.created',
          'job.accepted',
          'job.started',
          'job.paused',
          'job.resumed',
          'job.submitted',
          'job.sent_for_approval',
          'job.rework_required',
          'job.rework_started',
          'job.completed',
          'job.archived',
        ]),
      );
      const submittedEvent = log.find((e: { action: string }) => e.action === 'job.submitted');
      expect(submittedEvent.metadata).toMatchObject({ evidenceCount: 0, checklistCompleted: true });
    });

    it('never accepts a status that skips the rules', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      const skip = await move(s.staff, job.id, 'COMPLETED');
      expect(skip.status).toBe(409);
      expect(skip.body.error.code).toBe('INVALID_TRANSITION');
      expect((await move(s.owner, job.id, 'NOT_A_STATUS')).status).toBe(400);
    });

    it('cancels with a reason only, by someone allowed to', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      expect((await move(s.staff, job.id, 'CANCELLED', { reason: 'Changed my mind' })).status).toBe(
        403,
      );
      expect((await move(s.owner, job.id, 'CANCELLED')).status).toBe(400);
      const res = await move(s.owner, job.id, 'CANCELLED', { reason: 'Customer called it off' });
      expect(res.body.data).toMatchObject({
        status: 'CANCELLED',
        statusReason: 'Customer called it off',
      });
      expect((await move(s.owner, job.id, 'IN_PROGRESS')).status).toBe(409);
    });

    it('shows each person only the moves they may make', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      expect((await s.staff.get(`/api/v1/jobs/${job.id}`)).body.data.allowedTransitions).toEqual([
        'ACCEPTED',
      ]);
      expect((await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data.allowedTransitions).toEqual([
        'CANCELLED',
      ]);
    });
  });

  describe('AC-04: staff only reach jobs assigned to them', () => {
    it('hides other jobs from the list and by id', async () => {
      const s = await jobSetup();
      const other = await addMember(s.owner, 'field_staff');
      const mine = await newJob(s, { assigneeIds: [s.staff.userId] });
      const theirs = await newJob(s, {
        assigneeIds: [other.userId],
        scheduledStart: MON_1200,
        scheduledEnd: '2030-01-07T08:30:00.000Z',
      });
      const unassigned = await newJob(s, { scheduledStart: null, scheduledEnd: null });

      const list = (await s.staff.get('/api/v1/jobs')).body.data.map((j: { id: string }) => j.id);
      expect(list).toEqual([mine.id]);
      for (const id of [theirs.id, unassigned.id]) {
        expect((await s.staff.get(`/api/v1/jobs/${id}`)).status).toBe(404);
        expect((await move(s.staff, id, 'ACCEPTED')).status).toBe(404);
        expect((await s.staff.get(`/api/v1/jobs/${id}/activity`)).status).toBe(404);
      }

      // Taken off the job: access ends with it.
      await s.owner.post(`/api/v1/jobs/${mine.id}/assignments`, {
        userIds: [other.userId],
        reason: 'Moved to the Galle site',
        overrideReason: 'Short overlap is fine',
      });
      expect((await s.staff.get(`/api/v1/jobs/${mine.id}`)).status).toBe(404);
    });

    it('limits branch managers to their branch', async () => {
      const s = await jobSetup();
      const kandy = (await s.owner.post('/api/v1/branches', { name: 'Kandy' })).body.data.id;
      const galle = (await s.owner.post('/api/v1/branches', { name: 'Galle' })).body.data.id;
      const manager = await addMember(s.owner, 'operations_manager', { branchId: kandy });
      const inKandy = await newJob(s, { branchId: kandy });
      const inGalle = await newJob(s, { branchId: galle });
      const ids = (await manager.get('/api/v1/jobs')).body.data.map((j: { id: string }) => j.id);
      expect(ids).toContain(inKandy.id);
      expect(ids).not.toContain(inGalle.id);
      expect((await manager.get(`/api/v1/jobs/${inGalle.id}`)).status).toBe(404);
    });
  });

  describe('reassignment with a reason and activity log (spec §6.4)', () => {
    it('needs a reason to take someone off, and records who changed what', async () => {
      const s = await jobSetup();
      const other = await addMember(s.owner, 'field_staff');
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      const noReason = await s.owner.post(`/api/v1/jobs/${job.id}/assignments`, {
        userIds: [other.userId],
      });
      expect(noReason.status).toBe(400);
      expect(noReason.body.error.details[0].field).toBe('reason');

      const res = await s.owner.post(`/api/v1/jobs/${job.id}/assignments`, {
        userIds: [other.userId],
        reason: 'Anoma is on leave',
      });
      expect(res.status).toBe(200);
      expect(res.body.data.assignees.map((a: { userId: string }) => a.userId)).toEqual([
        other.userId,
      ]);
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log[0]).toMatchObject({
        action: 'job.assignees_changed',
        reason: 'Anoma is on leave',
        before: { assignees: [s.staff.userId] },
        after: { assignees: [other.userId] },
      });
      // Staff cannot reassign.
      expect(
        (await s.staff.post(`/api/v1/jobs/${job.id}/assignments`, { userIds: [] })).status,
      ).toBe(403);
    });
  });

  describe('AC-07: required work blocks submission unless a manager overrides with a reason', () => {
    it('lists what is missing, then submits once done', async () => {
      const s = await jobSetup();
      const job = await newJob(s, {
        assigneeIds: [s.staff.userId],
        tasks: ['Vacuum floors'],
        requiredEvidence: [{ type: 'photo', minimumCount: 1, visibility: 'internal' }],
      });
      await move(s.staff, job.id, 'ACCEPTED');
      await move(s.staff, job.id, 'IN_PROGRESS');

      const blocked = await move(s.staff, job.id, 'SUBMITTED');
      expect(blocked.status).toBe(409);
      expect(blocked.body.error.details.map((d: { issue: string }) => d.issue).sort()).toEqual([
        'evidence_missing',
        'task_open',
      ]);
      // Staff cannot override.
      expect(
        (await move(s.staff, job.id, 'SUBMITTED', { overrideReason: 'Trust me' })).status,
      ).toBe(403);

      const task = (await s.staff.get(`/api/v1/jobs/${job.id}`)).body.data.tasks[0];
      const done = await s.staff.patch(`/api/v1/jobs/${job.id}/tasks/${task.id}`, {
        status: 'DONE',
      });
      expect(done.body.data.tasks[0]).toMatchObject({
        status: 'DONE',
        completedBy: { id: s.staff.userId },
      });
      expect(done.body.data.openRequirements.map((p: { issue: string }) => p.issue)).toEqual([
        'evidence_missing',
      ]);

      // A manager overrides, and the override is recorded with its reason.
      const forced = await move(s.owner, job.id, 'SUBMITTED', {
        overrideReason: 'Camera broken; supervisor checked on site',
      });
      expect(forced.body.data.status).toBe('SUBMITTED');
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(
        log.find((e: { action: string }) => e.action === 'job.requirements_overridden'),
      ).toMatchObject({
        reason: 'Camera broken; supervisor checked on site',
        metadata: { problems: ['evidence_missing'] },
      });
    });
  });

  describe('tasks and comments', () => {
    it('managers add tasks; assigned staff tick them off only while working', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      const added = await s.owner.post(`/api/v1/jobs/${job.id}/tasks`, { title: 'Clean windows' });
      expect(added.status).toBe(201);
      const task = added.body.data.tasks[0];
      expect((await s.staff.post(`/api/v1/jobs/${job.id}/tasks`, { title: 'x' })).status).toBe(403);
      // Not started yet.
      expect(
        (await s.staff.patch(`/api/v1/jobs/${job.id}/tasks/${task.id}`, { status: 'DONE' })).status,
      ).toBe(409);
      await move(s.staff, job.id, 'ACCEPTED');
      expect(
        (await s.staff.patch(`/api/v1/jobs/${job.id}/tasks/${task.id}`, { status: 'DONE' })).status,
      ).toBe(200);
      expect(
        (await s.staff.patch(`/api/v1/jobs/${job.id}/tasks/${task.id}`, { title: 'Renamed' }))
          .status,
      ).toBe(403);
    });

    it('keeps comments and reported problems, newest first', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      await s.owner.post(`/api/v1/jobs/${job.id}/comments`, { body: 'Bring the long ladder' });
      const issue = await s.staff.post(`/api/v1/jobs/${job.id}/comments`, {
        body: 'Lift is out of order',
        kind: 'ISSUE',
      });
      expect(issue.status).toBe(201);
      expect(issue.body.data[0]).toMatchObject({ kind: 'ISSUE', body: 'Lift is out of order' });
      expect(issue.body.data).toHaveLength(2);
    });
  });

  describe('editing and rescheduling', () => {
    it('records changes and refuses edits once the job is finished', async () => {
      const s = await jobSetup();
      const job = await newJob(s);
      const res = await s.owner.patch(`/api/v1/jobs/${job.id}`, {
        title: 'Deep clean - Level 2',
        scheduledStart: MON_1000,
        scheduledEnd: MON_1200,
      });
      expect(res.body.data).toMatchObject({
        title: 'Deep clean - Level 2',
        scheduledStart: MON_1000,
      });
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log[0]).toMatchObject({
        action: 'job.rescheduled',
        before: { scheduledStart: MON_0900 },
        after: { scheduledStart: MON_1000 },
      });
      await move(s.owner, job.id, 'CANCELLED', { reason: 'Duplicate' });
      expect((await s.owner.patch(`/api/v1/jobs/${job.id}`, { title: 'x' })).status).toBe(409);
    });
  });

  describe('offline replays (F8)', () => {
    it('a repeated transition with the same Idempotency-Key acts once', async () => {
      const s = await jobSetup();
      const job = await newJob(s, { assigneeIds: [s.staff.userId] });
      const send = () =>
        s.staff.agent
          .post(`/api/v1/jobs/${job.id}/transitions`)
          .set('Origin', 'http://localhost:3000')
          .set('Idempotency-Key', `accept-${job.id}`)
          .send({ to: 'ACCEPTED' });
      const first = await send();
      const again = await send();
      expect(first.status).toBe(200);
      expect(again.status).toBe(200);
      expect(again.headers['idempotent-replayed']).toBe('true');
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log.filter((e: { action: string }) => e.action === 'job.accepted')).toHaveLength(1);
    });
  });
});
