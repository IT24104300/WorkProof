import type { Prisma, TenantTx } from '@workproof/db';

/** Branch data access. Always runs inside withTenant(), so RLS scopes every query. */

export function listBranches(
  tx: TenantTx,
  where: Prisma.BranchWhereInput,
  take: number,
  cursor?: string,
) {
  return tx.branch.findMany({
    where,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
}

export function findBranch(tx: TenantTx, id: string) {
  return tx.branch.findUnique({ where: { id } });
}

export function createBranch(tx: TenantTx, data: Prisma.BranchUncheckedCreateInput) {
  return tx.branch.create({ data });
}

export function updateBranch(tx: TenantTx, id: string, data: Prisma.BranchUpdateInput) {
  return tx.branch.update({ where: { id }, data });
}
