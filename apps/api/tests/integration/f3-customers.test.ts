import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { addMember, client, registeredOwner, verifiedOwner } from '../helpers';

/** F3 customer CRM over HTTP against Postgres (DB_TESTS=1), line by line from the spec page. */
describe.skipIf(process.env.DB_TESTS !== '1')('F3 customer CRM', () => {
  afterAll(() => prisma.$disconnect());

  type Owner = Awaited<ReturnType<typeof registeredOwner>>;

  async function newCustomer(owner: Owner, extra: Record<string, unknown> = {}) {
    const res = await owner.post('/api/v1/customers', {
      customerType: 'BUSINESS',
      name: 'Lakeside Hotel',
      email: 'frontdesk@lakeside.example',
      phone: '+94 81 222 3344',
      billingAddress: '12 Lake Road, Kandy',
      preferredChannel: 'WHATSAPP',
      ...extra,
    });
    if (res.status !== 201) throw new Error(`create failed: ${JSON.stringify(res.body)}`);
    return res.body.data as { id: string; name: string };
  }

  async function activity(tenantId: string, entityId: string) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return tx.activityEvent.findMany({
        where: { entityId },
        orderBy: { occurredAt: 'asc' },
        select: { action: true, afterJson: true },
      });
    });
  }

  describe('customers: individual or organisation', () => {
    it('creates both kinds with contact preferences and billing address', async () => {
      const owner = await registeredOwner();
      const business = await owner.post('/api/v1/customers', {
        customerType: 'BUSINESS',
        name: 'Hill Country Tea Estates',
        billingAddress: 'Nuwara Eliya',
        preferredChannel: 'EMAIL',
      });
      const person = await owner.post('/api/v1/customers', {
        customerType: 'INDIVIDUAL',
        name: 'Kamala Perera',
        phone: '+94 77 765 4321',
        preferredChannel: 'PHONE',
      });
      expect(business.status).toBe(201);
      expect(person.body.data).toMatchObject({
        customerType: 'INDIVIDUAL',
        preferredChannel: 'PHONE',
        status: 'ACTIVE',
        sites: [],
        contacts: [],
      });

      const onboarding = await owner.get('/api/v1/company/onboarding');
      const step = onboarding.body.data.steps.find((s: { key: string }) => s.key === 'addCustomer');
      expect(step.done).toBe(true);
    });

    it('rejects bad emails, phone numbers and types', async () => {
      const owner = await registeredOwner();
      const res = await owner.post('/api/v1/customers', {
        customerType: 'ALIEN',
        name: 'X',
        email: 'not-an-email',
        phone: 'call me',
      });
      expect(res.status).toBe(400);
      expect(res.body.error.details.map((d: { field: string }) => d.field).sort()).toEqual([
        'customerType',
        'email',
        'phone',
      ]);
    });

    it('lists, searches (also by contact name) and filters', async () => {
      const owner = await registeredOwner();
      const hotel = await newCustomer(owner);
      const person = await newCustomer(owner, { customerType: 'INDIVIDUAL', name: 'Nimal Silva' });
      await owner.post(`/api/v1/customers/${hotel.id}/contacts`, { name: 'Ruwan Jayasuriya' });

      const ids = async (qs: string) =>
        (await owner.get(`/api/v1/customers?${qs}`)).body.data.map((c: { id: string }) => c.id);
      expect(await ids('q=nimal')).toEqual([person.id]);
      expect(await ids('q=ruwan')).toEqual([hotel.id]);
      expect(await ids('type=INDIVIDUAL')).toEqual([person.id]);

      await owner.patch(`/api/v1/customers/${person.id}`, { status: 'INACTIVE' });
      expect(await ids('status=ACTIVE')).toEqual([hotel.id]);
    });

    it('records changes without copying personal data into the log', async () => {
      const owner = await registeredOwner();
      const c = await newCustomer(owner);
      await owner.patch(`/api/v1/customers/${c.id}`, {
        email: 'billing@lakeside.example',
        preferredChannel: 'EMAIL',
      });
      const events = await activity(owner.me.activeTenant.id, c.id);
      const update = events.find((e) => e.action === 'customer.updated');
      expect(update?.afterJson).toMatchObject({
        preferredChannel: 'EMAIL',
        fields: ['email', 'preferredChannel'],
      });
      expect(JSON.stringify(update?.afterJson)).not.toContain('billing@lakeside.example');
    });
  });

  describe('sites, contacts and notes', () => {
    it('holds several sites, with map coordinates and access notes', async () => {
      const owner = await registeredOwner();
      const c = await newCustomer(owner);
      const main = await owner.post(`/api/v1/customers/${c.id}/sites`, {
        label: 'Main building',
        address: '12 Lake Road, Kandy',
        latitude: 7.2906,
        longitude: 80.6337,
        accessNotes: 'Report to security at gate 2',
      });
      expect(main.status).toBe(201);
      expect(main.body.data).toMatchObject({ latitude: '7.2906', longitude: '80.6337' });
      await owner.post(`/api/v1/customers/${c.id}/sites`, {
        label: 'Annex',
        address: 'Lake Road 14',
      });

      const sites = (await owner.get(`/api/v1/customers/${c.id}/sites`)).body.data;
      expect(sites).toHaveLength(2);

      const half = await owner.post(`/api/v1/customers/${c.id}/sites`, {
        label: 'Bad',
        address: 'x',
        latitude: 7.1,
      });
      expect(half.status).toBe(400);

      const closed = await owner.patch(`/api/v1/customers/${c.id}/sites/${main.body.data.id}`, {
        status: 'INACTIVE',
      });
      expect(closed.body.data.status).toBe('INACTIVE');
    });

    it('keeps exactly one primary contact', async () => {
      const owner = await registeredOwner();
      const c = await newCustomer(owner);
      const first = await owner.post(`/api/v1/customers/${c.id}/contacts`, { name: 'Anoma' });
      expect(first.body.data.isPrimary).toBe(true);
      await owner.post(`/api/v1/customers/${c.id}/contacts`, {
        name: 'Saman',
        jobTitle: 'Facilities manager',
        isPrimary: true,
      });
      const contacts = (await owner.get(`/api/v1/customers/${c.id}/contacts`)).body.data;
      expect(contacts.filter((x: { isPrimary: boolean }) => x.isPrimary)).toEqual([
        expect.objectContaining({ name: 'Saman' }),
      ]);
    });

    it('adds notes with author and time; notes cannot be edited', async () => {
      const owner = await registeredOwner();
      const c = await newCustomer(owner);
      const note = await owner.post(`/api/v1/customers/${c.id}/notes`, {
        body: 'Prefers Saturday morning visits.',
      });
      expect(note.body.data).toMatchObject({ authorName: 'Test Owner' });
      const notes = (await owner.get(`/api/v1/customers/${c.id}/notes`)).body.data;
      expect(notes).toHaveLength(1);

      // Not even the database lets the app change a note.
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.tenant_id', ${owner.me.activeTenant.id}, true)`;
          await tx.customerNote.updateMany({ data: { body: 'rewritten' } });
        }),
      ).rejects.toThrow();
    });
  });

  describe('permissions', () => {
    it('read-only roles can look but not change; field staff cannot see customers', async () => {
      const owner = await verifiedOwner();
      const c = await newCustomer(owner);
      const dispatcher = await addMember(owner, 'dispatcher'); // customer.read only
      expect((await dispatcher.get(`/api/v1/customers/${c.id}`)).status).toBe(200);
      expect((await dispatcher.patch(`/api/v1/customers/${c.id}`, { name: 'x' })).status).toBe(403);
      expect(
        (await dispatcher.post('/api/v1/customers', { customerType: 'BUSINESS', name: 'x' }))
          .status,
      ).toBe(403);

      const staff = await addMember(owner, 'field_staff');
      expect((await staff.get('/api/v1/customers')).status).toBe(403);
    });
  });

  describe('export (subject to legal retention)', () => {
    it('downloads all customers as CSV, safe to open in a spreadsheet', async () => {
      const owner = await verifiedOwner();
      await newCustomer(owner, { name: '=HYPERLINK("http://evil.example")' });
      await newCustomer(owner, { name: 'நுவரெலியா தேயிலை' });
      const res = await owner.agent.get('/api/v1/customers/export');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toMatch(/attachment; filename="customers-/);
      const text = res.text;
      expect(text.startsWith('﻿id,type,name')).toBe(true);
      expect(text).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
      expect(text).toContain('நுவரெலியா தேயிலை');
      const events = await activity(owner.me.activeTenant.id, owner.me.activeTenant.id);
      expect(events.map((e) => e.action)).toContain('customer.exported');
    });

    it('exports need customer.export and a confirmed email', async () => {
      const unverified = await registeredOwner();
      expect((await unverified.agent.get('/api/v1/customers/export')).status).toBe(403);
      const owner = await verifiedOwner();
      const manager = await addMember(owner, 'operations_manager'); // no customer.export
      expect((await manager.agent.get('/api/v1/customers/export')).status).toBe(403);
    });

    it('exports everything held about one customer for an access request', async () => {
      const owner = await verifiedOwner();
      const c = await newCustomer(owner);
      await owner.post(`/api/v1/customers/${c.id}/sites`, { label: 'Main', address: 'Lake Road' });
      await owner.post(`/api/v1/customers/${c.id}/contacts`, { name: 'Anoma' });
      await owner.post(`/api/v1/customers/${c.id}/notes`, { body: 'VIP' });
      const res = await owner.get(`/api/v1/customers/${c.id}/export`);
      expect(res.body.data).toMatchObject({
        customer: { name: 'Lakeside Hotel', email: 'frontdesk@lakeside.example' },
        sites: [expect.objectContaining({ label: 'Main' })],
        contacts: [expect.objectContaining({ name: 'Anoma' })],
        notes: [expect.objectContaining({ body: 'VIP' })],
      });
    });
  });

  describe('anonymisation', () => {
    it('removes personal details for good but keeps the record', async () => {
      const owner = await verifiedOwner();
      const c = await newCustomer(owner, { customerType: 'INDIVIDUAL', name: 'Kamala Perera' });
      await owner.post(`/api/v1/customers/${c.id}/sites`, {
        label: 'Home',
        address: '5 Temple Road, Galle',
        latitude: 6.03,
        longitude: 80.21,
      });
      await owner.post(`/api/v1/customers/${c.id}/contacts`, {
        name: 'Kamala',
        phone: '+94 77 000 1111',
      });
      await owner.post(`/api/v1/customers/${c.id}/notes`, { body: 'Daughter lets the team in.' });

      const res = await owner.post(`/api/v1/customers/${c.id}/anonymize`);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        name: 'Anonymised customer',
        email: null,
        phone: null,
        billingAddress: null,
        status: 'INACTIVE',
        anonymized: true,
        noteCount: 0,
        sites: [expect.objectContaining({ address: 'Removed', latitude: null })],
        contacts: [expect.objectContaining({ name: 'Removed', phone: null })],
      });
      const dump = JSON.stringify(res.body.data);
      for (const pii of ['Kamala', 'Temple Road', '000 1111', 'Daughter']) {
        expect(dump).not.toContain(pii);
      }

      expect((await owner.patch(`/api/v1/customers/${c.id}`, { name: 'Back' })).status).toBe(409);
      expect((await owner.post(`/api/v1/customers/${c.id}/anonymize`)).status).toBe(409);
      const events = await activity(owner.me.activeTenant.id, c.id);
      expect(events.map((e) => e.action)).toContain('customer.anonymized');
    });
  });

  describe('tenant isolation (AC-02: read, update, export or infer)', () => {
    it('another company cannot reach a customer by id, or see it in lists and exports', async () => {
      const a = await verifiedOwner();
      const b = await verifiedOwner();
      const c = await newCustomer(a, { name: 'Company A only' });
      const base = `/api/v1/customers/${c.id}`;

      expect((await b.get(base)).status).toBe(404);
      expect((await b.patch(base, { name: 'Hijacked' })).status).toBe(404);
      expect((await b.get(`${base}/sites`)).status).toBe(404);
      expect((await b.post(`${base}/sites`, { label: 'x', address: 'y' })).status).toBe(404);
      expect((await b.post(`${base}/contacts`, { name: 'x' })).status).toBe(404);
      expect((await b.get(`${base}/notes`)).status).toBe(404);
      expect((await b.post(`${base}/notes`, { body: 'x' })).status).toBe(404);
      expect((await b.get(`${base}/export`)).status).toBe(404);
      expect((await b.post(`${base}/anonymize`)).status).toBe(404);

      const list = (await b.get('/api/v1/customers?q=Company A')).body.data;
      expect(list).toEqual([]);
      const csv = (await b.agent.get('/api/v1/customers/export')).text;
      expect(csv).not.toContain('Company A only');

      expect((await a.get(base)).body.data.name).toBe('Company A only');
    });

    it('signed-out visitors get nothing', async () => {
      expect((await client().get('/api/v1/customers')).status).toBe(401);
    });
  });
});
