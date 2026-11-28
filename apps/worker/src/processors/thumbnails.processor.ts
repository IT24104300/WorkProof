import type { Processor } from 'bullmq';
import { logger } from '../logger';

/** F10: generate evidence thumbnails. */
export const thumbnailsProcessor: Processor = async (job) => {
  // Phase 0 placeholder: logs and succeeds. Real handling arrives with the feature.
  logger.info({ queue: 'thumbnails', jobId: job.id, name: job.name }, 'Processed job');
};
