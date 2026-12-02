import type { EventRow } from './audit.repository';

export interface ActorDto {
  id: string;
  name: string | null;
}

/** One entry in an activity timeline (spec Appendix C shape, plus before/after and reason). */
export interface ActivityEventDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  /** null = done automatically by the system. */
  actor: ActorDto | null;
  source: string;
  reason: string | null;
  requestId: string | null;
  /** Redacted when recorded. Personal data is recorded by field name only. */
  before: unknown;
  after: unknown;
  metadata: unknown;
  /** Set when this record is itself a correction of an earlier one. */
  correctsEventId: string | null;
  /** Corrections later recorded against this event, oldest first. */
  corrections: { id: string; reason: string | null; occurredAt: string; actor: ActorDto | null }[];
}

const actor = (id: string | null, names: Map<string, string>): ActorDto | null =>
  id ? { id, name: names.get(id) ?? null } : null;

export function toEventDto(e: EventRow, names: Map<string, string>): ActivityEventDto {
  return {
    id: e.id,
    action: e.action,
    entityType: e.entityType,
    entityId: e.entityId,
    occurredAt: e.occurredAt.toISOString(),
    actor: actor(e.actorId, names),
    source: e.source,
    reason: e.reason,
    requestId: e.requestId,
    before: e.beforeJson ?? null,
    after: e.afterJson ?? null,
    metadata: e.metadata ?? null,
    correctsEventId: e.correctsEventId,
    corrections: e.corrections.map((c) => ({
      id: c.id,
      reason: c.reason,
      occurredAt: c.occurredAt.toISOString(),
      actor: actor(c.actorId, names),
    })),
  };
}

/** Every actor id a page of events mentions, for one name lookup. */
export function actorIdsOf(rows: EventRow[]) {
  return rows.flatMap((e) => [
    ...(e.actorId ? [e.actorId] : []),
    ...e.corrections.flatMap((c) => (c.actorId ? [c.actorId] : [])),
  ]);
}
