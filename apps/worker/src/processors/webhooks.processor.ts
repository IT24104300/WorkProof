import type { Processor } from 'bullmq';
import { logger } from '../logger';

/** F12/F14: process inbound payment and integration webhooks (idempotent). */
export const webhooksProcessor: Processor = async (job) => {
  // Phase 0 placeholder: logs and succeeds. Real handling arrives with the feature.
  logger.info({ queue: 'webhooks', jobId: job.id, name: job.name }, 'Processed job');
};
