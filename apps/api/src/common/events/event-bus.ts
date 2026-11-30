import type { TenantTx } from '@workproof/db';
import { writeOutbox, type DomainEvent } from './outbox';

export type { DomainEvent } from './outbox';

/**
 * How services publish domain events (spec §11 architecture rules):
 *
 *   await withTenant(auth.tenantId, async (tx) => {
 *     const job = await jobsRepository.submit(tx, ...);
 *     await recordActivity(tx, ...);                         // F4 audit trail
 *     await publish(tx, { type: 'job.submitted', tenantId, payload: { jobId } });
 *     return job;
 *   });
 *
 * Events are delivered only after the transaction commits, by the worker's
 * outbox processor, so a failed request never sends a notification.
 */
export function publish(tx: TenantTx, event: DomainEvent | DomainEvent[]) {
  return writeOutbox(tx, event);
}
