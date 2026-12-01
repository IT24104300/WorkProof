import { prisma, type Prisma } from '@workproof/db';

/** Members are rows in `memberships` (one per user per company). Not under RLS: always filter by tenant here. */

export const memberInclude = {
  user: true,
  role: { include: { permissions: { include: { permission: true } } } },
  branch: { select: { id: true, name: true } },
} as const;

export function listMembers(
  tenantId: string,
  opts: {
    status?: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
    q?: string;
    branchIds: readonly string[] | null;
    take: number;
    cursor?: string;
  },
) {
  const where: Prisma.MembershipWhereInput = {
    tenantId,
    ...(opts.status ? { status: opts.status } : { status: { not: 'INVITED' } }),
    ...(opts.branchIds ? { branchId: { in: [...opts.branchIds] } } : {}),
    ...(opts.q
      ? {
          user: {
            OR: [
              { name: { contains: opts.q, mode: 'insensitive' } },
              { email: { contains: opts.q, mode: 'insensitive' } },
            ],
          },
        }
      : {}),
  };
  return prisma.membership.findMany({
    where,
    include: memberInclude,
    orderBy: [{ user: { name: 'asc' } }, { id: 'asc' }],
    take: opts.take,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
}

export function findMember(tenantId: string, userId: string) {
  return prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    include: memberInclude,
  });
}
export type MemberRow = NonNullable<Prisma.PromiseReturnType<typeof findMember>>;

export function countActiveOwners(tenantId: string) {
  return prisma.membership.count({
    where: { tenantId, status: 'ACTIVE', role: { key: 'owner', isSystemRole: true } },
  });
}

export function listOpenInvitations(tenantId: string) {
  return prisma.invitation.findMany({
    where: { tenantId, acceptedAt: null, revokedAt: null },
    include: { role: { select: { id: true, key: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
}

export function findInvitation(tenantId: string, id: string) {
  return prisma.invitation.findFirst({
    where: { id, tenantId },
    include: { role: { select: { id: true, key: true, name: true } } },
  });
}
export type InvitationRow = NonNullable<Prisma.PromiseReturnType<typeof findInvitation>>;
