import { prisma, type Prisma, type TenantTx } from '@workproof/db';

/** Every timeline query also brings back the corrections recorded against each event. */
export const eventInclude = {
  corrections: {
    orderBy: { occurredAt: 'asc' },
    select: { id: true, actorId: true, reason: true, occurredAt: true },
  },
} satisfies Prisma.ActivityEventInclude;

export type EventRow = Prisma.ActivityEventGetPayload<{ include: typeof eventInclude }>;

/** Newest first. `take` is limit + 1 so the caller can tell whether there is a next page. */
export function listEvents(
  tx: TenantTx,
  where: Prisma.ActivityEventWhereInput,
  take: number,
  cursorId?: string,
) {
  return tx.activityEvent.findMany({
    where,
    orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
    take,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    include: eventInclude,
  });
}

export function findEvent(tx: TenantTx, id: string) {
  return tx.activityEvent.findUnique({ where: { id }, include: eventInclude });
}

/** Display names for the people in a page of events (users are not tenant-scoped rows). */
export async function actorNames(ids: Iterable<string>) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map<string, string>();
  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name]));
}
