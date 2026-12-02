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
    expect((await b.agent.get('/api/v1/customers/export')).text).not.toContain('A customer');
    // B's audit log never shows A's records, even when asked for them by id.
    expect(await ids('/api/v1/activity')).not.toContain(event);
    expect(await ids(`/api/v1/activity?entityType=customer&entityId=${customer}`)).toEqual([]);

    // Company A still sees everything.
    expect((await a.get(`/api/v1/customers/${customer}`)).status).toBe(200);
  });
});
