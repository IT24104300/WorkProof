import type { Processor } from 'bullmq';
import { logger } from '../logger';

/** F4: deliver outbox events written in the same transaction as the change. */
export const outboxProcessor: Processor = async (job) => {
  // Phase 0 placeholder: logs and succeeds. Real handling arrives with the feature.
  logger.info({ queue: 'outbox', jobId: job.id, name: job.name }, 'Processed job');
};
