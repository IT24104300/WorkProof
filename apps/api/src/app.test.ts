import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

const app = createApp();

describe('api app', () => {
  it('GET /api/v1/health returns the standard success shape', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.meta.requestId).toMatch(/^req_/);
    expect(res.headers['x-request-id']).toBe(res.body.meta.requestId);
  });

  it('reuses a well-formed incoming request id', async () => {
    const res = await request(app).get('/api/v1/health').set('X-Request-Id', 'abc12345-test');
    expect(res.body.meta.requestId).toBe('abc12345-test');
  });

  it('unknown routes return the standard error shape', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', requestId: expect.any(String) });
  });

  it('malformed JSON is a validation error, not a 500', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
