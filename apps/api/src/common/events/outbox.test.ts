import type { TenantTx } from '@workproof/db';
import { describe, expect, it, vi } from 'vitest';
import { publish } from './event-bus';

function fakeTx() {
  const createMany = vi.fn().mockResolvedValue({ count: 0 });
  return { tx: { outboxEvent: { createMany } } as unknown as TenantTx, createMany };
}

describe('publish (transactional outbox)', () => {
  it('writes events into the outbox in the caller’s transaction', async () => {
    const { tx, createMany } = fakeTx();
    await publish(tx, {
      type: 'job.submitted',
      tenantId: 't1',
      payload: { jobId: 'j1' },
      requestId: 'req_1',
    });
    expect(createMany).toHaveBeenCalledWith({
      data: [
        {
          tenantId: 't1',
          eventType: 'job.submitted',
          payload: { jobId: 'j1', requestId: 'req_1' },
        },
      ],
    });
  });

  it('does nothing for an empty list', async () => {
    const { tx, createMany } = fakeTx();
    await publish(tx, []);
    expect(createMany).not.toHaveBeenCalled();
  });
});
