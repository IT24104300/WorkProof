import { withTenant, type Prisma } from '@workproof/db';
import type { ActivityListQuery, TimelineQuery } from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import { recordActivity } from '../../common/events/activity';
import { decodeCursor, toCursorPage } from '../../common/http/pagination';
import type { AuthContext } from '../../types/express';
import { actorIdsOf, toEventDto } from './audit.mapper';
import { CORRECTION_ACTION, assertCompanyWideLog, assertCorrectable } from './audit.policy';
import * as repo from './audit.repository';

type Ctx = { auth: AuthContext; requestId: string };

async function page(
  tenantId: string,
  where: Prisma.ActivityEventWhereInput,
  q: { cursor?: string; limit: number },
) {
  const rows = await withTenant(tenantId, (tx) =>
    repo.listEvents(tx, { tenantId, ...where }, q.limit + 1, decodeCursor(q.cursor)),
  );
  const result = toCursorPage(rows, q.limit);
  const names = await repo.actorNames(actorIdsOf(result.items));
  return { ...result, items: result.items.map((e) => toEventDto(e, names)) };
}

/** GET /activity: the whole company's log, filterable (audit.read, all-branch members). */
export function list(auth: AuthContext, q: ActivityListQuery) {
  assertCompanyWideLog(auth, 'audit.read');
  const where: Prisma.ActivityEventWhereInput = {
    ...(q.entityType ? { entityType: q.entityType } : {}),
    ...(q.entityId ? { entityId: q.entityId } : {}),
    ...(q.actorId ? { actorId: q.actorId } : {}),
    ...(q.action
      ? {
          OR: q.action
            .split(',')
            .map((a) => (a.includes('.') ? { action: a } : { action: { startsWith: `${a}.` } })),
        }
      : {}),
    ...(q.from || q.to
      ? {
          occurredAt: {
            ...(q.from ? { gte: new Date(q.from) } : {}),
            ...(q.to ? { lte: new Date(q.to) } : {}),
          },
        }
      : {}),
  };
  return page(auth.tenantId, where, q);
}

/**
 * One record's timeline. The calling module first checks that the caller may open
 * the record itself (permission and scope), then asks for its history here.
 */
export function timeline(
  auth: AuthContext,
  entity: { type: string; id: string },
  q: TimelineQuery,
) {
  return page(auth.tenantId, { entityType: entity.type, entityId: entity.id }, q);
}

/** GET /activity/:id */
export async function get(auth: AuthContext, id: string) {
  assertCompanyWideLog(auth, 'audit.read');
  const row = await withTenant(auth.tenantId, (tx) => repo.findEvent(tx, id));
  if (!row) throw AppError.notFound('Activity record');
  return toEventDto(row, await repo.actorNames(actorIdsOf([row])));
}

/**
 * POST /activity/:id/corrections (spec §8): history is never edited. A correction
 * is a new record on the same timeline that points at the entry it corrects and
 * says what was wrong; both stay visible.
 */
export async function addCorrection({ auth, requestId }: Ctx, id: string, reason: string) {
  assertCompanyWideLog(auth, 'audit.correct');
  await withTenant(auth.tenantId, async (tx) => {
    const original = await repo.findEvent(tx, id);
    if (!original) throw AppError.notFound('Activity record');
    assertCorrectable(original);
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: original.entityType,
      entityId: original.entityId,
      action: CORRECTION_ACTION,
      reason,
      metadata: { correctedAction: original.action },
      correctsEventId: original.id,
      requestId,
    });
  });
  // The corrected entry, now carrying its correction.
  const row = await withTenant(auth.tenantId, (tx) => repo.findEvent(tx, id));
  return toEventDto(row!, await repo.actorNames(actorIdsOf([row!])));
}
