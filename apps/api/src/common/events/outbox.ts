import type { Prisma, TenantTx } from '@workproof/db';

/** A fact that already happened, named resource.verb in the past tense (e.g. job.submitted). */
export interface DomainEvent {
  type: string;
  /** null only for platform-level events. */
  tenantId: string | null;
  payload: Prisma.InputJsonObject;
  /** Ties the event to the HTTP request that caused it, for tracing. */
  requestId?: string;
}

/**
 * Transactional outbox (spec §11): write the event in the SAME transaction as the
 * change. If the transaction rolls back, the event disappears with it; if it
 * commits, the worker's outbox processor delivers it afterwards (notifications,
 * reports, webhooks). Never call email/queues directly from a service.
 */
export async function writeOutbox(tx: TenantTx, events: DomainEvent | DomainEvent[]) {
  const list = Array.isArray(events) ? events : [events];
  if (list.length === 0) return;
  await tx.outboxEvent.createMany({
    data: list.map((e) => ({
      tenantId: e.tenantId,
      eventType: e.type,
      payload: e.requestId ? { ...e.payload, requestId: e.requestId } : e.payload,
    })),
  });
}
