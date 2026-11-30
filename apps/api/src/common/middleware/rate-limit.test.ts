import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../errors/error-handler';
import { MemoryStore, rateLimit } from './rate-limit';
import { requestId } from './request-id';

function appWith(store: MemoryStore, max = 2) {
  const app = express();
  app.use(requestId);
  app.post('/login', rateLimit({ name: 'login', max, windowMs: 60_000, store }), (_req, res) => {
    res.json({ data: { ok: true } });
  });
  app.use(errorHandler);
  return app;
}

describe('rateLimit', () => {
  it('allows requests up to the limit, then returns 429 with Retry-After', async () => {
    const app = appWith(new MemoryStore());
    expect((await request(app).post('/login')).status).toBe(200);
    const second = await request(app).post('/login');
    expect(second.status).toBe(200);
    expect(second.headers['ratelimit-remaining']).toBe('0');

    const blocked = await request(app).post('/login');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('starts a fresh window after it expires', async () => {
    let now = 0;
    const store = new MemoryStore(() => now);
    expect((await store.hit('k', 1000)).count).toBe(1);
    expect((await store.hit('k', 1000)).count).toBe(2);
    now = 1000;
    expect((await store.hit('k', 1000)).count).toBe(1);
  });

  it('counts each key separately', async () => {
    const store = new MemoryStore();
    await store.hit('login:1.1.1.1', 1000);
    expect((await store.hit('login:2.2.2.2', 1000)).count).toBe(1);
  });
});
