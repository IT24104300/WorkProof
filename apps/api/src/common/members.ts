import { prisma, type TenantTx } from '@workproof/db';
import { isPermission, type Permission } from '@workproof/shared';

/** Pass the open transaction when calling from inside one, so it never waits on itself. */
type Db = TenantTx | typeof prisma;

/**
 * Membership lookups other modules need (memberships are not under RLS, so every
 * query here is scoped by tenant explicitly).
 */

export interface MemberAccess {
  userId: string;
  status: string;
  branchId: string | null;
  permissions: ReadonlySet<Permission>;
}

const withPermissions = {
  role: { include: { permissions: { include: { permission: true } } } },
} as const;

function toAccess(m: {
  userId: string;
  status: string;
  branchId: string | null;
  role: { permissions: { permission: { key: string } }[] };
}): MemberAccess {
  return {
    userId: m.userId,
    status: m.status,
    branchId: m.branchId,
    permissions: new Set(m.role.permissions.map((rp) => rp.permission.key).filter(isPermission)),
  };
}

/** One member's status, branch and permissions in a company, or null if not a member. */
export async function memberAccess(tenantId: string, userId: string) {
  const m = await prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    include: withPermissions,
  });
  return m ? toAccess(m) : null;
}

export async function membersAccess(tenantId: string, userIds: readonly string[], db: Db = prisma) {
  if (userIds.length === 0) return [];
  const rows = await db.membership.findMany({
    where: { tenantId, userId: { in: [...userIds] } },
    include: withPermissions,
  });
  return rows.map(toAccess);
}

/**
 * Active members holding any of the permissions. With a branch, members limited
 * to another branch are left out (members with no branch work across all).
 */
export async function activeMembersWith(
  tenantId: string,
  permissions: readonly Permission[],
  branchId?: string | null,
  db: Db = prisma,
) {
  const rows = await db.membership.findMany({
    where: {
      tenantId,
      status: 'ACTIVE',
      role: { permissions: { some: { permission: { key: { in: [...permissions] } } } } },
      ...(branchId ? { OR: [{ branchId: null }, { branchId }] } : {}),
    },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}

/** Can this member be given field work: active and able to start jobs. */
export function canTakeJobs(m: MemberAccess | null | undefined): m is MemberAccess {
  return !!m && m.status === 'ACTIVE' && m.permissions.has('job.start');
}
