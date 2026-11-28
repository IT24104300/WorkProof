import type { Prisma } from '@prisma/client';
import { prisma } from './client';

export type TenantTx = Prisma.TransactionClient;

/**
 * Run `fn` in a transaction scoped to one tenant.
 *
 * Sets `app.tenant_id` for this transaction only, so the Row-Level Security
 * policies in sql/rls-policies.sql restrict every query to that tenant.
 * `tenantId` must come from the authenticated membership, never from the request body.
 */
export async function withTenant<T>(
  tenantId: string,
  fn: (tx: TenantTx) => Promise<T>,
  options?: { timeout?: number },
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return fn(tx);
    },
    { timeout: options?.timeout ?? 10_000 },
  );
}
