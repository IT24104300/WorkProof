import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../errors/error-handler';
import { requestId } from '../middleware/request-id';
import { idempotency } from './idempotency';
import { MemoryIdempotencyStore } from './store';

function makeApp() {
  const store = new MemoryIdempotencyStore();
  let created = 0;
  let failNext = false;
  const app = express();
  app.use(requestId);
  app.use(express.json());
  app.post('/payments', idempotency({ store }), (req, res) => {
    if (failNext) {
      failNext = false;
      res.status(503).json({ error: { code: 'INTERNAL_ERROR' } });
      return;
    }
    created += 1;
    res.status(201).json({ data: { id: `pay_${created}`, amount: req.body.amount } });
  });
  app.use(errorHandler);
  return {
    app,
    store,
    created: () => created,
    failOnce: () => {
      failNext = true;
    },
  };
}

const KEY = 'key_0123456789';

describe('idempotency', () => {
  it('requires a well-formed key', async () => {
    const { app } = makeApp();
    const missing = await request(app).post('/payments').send({ amount: '10.00' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.details[0].field).toBe('Idempotency-Key');
    const bad = await request(app).post('/payments').set('Idempotency-Key', 'x').send({});
    expect(bad.status).toBe(400);
  });

  it('replays the first response instead of creating twice', async () => {
    const t = makeApp();
    const first = await request(t.app)
      .post('/payments')
      .set('Idempotency-Key', KEY)
      .send({ amount: '10.00' });
    const retry = await request(t.app)
      .post('/payments')
      .set('Idempotency-Key', KEY)
      .send({ amount: '10.00' });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(t.created()).toBe(1);
  });

  it('refuses the same key with a different body', async () => {
    const { app } = makeApp();
    await request(app).post('/payments').set('Idempotency-Key', KEY).send({ amount: '10.00' });
    const reused = await request(app)
      .post('/payments')
      .set('Idempotency-Key', KEY)
      .send({ amount: '99.00' });
    expect(reused.status).toBe(409);
    expect(reused.body.error.code).toBe('CONFLICT');
  });

  it('forgets failed requests so the client can retry', async () => {
    const t = makeApp();
    t.failOnce();
    const failed = await request(t.app)
      .post('/payments')
      .set('Idempotency-Key', KEY)
      .send({ amount: '10.00' });
    expect(failed.status).toBe(503);
    const retry = await request(t.app)
      .post('/payments')
      .set('Idempotency-Key', KEY)
      .send({ amount: '10.00' });
    expect(retry.status).toBe(201);
    expect(retry.headers['idempotent-replayed']).toBeUndefined();
    expect(t.created()).toBe(1);
  });

  it('keeps keys separate per tenant', async () => {
    const store = new MemoryIdempotencyStore();
    await store.begin('tenant-a:POST:/payments', KEY, 'h', new Date(Date.now() + 1000));
    expect(
      (await store.begin('tenant-b:POST:/payments', KEY, 'h', new Date(Date.now() + 1000))).state,
    ).toBe('new');
  });
});
