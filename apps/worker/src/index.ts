import { Worker, type Processor } from 'bullmq';
import { logger } from './logger';
import { notificationsProcessor } from './processors/notifications.processor';
import { outboxProcessor } from './processors/outbox.processor';
import { reportsProcessor } from './processors/reports.processor';
import { thumbnailsProcessor } from './processors/thumbnails.processor';
import { webhooksProcessor } from './processors/webhooks.processor';
import { QUEUES, createConnection, type QueueName } from './queues';

const processors: Record<QueueName, Processor> = {
  [QUEUES.notifications]: notificationsProcessor,
  [QUEUES.thumbnails]: thumbnailsProcessor,
  [QUEUES.reports]: reportsProcessor,
  [QUEUES.outbox]: outboxProcessor,
  [QUEUES.webhooks]: webhooksProcessor,
};

const connection = createConnection();
connection.on('error', (err) => logger.error({ err: err.message }, 'Redis connection error'));

const workers = Object.entries(processors).map(([name, processor]) => {
  const worker = new Worker(name, processor, { connection, concurrency: 5 });
  worker.on('failed', (job, err) =>
    logger.error({ queue: name, jobId: job?.id, err: err.message }, 'Job failed'),
  );
  return worker;
});

logger.info({ queues: Object.keys(processors) }, 'Worker started');

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down worker');
  await Promise.all(workers.map((w) => w.close()));
  await connection.quit();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
