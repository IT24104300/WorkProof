import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { sentEmails } from '../../src/adapters/email/provider';
import { addMember, client, ORIGIN } from '../helpers';
import { jobSetup, move, newJob, type Setup } from '../jobs-fixture';

/** The token from the newest approval email sent to an address. */
function linkTokenTo(email: string) {
  const mail = [...sentEmails]
    .reverse()
    .find((m) => m.to === email && m.text.includes('/approve/'));
  const token = mail?.text.match(/\/approve\/([A-Za-z0-9_-]+)/)?.[1];
  if (!token) throw new Error(`no approval link for ${email}`);
  return token;
}

/** A job that needs approval, worked and submitted by the staff member. */
async function submitted(s: Setup, policy: 'CUSTOMER' | 'SUPERVISOR' | 'BOTH') {
  const job = await newJob(s, { assigneeIds: [s.staff.userId], approvalPolicy: policy });
  await move(s.staff, job.id, 'ACCEPTED');
  await move(s.staff, job.id, 'IN_PROGRESS');
  const res = await s.staff.post(`/api/v1/jobs/${job.id}/submit`, {});
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  expect(res.body.data.status).toBe('AWAITING_APPROVAL');
  return job;
}

async function customerWithEmail(s: Setup) {
  const email = `frontdesk-${Date.now()}@example.com`;
  await s.owner.patch(`/api/v1/customers/${s.customerId}`, { email });
  return email;
}

const publicClient = () => client();

