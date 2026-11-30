import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../errors/error-handler';
import { requestId } from './request-id';
import { validate } from './validate';

const app = express();
app.use(requestId);
app.use(express.json());
app.post(
  '/jobs',
  validate({
    body: z
      .object({
        title: z.string().min(1),
        scheduledStart: z.iso.datetime(),
        scheduledEnd: z.iso.datetime(),
      })
      .refine((b) => b.scheduledEnd > b.scheduledStart, {
        path: ['scheduledEnd'],
        message: 'Must be after start',
      }),
  }),
  (req, res) => {
    res.status(201).json({ data: req.valid?.body });
  },
);
app.use(errorHandler);

describe('validate (spec §13 error shape)', () => {
  it('passes parsed input through', async () => {
    const body = {
      title: 'Deep clean',
      scheduledStart: '2026-12-01T09:00:00Z',
      scheduledEnd: '2026-12-01T11:00:00Z',
    };
    const res = await request(app).post('/jobs').send(body);
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual(body);
  });

  it('returns field-level details in the standard error shape', async () => {
    const res = await request(app).post('/jobs').send({
      title: 'Deep clean',
      scheduledStart: '2026-12-01T11:00:00Z',
      scheduledEnd: '2026-12-01T09:00:00Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields.',
      details: [{ field: 'scheduledEnd', issue: 'Must be after start' }],
      requestId: expect.stringMatching(/^req_/),
    });
  });

  it('names every missing field', async () => {
    const res = await request(app).post('/jobs').send({});
    const fields = res.body.error.details.map((d: { field: string }) => d.field).sort();
    expect(fields).toEqual(['scheduledEnd', 'scheduledStart', 'title']);
  });
});
