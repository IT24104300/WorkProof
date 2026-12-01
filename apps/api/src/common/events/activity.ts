import type { Prisma, TenantTx } from '@workproof/db';

export interface ActivityInput {
  tenantId: string;
  actorId: string | null;
  /** e.g. "tenant", "branch", "user" */
  entityType: string;
  entityId: string;
  /** resource.verb in the past tense, e.g. "branch.created" */
  action: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  requestId?: string;
}

/**
 * Audit trail (spec F4, §13 "record actor/time on every write"). Call inside the
 * same transaction as the change, so the record exists exactly when the change does.
 * The activity_events table is append-only (RLS + privileges).
 */
export async function recordActivity(tx: TenantTx, a: ActivityInput) {
  await tx.activityEvent.create({
    data: {
      tenantId: a.tenantId,
      actorId: a.actorId,
      entityType: a.entityType,
      entityId: a.entityId,
      action: a.action,
      beforeJson: a.before,
      afterJson: a.after,
      requestId: a.requestId,
    },
  });
}
