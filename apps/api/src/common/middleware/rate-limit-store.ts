import { Redis } from 'ioredis';
import { env } from '../../config/env';
import { MemoryStore, RedisStore, type RateLimitStore } from './rate-limit';

/**
 * One shared counter store for the whole API. Use RATE_LIMIT_STORE=redis when
 * more than one API instance runs, so the limits hold across all of them.
 */
export const rateLimitStore: RateLimitStore =
  env.RATE_LIMIT_STORE === 'redis'
    ? new RedisStore(new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false }))
    : new MemoryStore();

/** A limit from RATE_LIMITS, scaled by RATE_LIMIT_SCALE (1 in production). */
export function limit<T extends { max: number; windowMs: number }>(l: T): T {
  return { ...l, max: l.max * env.RATE_LIMIT_SCALE };
}
