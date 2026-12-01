import { prisma, withTenant, type Prisma } from '@workproof/db';

export function findTenant(tenantId: string) {
  return prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
}

export function updateTenant(tenantId: string, data: Prisma.TenantUpdateInput) {
  return prisma.tenant.update({ where: { id: tenantId }, data });
}

/** Facts behind the onboarding checklist, all scoped to one tenant. */
export async function onboardingFacts(tenantId: string) {
  const [invitations, members] = await Promise.all([
    prisma.invitation.count({ where: { tenantId } }),
    prisma.membership.count({ where: { tenantId } }),
  ]);
  const { profileSaved, customers } = await withTenant(tenantId, async (tx) => ({
    profileSaved:
      (await tx.activityEvent.count({ where: { tenantId, action: 'company.updated' } })) > 0,
    customers: await tx.customer.count({ where: { tenantId } }),
  }));
  return { profileSaved, invitedStaff: invitations > 0 || members > 1, customers };
}
