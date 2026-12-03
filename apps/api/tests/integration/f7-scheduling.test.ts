import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember } from '../helpers';
import {
  MON_0900,
  MON_1000,
  MON_1100,
  MON_1200,
  MON_1400,
  MON_1600,
  MON_2100,
  MON_2200,
  jobSetup,
  newJob,
} from '../jobs-fixture';

/** F7 scheduling and dispatch over HTTP against Postgres (DB_TESTS=1). */
describe.skipIf(process.env.DB_TESTS !== '1')('F7 scheduling and dispatch', () => {
  afterAll(() => prisma.$disconnect());

  it('warns about overlapping work and lets a manager go ahead with a reason', async () => {
    const s = await jobSetup();
    await newJob(s, { assigneeIds: [s.staff.userId] }); // 09:00-11:00
    const clash = await s.owner.post('/api/v1/jobs', {
      customerId: s.customerId,
      title: 'Second visit',
      scheduledStart: MON_1000,
      scheduledEnd: MON_1200,
      assigneeIds: [s.staff.userId],
    });
    expect(clash.status).toBe(409);
    expect(clash.body.error.details[0]).toMatchObject({
      issue: 'schedule_overlap',
      meta: { userId: s.staff.userId, jobNumber: 'J-1001' },
    });

    const forced = await s.owner.post('/api/v1/jobs', {
      customerId: s.customerId,
      title: 'Second visit',
      scheduledStart: MON_1000,
      scheduledEnd: MON_1200,
      assigneeIds: [s.staff.userId],
      overrideReason: 'Short job; she can do both',
    });
    expect(forced.status).toBe(201);
    const log = (await s.owner.get(`/api/v1/jobs/${forced.body.data.id}/activity`)).body.data;
    expect(log.find((e: { action: string }) => e.action === 'job.schedule_override')).toMatchObject(
      {
        reason: 'Short job; she can do both',
        metadata: { overlaps: 1, outsideHours: false },
      },
    );
  });

  it('warns about out-of-hours work, and checks reschedules too', async () => {
    const s = await jobSetup();
    const late = await s.owner.post('/api/v1/jobs', {
      customerId: s.customerId,
      title: 'Night clean',
      scheduledStart: MON_2100,
      scheduledEnd: MON_2200,
      assigneeIds: [s.staff.userId],
    });
    expect(late.status).toBe(409);
    expect(late.body.error.details.map((d: { issue: string }) => d.issue)).toEqual([
      'outside_hours',
    ]);

    const job = await newJob(s, { assigneeIds: [s.staff.userId] });
    const move = await s.owner.patch(`/api/v1/jobs/${job.id}`, {
      scheduledStart: MON_2100,
      scheduledEnd: MON_2200,
    });
    expect(move.status).toBe(409);
    const ok = await s.owner.patch(`/api/v1/jobs/${job.id}`, {
      scheduledStart: MON_1400,
      scheduledEnd: MON_1600,
    });
    expect(ok.status).toBe(200);
  });

  it('dry-run check for the dispatch board changes nothing', async () => {
    const s = await jobSetup();
    const job = await newJob(s, { assigneeIds: [s.staff.userId] });
    const other = await newJob(s, { scheduledStart: MON_1200, scheduledEnd: MON_1400 });
    const check = await s.owner.post('/api/v1/scheduling/check', {
      jobId: other.id,
      userIds: [s.staff.userId],
      scheduledStart: MON_1000,
      scheduledEnd: MON_1200,
    });
    expect(check.status).toBe(200);
    expect(check.body.data).toMatchObject({ outsideHours: false, overlaps: [{ jobId: job.id }] });
    // Moving a job onto itself is not a clash.
    const self = await s.owner.post('/api/v1/scheduling/check', {
      jobId: job.id,
      userIds: [s.staff.userId],
      scheduledStart: MON_0900,
      scheduledEnd: MON_1100,
    });
    expect(self.body.data.overlaps).toEqual([]);
    expect(
      (
        await s.staff.post('/api/v1/scheduling/check', {
          userIds: [s.staff.userId],
          scheduledStart: MON_0900,
          scheduledEnd: MON_1100,
        })
      ).status,
    ).toBe(403);
  });

  it('calendar lists the window and unscheduled work; staff lanes show workload and branch', async () => {
    const s = await jobSetup();
    const branch = (await s.owner.post('/api/v1/branches', { name: 'Kandy' })).body.data;
    const second = await addMember(s.owner, 'field_staff', { branchId: branch.id });
    const monday = await newJob(s, { assigneeIds: [s.staff.userId] });
    const draft = await newJob(s, { scheduledStart: null, scheduledEnd: null });
    await newJob(s, {
      scheduledStart: '2030-02-04T03:30:00.000Z',
      scheduledEnd: '2030-02-04T05:30:00.000Z',
    });

    const range = 'from=2030-01-06T18:30:00.000Z&to=2030-01-13T18:30:00.000Z';
    const cal = await s.owner.get(`/api/v1/scheduling/calendar?${range}`);
    expect(cal.status).toBe(200);
    expect(cal.body.data.jobs.map((j: { id: string }) => j.id)).toEqual([monday.id]);
    expect(cal.body.data.unscheduled.map((j: { id: string }) => j.id)).toEqual([draft.id]);

    const lanes = (await s.owner.get(`/api/v1/scheduling/staff?${range}`)).body.data;
    expect(lanes.find((l: { userId: string }) => l.userId === s.staff.userId)).toMatchObject({
      jobs: 1,
      scheduledMinutes: 120,
      branch: null,
    });
    expect(lanes.find((l: { userId: string }) => l.userId === second.userId)).toMatchObject({
      jobs: 0,
      branch: { name: 'Kandy' },
    });

    expect(
      (
        await s.owner.get(
          '/api/v1/scheduling/calendar?from=2030-01-01T00:00:00Z&to=2030-06-01T00:00:00Z',
        )
      ).status,
    ).toBe(400);
    expect((await s.staff.get(`/api/v1/scheduling/calendar?${range}`)).status).toBe(403);
  });
});
