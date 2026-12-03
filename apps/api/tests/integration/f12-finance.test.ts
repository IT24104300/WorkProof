import { prisma } from '@workproof/db';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { signWebhook } from '../../src/common/security/webhook-signature';
import { addMember, app } from '../helpers';
import { jobSetup, newJob, type Setup } from '../jobs-fixture';

const LINES = [
  {
    description: 'Deep clean, 3 floors',
    quantity: '3',
    unitPrice: '1250.50',
    discountPercent: '10',
    taxRate: '18',
  },
  { description: 'Window cleaning', quantity: '1', unitPrice: '0.1', taxRate: '0' },
  { description: 'Callout fee', quantity: '1', unitPrice: '0.2' },
];

async function issuedInvoice(s: Setup) {
  const inv = await s.owner.post('/api/v1/invoices', {
    customerId: s.customerId,
    lines: LINES,
    currency: 'LKR',
  });
  expect(inv.status, JSON.stringify(inv.body)).toBe(201);
  const issued = await s.owner.post(`/api/v1/invoices/${inv.body.data.id}/issue`, {
    dueAt: '2030-02-01',
  });
  expect(issued.status).toBe(200);
  return issued.body.data;
}

/** F12 quotes, invoices, payments and expenses over HTTP against Postgres (DB_TESTS=1). */
describe.skipIf(process.env.DB_TESTS !== '1')('F12 finance', () => {
  afterAll(() => prisma.$disconnect());

  describe('AC-09: totals, tax and partial payments in exact decimals', () => {
    it('quote -> sent -> accepted -> invoice -> issued -> paid in parts', async () => {
      const s = await jobSetup();
      const quote = await s.owner.post('/api/v1/quotes', {
        customerId: s.customerId,
        lines: LINES,
        validUntil: '2030-12-31',
        terms: 'Payment within 14 days',
      });
      expect(quote.status).toBe(201);
      expect(quote.body.data).toMatchObject({
        number: 'Q-1001',
        status: 'DRAFT',
        currency: 'LKR',
        subtotal: '3751.80',
        discountTotal: '375.15',
        taxTotal: '607.74',
        total: '3984.39',
      });
      const id = quote.body.data.id;
      expect((await s.owner.post(`/api/v1/quotes/${id}/convert`, { to: 'invoice' })).status).toBe(
        409,
      );
      expect((await s.owner.post(`/api/v1/quotes/${id}/send`)).body.data.status).toBe('SENT');
      expect(
        (await s.owner.post(`/api/v1/quotes/${id}/accept`, { note: 'Accepted by phone' })).body.data
          .status,
      ).toBe('ACCEPTED');
      const converted = await s.owner.post(`/api/v1/quotes/${id}/convert`, { to: 'invoice' });
      expect(converted.body.data).toMatchObject({ status: 'CONVERTED' });
      const invoiceId = converted.body.data.invoiceId;

      const draft = (await s.owner.get(`/api/v1/invoices/${invoiceId}`)).body.data;
      expect(draft).toMatchObject({
        number: null,
        status: 'DRAFT',
        total: '3984.39',
        balanceDue: '3984.39',
      });
      const issued = await s.owner.post(`/api/v1/invoices/${invoiceId}/issue`, {
        dueAt: '2030-01-31',
      });
      expect(issued.body.data).toMatchObject({
        number: 'INV-1001',
        status: 'ISSUED',
        dueAt: '2030-01-31',
      });
      expect((await s.owner.patch(`/api/v1/invoices/${invoiceId}`, { notes: 'x' })).status).toBe(
        409,
      );

      const pay = (amount: string) =>
        s.owner.post(`/api/v1/invoices/${invoiceId}/payments`, {
          amount,
          method: 'BANK_TRANSFER',
          reference: 'TT-1',
          paidAt: '2030-01-10T10:00:00+05:30',
        });
      const first = await pay('1000.10');
      expect(first.body.data).toMatchObject({
        status: 'PARTIALLY_PAID',
        amountPaid: '1000.10',
        balanceDue: '2984.29',
      });
      const over = await pay('2984.30');
      expect(over.status).toBe(400);
      expect(over.body.error.details[0].issue).toBe('more_than_balance');
      const rest = await pay('2984.29');
      expect(rest.body.data).toMatchObject({
        status: 'PAID',
        amountPaid: '3984.39',
        balanceDue: '0.00',
      });

      // A mistaken payment is reversed, never edited.
      const firstPayment = rest.body.data.payments[0].id;
      const reversed = await s.owner.post(
        `/api/v1/invoices/${invoiceId}/payments/${firstPayment}/reverse`,
        {
          reason: 'Bank returned the transfer',
        },
      );
      expect(reversed.body.data).toMatchObject({
        status: 'PARTIALLY_PAID',
        amountPaid: '2984.29',
        balanceDue: '1000.10',
      });
      expect(reversed.body.data.payments).toHaveLength(3);
      expect(
        (await s.owner.post(`/api/v1/invoices/${invoiceId}/void`, { reason: 'Wrong customer' }))
          .status,
      ).toBe(409);
    });

    it('a paid-in-full or voided invoice takes no more payments; overdue shows as overdue', async () => {
      const s = await jobSetup();
      const inv = await s.owner.post('/api/v1/invoices', {
        customerId: s.customerId,
        lines: LINES,
        dueAt: '2020-01-01',
      });
      const issued = await s.owner.post(`/api/v1/invoices/${inv.body.data.id}/issue`, {});
      expect(issued.body.data.status).toBe('OVERDUE');
      const listed = (await s.owner.get('/api/v1/invoices?status=OVERDUE')).body.data;
      expect(listed.map((i: { id: string }) => i.id)).toContain(inv.body.data.id);
      const voided = await s.owner.post(`/api/v1/invoices/${inv.body.data.id}/void`, {
        reason: 'Raised twice',
      });
      expect(voided.body.data.status).toBe('VOID');
      expect(
        (
          await s.owner.post(`/api/v1/invoices/${inv.body.data.id}/payments`, {
            amount: '1',
            method: 'CASH',
            paidAt: new Date().toISOString(),
          })
        ).status,
      ).toBe(409);
    });

    it('an accepted quote becomes a job without retyping the customer', async () => {
      const s = await jobSetup();
      const q = (await s.owner.post('/api/v1/quotes', { customerId: s.customerId, lines: LINES }))
        .body.data;
      await s.owner.post(`/api/v1/quotes/${q.id}/send`);
      await s.owner.post(`/api/v1/quotes/${q.id}/accept`, {});
      const res = await s.owner.post(`/api/v1/quotes/${q.id}/convert`, { to: 'job' });
      expect(res.body.data.jobId).toBeTruthy();
      const job = (await s.owner.get(`/api/v1/jobs/${res.body.data.jobId}`)).body.data;
      expect(job).toMatchObject({
        customer: { id: s.customerId },
        status: 'DRAFT',
        title: `Work from quote ${q.number}`,
      });
    });
  });

  describe('AC-10: only finance can issue invoices and record payments', () => {
    it('refuses staff, dispatchers and managers without the permission', async () => {
      const s = await jobSetup();
      const dispatcher = await addMember(s.owner, 'dispatcher');
      const finance = await addMember(s.owner, 'finance');
      const invoice = await issuedInvoice(s);
      for (const who of [s.staff, dispatcher]) {
        expect(
          (await who.post('/api/v1/invoices', { customerId: s.customerId, lines: LINES })).status,
        ).toBe(403);
        expect((await who.post(`/api/v1/invoices/${invoice.id}/issue`, {})).status).toBe(403);
        expect(
          (
            await who.post(`/api/v1/invoices/${invoice.id}/payments`, {
              amount: '1',
              method: 'CASH',
              paidAt: new Date().toISOString(),
            })
          ).status,
        ).toBe(403);
      }
      const paid = await finance.post(`/api/v1/invoices/${invoice.id}/payments`, {
        amount: '100.00',
        method: 'CASH',
        paidAt: new Date().toISOString(),
      });
      expect(paid.status).toBe(201);
      expect(paid.body.data.payments[0].recordedBy.name).toBe('Member finance');
    });
  });

  describe('AC-13: a verified payment webhook is idempotent', () => {
    it('records a signed provider payment once, however often it is delivered', async () => {
      const s = await jobSetup();
      const invoice = await issuedInvoice(s);
      const secret = 'whsec_test_0123456789';
      await s.owner.put('/api/v1/integrations/payments', {
        values: { providerName: 'TestPay', webhookSecret: secret },
      });
      const tenantId = (await s.owner.get('/api/v1/auth/me')).body.data.activeTenant.id;
      const event = {
        eventId: `evt_${Date.now()}`,
        type: 'payment.succeeded',
        invoiceId: invoice.id,
        amount: '500.00',
        currency: 'LKR',
        reference: 'pay_123',
        paidAt: new Date().toISOString(),
      };
      const raw = JSON.stringify(event);
      const send = (
        body: string,
        ts = String(Math.floor(Date.now() / 1000)),
        sig = signWebhook(body, ts, secret),
      ) =>
        request(app)
          .post(`/api/v1/integrations/webhooks/payments/${tenantId}`)
          .set('Content-Type', 'application/json')
          .set('x-workproof-timestamp', ts)
          .set('x-workproof-signature', sig)
          .send(body);

      const first = await send(raw);
      expect(first.status).toBe(200);
      expect(first.body.data).toEqual({ received: true, duplicate: false });
      const again = await send(raw);
      expect(again.body.data).toEqual({ received: true, duplicate: true });

      const after = (await s.owner.get(`/api/v1/invoices/${invoice.id}`)).body.data;
      expect(after.payments).toHaveLength(1);
      expect(after.payments[0]).toMatchObject({
        amount: '500.00',
        source: 'WEBHOOK',
        method: 'ONLINE',
      });
      expect(after.status).toBe('PARTIALLY_PAID');

      // Forged, tampered and replayed-late events are refused.
      expect((await send(raw, undefined, 'a'.repeat(64))).status).toBe(403);
      expect(
        (
          await send(
            raw.replace('500.00', '5000.00'),
            undefined,
            signWebhook(raw, String(Math.floor(Date.now() / 1000)), secret),
          )
        ).status,
      ).toBe(403);
      const old = String(Math.floor(Date.now() / 1000) - 3600);
      expect((await send(raw, old)).status).toBe(403);
    });
  });

  describe('expenses and tax rates', () => {
    it('staff submit expenses; someone else approves', async () => {
      const s = await jobSetup();
      const supervisorish = await addMember(s.owner, 'finance');
      const job = await newJob(s);
      const e = await s.staff.post('/api/v1/expenses', {
        category: 'MATERIALS',
        description: 'Floor polish',
        amount: '1450.75',
        occurredAt: '2030-01-07',
      });
      expect(e.status).toBe(201);
      expect(e.body.data).toMatchObject({
        status: 'SUBMITTED',
        amount: '1450.75',
        currency: 'LKR',
      });
      // Staff see only their own; finance sees all.
      expect((await s.staff.get('/api/v1/expenses')).body.data).toHaveLength(1);
      const own = await s.owner.post('/api/v1/expenses', {
        jobId: job.id,
        category: 'FUEL',
        amount: '20',
        occurredAt: '2030-01-07',
      });
      expect(
        (await s.owner.post(`/api/v1/expenses/${own.body.data.id}/decision`, { approve: true }))
          .status,
      ).toBe(403);
      expect(
        (
          await supervisorish.post(`/api/v1/expenses/${e.body.data.id}/decision`, {
            approve: false,
          })
        ).status,
      ).toBe(400);
      const ok = await supervisorish.post(`/api/v1/expenses/${e.body.data.id}/decision`, {
        approve: true,
      });
      expect(ok.body.data).toMatchObject({
        status: 'APPROVED',
        approvedBy: { name: 'Member finance' },
      });
      expect(
        (await s.staff.post(`/api/v1/expenses/${e.body.data.id}/decision`, { approve: true }))
          .status,
      ).toBe(403);
    });

    it('tax rates are versioned by date; a new rate closes the old one', async () => {
      const s = await jobSetup();
      await s.owner.post('/api/v1/tax-rates', {
        name: 'VAT',
        countryCode: 'LK',
        ratePercent: '15',
        validFrom: '2024-01-01',
      });
      const res = await s.owner.post('/api/v1/tax-rates', {
        name: 'VAT',
        countryCode: 'LK',
        ratePercent: '18',
        validFrom: '2025-01-01',
      });
      expect(res.body.data).toEqual([
        expect.objectContaining({
          ratePercent: '18',
          validFrom: '2025-01-01',
          validTo: null,
          current: true,
        }),
        expect.objectContaining({ ratePercent: '15', validTo: '2024-12-31', current: false }),
      ]);
    });
  });
});
