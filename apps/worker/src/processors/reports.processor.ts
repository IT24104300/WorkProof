import type { Processor } from 'bullmq';
import { logger } from '../logger';

/** F13: build report exports (CSV). */
export const reportsProcessor: Processor = async (job) => {
  // Phase 0 placeholder: logs and succeeds. Real handling arrives with the feature.
  logger.info({ queue: 'reports', jobId: job.id, name: job.name }, 'Processed job');
};
