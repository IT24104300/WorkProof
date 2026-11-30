import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../errors/error-handler';
import { csrfOriginCheck } from './csrf';
import { requestId } from './request-id';

const app = express();
app.use(requestId);
app.use(csrfOriginCheck(['http://localhost:3000']));
app.all('/thing', (_req, res) => {
  res.json({ data: { ok: true } });
});
app.use(errorHandler);

describe('csrfOriginCheck', () => {
  it('allows cookie requests from our own origin', async () => {
    const res = await request(app)
      .post('/thing')
      .set('Cookie', 'sid=1')
      .set('Origin', 'http://localhost:3000');
    expect(res.status).toBe(200);
  });

  it('blocks cookie requests from another site', async () => {
    const res = await request(app)
      .post('/thing')
      .set('Cookie', 'sid=1')
      .set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('blocks cookie requests with no origin information', async () => {
    const res = await request(app).delete('/thing').set('Cookie', 'sid=1');
    expect(res.status).toBe(403);
  });

  it('falls back to the Referer header', async () => {
    const res = await request(app)
      .patch('/thing')
      .set('Cookie', 'sid=1')
      .set('Referer', 'http://localhost:3000/app/jobs');
    expect(res.status).toBe(200);
  });

  it('ignores safe methods and cookie-less requests (e.g. webhooks)', async () => {
    expect((await request(app).get('/thing').set('Cookie', 'sid=1')).status).toBe(200);
    expect((await request(app).post('/thing').set('Origin', 'https://psp.example')).status).toBe(
      200,
    );
  });
});
