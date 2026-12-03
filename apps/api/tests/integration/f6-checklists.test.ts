import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember } from '../helpers';
import { jobSetup, move, newJob } from '../jobs-fixture';

const ITEMS = [
  { section: 'Kitchen', label: 'Wipe counters', responseType: 'CHECKBOX', required: true },
  { section: 'Kitchen', label: 'Fridge temperature (°C)', responseType: 'NUMBER', required: true },
  {
    section: 'Finish',
    label: 'Condition on leaving',
    responseType: 'SELECT',
    required: true,
    options: ['Good', 'Needs attention'],
  },
  {
    section: 'Finish',
    label: 'Photo of the lobby',
    responseType: 'CHECKBOX',
    required: false,
    evidenceRequired: true,
  },
];

/** F6 checklists, templates and job types over HTTP against Postgres (DB_TESTS=1). */
describe.skipIf(process.env.DB_TESTS !== '1')('F6 checklists and job types', () => {
  afterAll(() => prisma.$disconnect());

  it('builds a job type with its checklist, approval and evidence rules, and new jobs inherit them', async () => {
    const s = await jobSetup();
    const template = await s.owner.post('/api/v1/checklists', {
      name: 'Office clean',
      items: ITEMS,
    });
    expect(template.status).toBe(201);
    expect(template.body.data).toMatchObject({ version: 1, active: true });
    expect(template.body.data.items).toHaveLength(4);

    const type = await s.owner.post('/api/v1/job-types', {
      name: 'Office clean',
      description: 'Standard office cleaning',
      defaultDurationMinutes: 90,
      defaultPriority: 'HIGH',
      billableDefault: false,
      approvalPolicy: 'BOTH',
      checklistTemplateId: template.body.data.id,
      requiredEvidence: [{ type: 'photo', minimumCount: 2, visibility: 'customer' }],
    });
    expect(type.status).toBe(201);
    expect(type.body.data.checklist).toMatchObject({ name: 'Office clean' });
    expect((await s.owner.post('/api/v1/job-types', { name: 'Office clean' })).status).toBe(409);

    const job = await newJob(s, { jobTypeId: type.body.data.id });
    expect(job).toMatchObject({
      jobType: { name: 'Office clean' },
      priority: 'HIGH',
      estimatedMinutes: 90,
      billable: false,
      approvalPolicy: 'BOTH',
      checklist: { name: 'Office clean', version: 1, total: 4, answered: 0, requiredOpen: 3 },
      requiredEvidence: [{ type: 'photo', minimumCount: 2, visibility: 'customer' }],
    });
  });

  it('checks answers against each item type, and required items block submission (AC-07)', async () => {
    const s = await jobSetup();
    const template = (
      await s.owner.post('/api/v1/checklists', { name: 'Office clean', items: ITEMS })
    ).body.data;
    const job = await newJob(s, {
      checklistTemplateId: template.id,
      assigneeIds: [s.staff.userId],
    });
    await move(s.staff, job.id, 'ACCEPTED');
    await move(s.staff, job.id, 'IN_PROGRESS');
    const [counters, fridge, condition, photo] = template.items;
    const answer = (itemId: string, response: unknown) =>
      s.staff.put(`/api/v1/jobs/${job.id}/checklist/${itemId}`, { response });

    expect((await answer(fridge.id, 'cold')).status).toBe(400);
    expect((await answer(condition.id, 'Spotless')).status).toBe(400);
    expect((await answer(counters.id, true)).status).toBe(200);
    expect((await answer(fridge.id, 4)).status).toBe(200);

    const blocked = await move(s.staff, job.id, 'SUBMITTED');
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          issue: 'checklist_item_open',
          meta: expect.objectContaining({ itemId: condition.id }),
        }),
        expect.objectContaining({
          issue: 'checklist_photo_missing',
          meta: expect.objectContaining({ itemId: photo.id }),
        }),
      ]),
    );

    const done = await answer(condition.id, 'Good');
    const items = done.body.data.items;
    expect(items.find((i: { id: string }) => i.id === condition.id).answer).toMatchObject({
      response: 'Good',
      completedBy: { id: s.staff.userId },
    });
  });

  it('saving a checklist makes a new version; jobs keep the version they started with', async () => {
    const s = await jobSetup();
    const v1 = (
      await s.owner.post('/api/v1/checklists', { name: 'Deep clean', items: ITEMS.slice(0, 1) })
    ).body.data;
    const type = (
      await s.owner.post('/api/v1/job-types', { name: 'Deep clean', checklistTemplateId: v1.id })
    ).body.data;
    const before = await newJob(s, { jobTypeId: type.id });

    const v2 = await s.owner.put(`/api/v1/checklists/${v1.id}`, {
      name: 'Deep clean',
      items: [...ITEMS.slice(0, 1), { label: 'Mop the stairs', responseType: 'CHECKBOX' }],
    });
    expect(v2.status).toBe(201);
    expect(v2.body.data).toMatchObject({ version: 2, familyId: v1.familyId });
    // The old version cannot be edited again: only the newest.
    expect(
      (await s.owner.put(`/api/v1/checklists/${v1.id}`, { name: 'x', items: ITEMS })).status,
    ).toBe(409);

    const after = await newJob(s, { jobTypeId: type.id });
    expect(before.checklist).toMatchObject({ version: 1, total: 1 });
    expect(after.checklist).toMatchObject({ version: 2, total: 2 });
    expect((await s.owner.get(`/api/v1/jobs/${before.id}/checklist`)).body.data.items).toHaveLength(
      1,
    );

    const list = (await s.owner.get('/api/v1/checklists')).body.data;
    expect(list.filter((t: { familyId: string }) => t.familyId === v1.familyId)).toHaveLength(1);

    await s.owner.post(`/api/v1/checklists/${v2.body.data.id}/archive`);
    expect((await s.owner.get('/api/v1/checklists')).body.data).toHaveLength(0);
    expect((await s.owner.get(`/api/v1/jobs/${after.id}/checklist`)).body.data.items).toHaveLength(
      2,
    );
  });

  it('only people with checklist.manage configure templates; select items need options', async () => {
    const s = await jobSetup();
    const dispatcher = await addMember(s.owner, 'dispatcher');
    expect((await dispatcher.post('/api/v1/checklists', { name: 'x', items: ITEMS })).status).toBe(
      403,
    );
    expect((await dispatcher.get('/api/v1/job-types')).status).toBe(200);
    const noOptions = await s.owner.post('/api/v1/checklists', {
      name: 'x',
      items: [{ label: 'Pick one', responseType: 'SELECT' }],
    });
    expect(noOptions.status).toBe(400);
  });
});
