import { prisma, type Prisma } from '@workproof/db';
import type { UpdateCompanyInput } from '@workproof/shared';
import { recordActivity } from '../../common/events/activity';
import type { AuthContext } from '../../types/express';
import { toCompanyDto } from './tenants.mapper';
import { ONBOARDING_STEPS, type OnboardingStepKey } from './tenants.policy';
import * as repo from './tenants.repository';

export async function getCompany(auth: AuthContext) {
  return toCompanyDto(await repo.findTenant(auth.tenantId));
}

export async function updateCompany(
  auth: AuthContext,
  input: UpdateCompanyInput,
  requestId: string,
) {
  const before = toCompanyDto(await repo.findTenant(auth.tenantId));
  const data: Prisma.TenantUpdateInput = { ...input };

  const after = await prisma.$transaction(async (tx) => {
    const updated = await tx.tenant.update({ where: { id: auth.tenantId }, data });
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${auth.tenantId}, true)`;
    const changed = Object.keys(input) as (keyof UpdateCompanyInput)[];
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: 'tenant',
      entityId: auth.tenantId,
      action: 'company.updated',
      before: Object.fromEntries(changed.map((k) => [k, before[k]])),
      after: Object.fromEntries(changed.map((k) => [k, input[k]])),
      requestId,
    });
    return updated;
  });
  return toCompanyDto(after);
}

export async function getOnboarding(auth: AuthContext) {
  const facts = await repo.onboardingFacts(auth.tenantId);
  const done: Record<OnboardingStepKey, boolean> = {
    companyProfile: facts.profileSaved,
    inviteStaff: facts.invitedStaff,
    addCustomer: facts.customers > 0,
    createJob: false, // F5
    completeJob: false, // F5
  };
  const steps = ONBOARDING_STEPS.map((s) => ({ ...s, done: done[s.key] }));
  return { steps, completed: steps.filter((s) => s.done).length, total: steps.length };
}
