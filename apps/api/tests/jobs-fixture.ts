import { expect } from 'vitest';
import { addMember, verifiedOwner } from './helpers';

/**
 * Times inside working hours for a company in Asia/Colombo (UTC+5:30): Monday
 * 7 January 2030, far enough ahead that nothing is ever overdue by accident.
 */
export const MON_0900 = '2030-01-07T03:30:00.000Z';
export const MON_1100 = '2030-01-07T05:30:00.000Z';
export const MON_1000 = '2030-01-07T04:30:00.000Z';
export const MON_1200 = '2030-01-07T06:30:00.000Z';
export const MON_1400 = '2030-01-07T08:30:00.000Z';
export const MON_1600 = '2030-01-07T10:30:00.000Z';
/** 21:00 local: outside working hours. */
export const MON_2100 = '2030-01-07T15:30:00.000Z';
export const MON_2200 = '2030-01-07T16:30:00.000Z';

/** Any signed-in test client (an owner or an invited member). */
export type Client = Pick<
  Awaited<ReturnType<typeof verifiedOwner>>,
  'agent' | 'get' | 'post' | 'patch' | 'put'
>;

/** A company with an owner, one field staff member, a customer and a site. */
export async function jobSetup() {
  const owner = await verifiedOwner();
  const staff = await addMember(owner, 'field_staff');
  const customer = await owner.post('/api/v1/customers', {
    customerType: 'BUSINESS',
    name: 'Lakeside Hotel',
  });
  expect(customer.status).toBe(201);
  const site = await owner.post(`/api/v1/customers/${customer.body.data.id}/sites`, {
    label: 'Main building',
    address: '12 Lake Road, Kandy',
    accessNotes: 'Gate code 4521',
  });
  expect(site.status).toBe(201);
  return {
    owner,
    staff,
    customerId: customer.body.data.id as string,
    siteId: site.body.data.id as string,
  };
}

export type Setup = Awaited<ReturnType<typeof jobSetup>>;

/** Creates a job (scheduled Monday 09:00-11:00 unless overridden) and returns its body. */
export async function newJob(s: Setup, extra: Record<string, unknown> = {}) {
  const res = await s.owner.post('/api/v1/jobs', {
    customerId: s.customerId,
    siteId: s.siteId,
    title: 'Office cleaning - Level 2',
    scheduledStart: MON_0900,
    scheduledEnd: MON_1100,
    ...extra,
  });
  if (res.status !== 201) throw new Error(`job create failed: ${JSON.stringify(res.body)}`);
  return res.body.data;
}

/** Moves a job and returns the response. */
export function move(c: { post: Client['post'] }, jobId: string, to: string, extra: object = {}) {
  return c.post(`/api/v1/jobs/${jobId}/transitions`, { to, ...extra });
}
