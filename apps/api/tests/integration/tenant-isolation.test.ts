import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember, verifiedOwner } from '../helpers';

/**
 * AC-02: a user from Tenant A cannot read, update, export or infer Tenant B
 * records by changing IDs. One sweep across every kind of record built so far;
 * each feature's own test file goes deeper. Extend this list with every new
 * feature (jobs, evidence, invoices, ...). Audit records are covered too (F4).
 */
describe.skipIf(process.env.DB_TESTS !== '1')('tenant isolation over HTTP (AC-02)', () => {
  afterAll(() => prisma.$disconnect());

  it('company B gets "not found" for every company A id, and A’s data never appears in B’s lists or exports', async () => {
    const a = await verifiedOwner();
    const b = await verifiedOwner();

    // Company A's records.
    const branch = (await a.post('/api/v1/branches', { name: 'A branch' })).body.data.id;
    const staff = await addMember(a, 'field_staff');
    const role = (await a.post('/api/v1/roles', { name: 'A role', permissions: ['job.read'] })).body
      .data.id;
    const customer = (
      await a.post('/api/v1/customers', { customerType: 'BUSINESS', name: 'A customer' })
    ).body.data.id;
    const invite = (await a.post('/api/v1/users', { email: 'a-invitee@example.com', roleId: role }))
      .body.data.id;

    const checklist = (
      await a.post('/api/v1/checklists', { name: 'A list', items: [{ label: 'Check' }] })
    ).body.data.id;
    const jobType = (await a.post('/api/v1/job-types', { name: 'A type' })).body.data.id;
    const job = (
      await a.post('/api/v1/jobs', {
        customerId: customer,
        title: 'A job',
        checklistTemplateId: checklist,
        scheduledStart: '2030-01-07T03:30:00.000Z',
        scheduledEnd: '2030-01-07T05:30:00.000Z',
        assigneeIds: [staff.userId],
      })
    ).body.data;
    const line = [{ description: 'A work', quantity: '1', unitPrice: '100' }];
    const quote = (await a.post('/api/v1/quotes', { customerId: customer, lines: line })).body.data
      .id;
    const invoice = (await a.post('/api/v1/invoices', { customerId: customer, lines: line })).body
      .data.id;
    await a.post(`/api/v1/invoices/${invoice}/issue`, {});
    const expense = (
      await a.post('/api/v1/expenses', { category: 'FUEL', amount: '10', occurredAt: '2030-01-07' })
    ).body.data.id;
    // A job waiting for approval, so company A has an approval request.
    const approvalJob = (
      await a.post('/api/v1/jobs', {
        customerId: customer,
        title: 'A approval job',
        approvalPolicy: 'SUPERVISOR',
        assigneeIds: [staff.userId],
        scheduledStart: '2030-01-08T03:30:00.000Z',
        scheduledEnd: '2030-01-08T05:30:00.000Z',
      })
    ).body.data.id;
    for (const to of ['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED']) {
      await staff.post(`/api/v1/jobs/${approvalJob}/transitions`, { to });
    }
    const approval = (await a.get(`/api/v1/jobs/${approvalJob}/approvals`)).body.data[0].id;

    // One of company A's audit records.
    const event = (await a.get(`/api/v1/activity?entityType=customer&entityId=${customer}`)).body
      .data[0].id;

    const reads = [
      `/api/v1/branches/${branch}`,
      `/api/v1/users/${staff.userId}`,
      `/api/v1/customers/${customer}`,
      `/api/v1/customers/${customer}/sites`,
      `/api/v1/customers/${customer}/contacts`,
      `/api/v1/customers/${customer}/notes`,
      `/api/v1/customers/${customer}/export`,
      `/api/v1/customers/${customer}/activity`,
      `/api/v1/users/${staff.userId}/activity`,
      `/api/v1/activity/${event}`,
      `/api/v1/quotes/${quote}`,
      `/api/v1/invoices/${invoice}`,
      `/api/v1/approvals/${approval}`,
      `/api/v1/jobs/${approvalJob}/approvals`,
      `/api/v1/jobs/${job.id}`,
      `/api/v1/jobs/${job.id}/activity`,
      `/api/v1/jobs/${job.id}/comments`,
      `/api/v1/jobs/${job.id}/checklist`,
      `/api/v1/jobs/${job.id}/evidence`,
      `/api/v1/checklists/${checklist}`,
    ];
    for (const url of reads) expect((await b.get(url)).status, url).toBe(404);

    const writes: [string, object][] = [
      [`/api/v1/branches/${branch}`, { name: 'x' }],
      [`/api/v1/users/${staff.userId}`, { jobTitle: 'x' }],
      [`/api/v1/customers/${customer}`, { name: 'x' }],
    ];
    for (const [url, body] of writes) expect((await b.patch(url, body)).status, url).toBe(404);
    expect((await b.post(`/api/v1/customers/${customer}/notes`, { body: 'x' })).status).toBe(404);
    expect((await b.post(`/api/v1/customers/${customer}/anonymize`)).status).toBe(404);
    expect((await b.post(`/api/v1/invitations/${invite}/revoke`)).status).toBe(404);
    // Finance and approvals.
    expect((await b.post(`/api/v1/quotes/${quote}/send`)).status).toBe(404);
    expect(
      (
        await b.post(`/api/v1/invoices/${invoice}/payments`, {
          amount: '1',
          method: 'CASH',
          paidAt: new Date().toISOString(),
        })
      ).status,
    ).toBe(404);
    expect((await b.post(`/api/v1/invoices/${invoice}/void`, { reason: 'Not yours' })).status).toBe(
      404,
    );
    expect((await b.post(`/api/v1/expenses/${expense}/decision`, { approve: true })).status).toBe(
      404,
    );
    expect(
      (
        await b.post(`/api/v1/approvals/${approval}/decision`, {
          decision: 'approved',
          requestVersion: 1,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await b.post(`/api/v1/approvals/${approval}/override`, {
          decision: 'approved',
          reason: 'Not yours',
          requestVersion: 1,
        })
      ).status,
    ).toBe(404);
    expect((await b.post('/api/v1/quotes', { customerId: customer, lines: line })).status).toBe(
      404,
    );
    expect((await b.post('/api/v1/invoices', { customerId: customer, lines: line })).status).toBe(
      404,
    );
    const bJob = (path: string, body: object = {}) => b.post(`/api/v1/jobs/${job.id}${path}`, body);
    expect((await bJob('/transitions', { to: 'CANCELLED', reason: 'Not yours' })).status).toBe(404);
    expect((await bJob('/assignments', { userIds: [], reason: 'Not yours' })).status).toBe(404);
    expect((await bJob('/comments', { body: 'x' })).status).toBe(404);
    expect((await bJob('/tasks', { title: 'x' })).status).toBe(404);
    expect(
      (
        await bJob('/evidence/upload-url', {
          fileName: 'a.png',
          mediaType: 'image/png',
          sizeBytes: 10,
        })
      ).status,
    ).toBe(404);
    expect((await b.patch(`/api/v1/jobs/${job.id}`, { title: 'x' })).status).toBe(404);
    expect((await b.patch(`/api/v1/job-types/${jobType}`, { name: 'x' })).status).toBe(404);
    expect(
      (await b.put(`/api/v1/checklists/${checklist}`, { name: 'x', items: [{ label: 'x' }] }))
        .status,
    ).toBe(404);
    // Using A's customer, checklist or staff in a B job is refused.
    expect((await b.post('/api/v1/jobs', { customerId: customer, title: 'x' })).status).toBe(404);
    expect(
      (await b.post(`/api/v1/activity/${event}/corrections`, { reason: 'Not yours to correct' }))
        .status,
    ).toBe(404);
    // Using A's custom role is refused the same way as a role that does not exist.
    expect((await b.post('/api/v1/users', { email: 'x@example.com', roleId: role })).status).toBe(
      400,
    );

    // Lists and exports.
    const ids = async (url: string) =>
      ((await b.get(url)).body.data as { id: string }[]).map((x) => x.id);
    expect(await ids('/api/v1/branches')).not.toContain(branch);
    expect(await ids('/api/v1/users')).not.toContain(staff.userId);
    expect(await ids('/api/v1/roles')).not.toContain(role);
    expect(await ids('/api/v1/customers')).not.toContain(customer);
    expect(await ids('/api/v1/invitations')).not.toContain(invite);
    expect(await ids('/api/v1/jobs')).not.toContain(job.id);
    expect(await ids('/api/v1/job-types')).not.toContain(jobType);
    expect(await ids('/api/v1/checklists')).not.toContain(checklist);
    expect(await ids('/api/v1/quotes')).not.toContain(quote);
    expect(await ids('/api/v1/invoices')).not.toContain(invoice);
    expect(await ids('/api/v1/expenses')).not.toContain(expense);
    expect(await ids('/api/v1/approvals')).not.toContain(approval);
    const receivables = (await b.get('/api/v1/reports/receivables?from=2030-01-01&to=2030-01-31'))
      .body.data;
    expect(receivables.total).toBe('0.00');
    expect(await ids('/api/v1/notifications')).toEqual([]);
    const cal = (
      await b.get('/api/v1/scheduling/calendar?from=2030-01-06T00:00:00Z&to=2030-01-08T00:00:00Z')
    ).body.data;
    expect(cal.jobs).toEqual([]);
    expect(
      (
        await b.get('/api/v1/scheduling/staff?from=2030-01-06T00:00:00Z&to=2030-01-08T00:00:00Z')
      ).body.data.map((l: { userId: string }) => l.userId),
    ).not.toContain(staff.userId);
    expect((await b.agent.get('/api/v1/customers/export')).text).not.toContain('A customer');
    // B's audit log never shows A's records, even when asked for them by id.
    expect(await ids('/api/v1/activity')).not.toContain(event);
    expect(await ids(`/api/v1/activity?entityType=customer&entityId=${customer}`)).toEqual([]);

    // Company A still sees everything.
    expect((await a.get(`/api/v1/customers/${customer}`)).status).toBe(200);
  });
});
