import type { Processor } from 'bullmq';
import { logger } from '../logger';

/** F9: send in-app and email notifications. */
export const notificationsProcessor: Processor = async (job) => {
  // Phase 0 placeholder: logs and succeeds. Real handling arrives with the feature.
  logger.info({ queue: 'notifications', jobId: job.id, name: job.name }, 'Processed job');
};
