import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../client';
import { withTenant } from '../with-tenant';

/**
 * AC-02 at the database layer: Row-Level Security keeps tenants apart even if the
 * API forgets a tenant filter. Needs a migrated Postgres, so it runs only when
 * DB_TESTS=1 (set in CI). DATABASE_URL must be the app role (workproof_app),
 * not the owner/superuser, or RLS would be bypassed and these tests would fail.
 */
describe.skipIf(process.env.DB_TESTS !== '1')('row-level security (AC-02)', () => {
  const suffix = randomUUID().slice(0, 8);
  let tenantA: string;
  let tenantB: string;
  let customerA: string;
  let customerB: string;

  beforeAll(async () => {
    const [a, b] = await Promise.all(
      ['a', 'b'].map((x) =>
        prisma.tenant.create({
          data: {
            name: `RLS test ${x} ${suffix}`,
            slug: `rls-test-${x}-${suffix}`,
            countryCode: 'LK',
            baseCurrency: 'LKR',
          },
        }),
      ),
    );
    tenantA = a!.id;
    tenantB = b!.id;
    customerA = (
      await withTenant(tenantA, (tx) =>
        tx.customer.create({ data: { tenantId: tenantA, name: `Customer A ${suffix}` } }),
      )
    ).id;
    customerB = (
      await withTenant(tenantB, (tx) =>
        tx.customer.create({ data: { tenantId: tenantB, name: `Customer B ${suffix}` } }),
      )
    ).id;
  });

  afterAll(async () => {
    // Tenants are not under RLS; deleting them cascades to their rows.
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantA, tenantB] } } });
    await prisma.$disconnect();
  });

  it('connects as a role that cannot bypass RLS', async () => {
    const [role] = await prisma.$queryRaw<{ rolsuper: boolean; rolbypassrls: boolean }[]>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    expect(role).toEqual({ rolsuper: false, rolbypassrls: false });
  });

  it('returns no tenant rows when no tenant is set', async () => {
    expect(await prisma.customer.count()).toBe(0);
  });

  it('shows a tenant only its own rows', async () => {
    const ids = await withTenant(tenantA, async (tx) =>
      (await tx.customer.findMany({ select: { id: true } })).map((c) => c.id),
    );
    expect(ids).toContain(customerA);
    expect(ids).not.toContain(customerB);
  });

  it('hides another tenant’s row even when asked for it by id', async () => {
    const found = await withTenant(tenantA, (tx) =>
      tx.customer.findUnique({ where: { id: customerB } }),
    );
    expect(found).toBeNull();
  });

  it('cannot change another tenant’s rows', async () => {
    const result = await withTenant(tenantA, (tx) =>
      tx.customer.updateMany({ where: { id: customerB }, data: { name: 'hacked' } }),
    );
    expect(result.count).toBe(0);
  });

  it('refuses to write a row for another tenant', async () => {
    await expect(
      withTenant(tenantA, (tx) =>
        tx.customer.create({ data: { tenantId: tenantB, name: 'smuggled' } }),
      ),
    ).rejects.toThrow();
  });

  it('keeps the activity log append-only', async () => {
    await expect(
      withTenant(tenantA, async (tx) => {
        await tx.activityEvent.create({
          data: {
            tenantId: tenantA,
            entityType: 'customer',
            entityId: customerA,
            action: 'customer.created',
          },
        });
        await tx.activityEvent.updateMany({ data: { action: 'customer.deleted' } });
      }),
    ).rejects.toThrow();
  });

  it('rejects tenants with non-ISO currency codes', async () => {
    await expect(
      prisma.tenant.create({
        data: {
          name: 'bad',
          slug: `rls-bad-${suffix}`,
          countryCode: 'LK',
          baseCurrency: 'rs',
        },
      }),
    ).rejects.toThrow();
  });
});
