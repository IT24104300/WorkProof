import { prisma, type Prisma } from '@workproof/db';

const withPermissions = {
  permissions: { include: { permission: true } },
  _count: { select: { memberships: true } },
} as const;

/** Built-in roles plus this company's own roles. Never another company's roles. */
export function listRoles(tenantId: string) {
  return prisma.role.findMany({
    where: { OR: [{ tenantId: null, isSystemRole: true }, { tenantId }] },
    include: withPermissions,
    orderBy: [{ isSystemRole: 'desc' }, { name: 'asc' }],
  });
}

/** A role usable in this company (built-in or its own); null otherwise. */
export function findRoleForTenant(tenantId: string, id: string) {
  return prisma.role.findFirst({
    where: { id, OR: [{ tenantId: null, isSystemRole: true }, { tenantId }] },
    include: withPermissions,
  });
}
export type RoleRow = NonNullable<Prisma.PromiseReturnType<typeof findRoleForTenant>>;

export function permissionIds(keys: readonly string[]) {
  return prisma.permission.findMany({ where: { key: { in: [...keys] } }, select: { id: true } });
}

export async function keyTaken(tenantId: string, key: string) {
  return (
    (await prisma.role.count({
      where: { key, OR: [{ tenantId }, { tenantId: null, isSystemRole: true }] },
    })) > 0
  );
}
