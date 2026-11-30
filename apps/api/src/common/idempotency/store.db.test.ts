import { randomUUID } from 'node:crypto';
import { prisma } from '@workproof/db';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaIdempotencyStore } from './store';

/** Runs against Postgres in CI (DB_TESTS=1), as the restricted app role. */
describe.skipIf(process.env.DB_TESTS !== '1')('PrismaIdempotencyStore (Postgres)', () => {
  const store = new PrismaIdempotencyStore();
  const scope = `test-${randomUUID()}:POST:/api/v1/payments`;
  const later = () => new Date(Date.now() + 60_000);

  afterAll(async () => {
    await prisma.idempotencyKey.deleteMany({ where: { scope } });
    await prisma.$disconnect();
  });

  it('lets exactly one of two concurrent requests claim a key', async () => {
    const results = await Promise.all([
      store.begin(scope, 'race-key-1', 'h1', later()),
      store.begin(scope, 'race-key-1', 'h1', later()),
    ]);
    expect(results.map((r) => r.state).sort()).toEqual(['in_progress', 'new']);
  });

  it('replays a completed response and refuses a different body', async () => {
    await store.begin(scope, 'done-key-1', 'h1', later());
    await store.complete(scope, 'done-key-1', 201, { data: { id: 'pay_1' } });
    expect(await store.begin(scope, 'done-key-1', 'h1', later())).toEqual({
      state: 'completed',
      statusCode: 201,
      body: { data: { id: 'pay_1' } },
    });
    expect((await store.begin(scope, 'done-key-1', 'h2', later())).state).toBe('mismatch');
  });

  it('frees released and expired keys', async () => {
    await store.begin(scope, 'free-key-1', 'h1', later());
    await store.release(scope, 'free-key-1');
    expect((await store.begin(scope, 'free-key-1', 'h1', later())).state).toBe('new');

    await store.begin(scope, 'old-key-1', 'h1', new Date(Date.now() - 1000));
    expect((await store.begin(scope, 'old-key-1', 'h1', later())).state).toBe('new');
  });
});