/** F11 customer approval over HTTP against Postgres (DB_TESTS=1). */
describe.skipIf(process.env.DB_TESTS !== '1')('F11 customer approval', () => {
  afterAll(() => prisma.$disconnect());

  describe('AC-08: the decision is linked to the exact job and request', () => {
    it('emails the customer a one-time link; their approval completes the job with a receipt', async () => {
      const s = await jobSetup();
      const email = await customerWithEmail(s);
      const job = await submitted(s, 'CUSTOMER');
      const history = (await s.owner.get(`/api/v1/jobs/${job.id}/approvals`)).body.data;
      expect(history).toEqual([
        expect.objectContaining({
          approverType: 'CUSTOMER',
          status: 'PENDING',
          requestVersion: 1,
          approverEmail: email,
        }),
      ]);

      const token = linkTokenTo(email);
      const anon = publicClient();
      const view = await anon.get(`/api/v1/approvals/link/${token}`);
      expect(view.status).toBe(200);
      expect(view.body.data).toMatchObject({
        requestVersion: 1,
        summary: { jobNumber: job.number },
      });

      // A decision on another version is refused, so nobody approves work they were not shown.
      const stale = await anon.post(`/api/v1/approvals/link/${token}/decision`, {
        decision: 'approved',
        requestVersion: 2,
      });
      expect(stale.status).toBe(409);

      const decided = await anon.post(`/api/v1/approvals/link/${token}/decision`, {
        decision: 'approved',
        comment: 'Work completed as requested.',
        requestVersion: 1,
      });
      expect(decided.status).toBe(200);
      expect(decided.body.data).toMatchObject({
        jobNumber: job.number,
        decision: 'approved',
        requestVersion: 1,
      });
      expect(
        sentEmails.some((m) => m.to === email && m.subject.startsWith('Your decision on')),
      ).toBe(true);

      const after = (await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data;
      expect(after.status).toBe('COMPLETED');
      const record = (await s.owner.get(`/api/v1/jobs/${job.id}/approvals`)).body.data[0];
      expect(record).toMatchObject({
        status: 'APPROVED',
        comment: 'Work completed as requested.',
        decidedByName: 'Lakeside Hotel',
      });
      expect(record.decidedAt).not.toBeNull();
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log.find((e: { action: string }) => e.action === 'approval.approved')).toMatchObject({
        source: 'integration',
        metadata: { approverType: 'CUSTOMER', requestVersion: 1 },
      });

      // The link works once.
      expect((await anon.get(`/api/v1/approvals/link/${token}`)).status).toBe(404);
    });

    it('a rejection needs a reason and sends the job back for rework', async () => {
      const s = await jobSetup();
      const email = await customerWithEmail(s);
      const job = await submitted(s, 'CUSTOMER');
      const token = linkTokenTo(email);
      const anon = publicClient();
      expect(
        (
          await anon.post(`/api/v1/approvals/link/${token}/decision`, {
            decision: 'rejected',
            requestVersion: 1,
          })
        ).status,
      ).toBe(400);
      const res = await anon.post(`/api/v1/approvals/link/${token}/decision`, {
        decision: 'rejected',
        comment: 'The windows were not cleaned',
        requestVersion: 1,
      });
      expect(res.status).toBe(200);
      const after = (await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data;
      expect(after).toMatchObject({
        status: 'REWORK_REQUIRED',
        statusReason: 'The windows were not cleaned',
      });
      const staffInbox = (await s.staff.get('/api/v1/notifications')).body.data;
      expect(
        staffInbox.some((n: { eventType: string }) => n.eventType === 'job.rework_required'),
      ).toBe(true);
    });

    it('asking for clarification keeps the job waiting; a resent link replaces the old one', async () => {
      const s = await jobSetup();
      const email = await customerWithEmail(s);
      const job = await submitted(s, 'CUSTOMER');
      const first = linkTokenTo(email);
      const anon = publicClient();
      await anon.post(`/api/v1/approvals/link/${first}/decision`, {
        decision: 'clarification',
        comment: 'Were the carpets included?',
        requestVersion: 1,
      });
      expect((await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data.status).toBe(
        'AWAITING_APPROVAL',
      );
      const inbox = (await s.owner.get('/api/v1/notifications')).body.data;
      expect(
        inbox.some(
          (n: { eventType: string }) => n.eventType === 'approval.clarification_requested',
        ),
      ).toBe(true);

      const resend = await s.owner.post(`/api/v1/jobs/${job.id}/approvals`, {
        email: 'manager@lakeside.example',
        name: 'Ms Silva',
      });
      expect(resend.status).toBe(201);
      const second = linkTokenTo('manager@lakeside.example');
      expect((await anon.get(`/api/v1/approvals/link/${first}`)).status).toBe(404);
      const ok = await anon.post(`/api/v1/approvals/link/${second}/decision`, {
        decision: 'approved',
        requestVersion: 1,
      });
      expect(ok.status).toBe(200);
      expect((await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data.status).toBe('COMPLETED');
    });
  });

  describe('reviewers and overrides', () => {
    it('supervisors decide supervisor requests; only managers with approval.override decide for the customer, with a reason', async () => {
      const s = await jobSetup();
      const supervisor = await addMember(s.owner, 'supervisor');
      await customerWithEmail(s);
      const job = await submitted(s, 'BOTH');
      const history = (await s.owner.get(`/api/v1/jobs/${job.id}/approvals`)).body.data as {
        id: string;
        approverType: string;
      }[];
      const supervisorReq = history.find((a) => a.approverType === 'SUPERVISOR')!;
      const customerReq = history.find((a) => a.approverType === 'CUSTOMER')!;

      expect(
        (
          await s.staff.post(`/api/v1/approvals/${supervisorReq.id}/decision`, {
            decision: 'approved',
            requestVersion: 1,
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await supervisor.post(`/api/v1/approvals/${customerReq.id}/decision`, {
            decision: 'approved',
            requestVersion: 1,
          })
        ).status,
      ).toBe(403);
      const sv = await supervisor.post(`/api/v1/approvals/${supervisorReq.id}/decision`, {
        decision: 'approved',
        requestVersion: 1,
      });
      expect(sv.body.data.status).toBe('APPROVED');
      // Still waiting for the customer.
      expect((await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data.status).toBe(
        'AWAITING_APPROVAL',
      );

      expect(
        (
          await supervisor.post(`/api/v1/approvals/${customerReq.id}/override`, {
            decision: 'approved',
            reason: 'Customer agreed by phone',
            requestVersion: 1,
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await s.owner.post(`/api/v1/approvals/${customerReq.id}/override`, {
            decision: 'approved',
            requestVersion: 1,
          })
        ).status,
      ).toBe(400);
      const over = await s.owner.post(`/api/v1/approvals/${customerReq.id}/override`, {
        decision: 'approved',
        reason: 'Customer agreed by phone; email to follow',
        requestVersion: 1,
      });
      expect(over.body.data).toMatchObject({
        status: 'OVERRIDDEN',
        overrideReason: 'Customer agreed by phone; email to follow',
      });
      expect((await s.owner.get(`/api/v1/jobs/${job.id}`)).body.data.status).toBe('COMPLETED');
      const log = (await s.owner.get(`/api/v1/jobs/${job.id}/activity`)).body.data;
      expect(log.find((e: { action: string }) => e.action === 'approval.overridden')).toMatchObject(
        {
          reason: 'Customer agreed by phone; email to follow',
        },
      );
    });

    it('resubmitting replaces the old request; a decision on it is refused', async () => {
      const s = await jobSetup();
      const supervisor = await addMember(s.owner, 'supervisor');
      const job = await submitted(s, 'SUPERVISOR');
      const v1 = (await s.owner.get(`/api/v1/jobs/${job.id}/approvals`)).body.data[0];
      // Sent back (via the job page button), reworked and resubmitted.
      await move(supervisor, job.id, 'REWORK_REQUIRED', { reason: 'Missed the stairs' });
      await move(s.staff, job.id, 'IN_PROGRESS');
      await s.staff.post(`/api/v1/jobs/${job.id}/submit`, {});
      const history = (await s.owner.get(`/api/v1/jobs/${job.id}/approvals`)).body.data;
      expect(
        history.map((a: { requestVersion: number; status: string }) => [
          a.requestVersion,
          a.status,
        ]),
      ).toEqual([
        [2, 'PENDING'],
        [1, 'REJECTED'],
      ]);
      expect(
        (
          await supervisor.post(`/api/v1/approvals/${v1.id}/decision`, {
            decision: 'approved',
            requestVersion: 1,
          })
        ).status,
      ).toBe(409);
      expect(
        (await supervisor.get('/api/v1/approvals')).body.data.map(
          (a: { requestVersion: number }) => a.requestVersion,
        ),
      ).toEqual([2]);
    });
  });

  it('a customer link cannot be used from another company or guessed', async () => {
    const anon = client();
    expect((await anon.get(`/api/v1/approvals/link/${'x'.repeat(43)}`)).status).toBe(404);
    expect(
      (
        await anon.agent
          .post(`/api/v1/approvals/link/${'y'.repeat(43)}/decision`)
          .set('Origin', ORIGIN)
          .send({ decision: 'approved', requestVersion: 1 })
      ).status,
    ).toBe(404);
  });
});
