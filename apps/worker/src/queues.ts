import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

/** Queue names. The API enqueues onto these; the worker processes them. */
export const QUEUES = {
  notifications: 'notifications',
  thumbnails: 'thumbnails',
  reports: 'reports',
  outbox: 'outbox',
  webhooks: 'webhooks',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export function createConnection() {
  // BullMQ workers need maxRetriesPerRequest: null so blocking commands are not cut off.
  return new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
  });
}

export function createQueue(name: QueueName, connection = createConnection()) {
  return new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: 1_000,
      removeOnFail: 5_000,
    },
  });
}
