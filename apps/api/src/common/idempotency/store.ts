import { Prisma, prisma } from '@workproof/db';

export type BeginResult =
  | { state: 'new' }
  | { state: 'in_progress' }
  | { state: 'mismatch' }
  | { state: 'completed'; statusCode: number; body: unknown };

export interface IdempotencyStore {
  /** Claim the key, or report what already happened with it. */
  begin(scope: string, key: string, requestHash: string, expiresAt: Date): Promise<BeginResult>;
  /** Save the response so retries replay it. */
  complete(scope: string, key: string, statusCode: number, body: unknown): Promise<void>;
  /** Forget the key (the request failed), so the client may retry. */
  release(scope: string, key: string): Promise<void>;
}

/** Postgres store: safe across API instances, because the (scope, key) unique index decides who wins. */
export class PrismaIdempotencyStore implements IdempotencyStore {
  async begin(
    scope: string,
    key: string,
    requestHash: string,
    expiresAt: Date,
  ): Promise<BeginResult> {
    try {
      await prisma.idempotencyKey.create({ data: { scope, key, requestHash, expiresAt } });
      return { state: 'new' } as const;
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }

    const existing = await prisma.idempotencyKey.findUnique({
      where: { scope_key: { scope, key } },
    });
    if (!existing) return this.begin(scope, key, requestHash, expiresAt); // released meanwhile
    if (existing.expiresAt <= new Date()) {
      await prisma.idempotencyKey.deleteMany({ where: { id: existing.id } });
      return this.begin(scope, key, requestHash, expiresAt);
    }
    if (existing.requestHash !== requestHash) return { state: 'mismatch' } as const;
    if (existing.statusCode === null) return { state: 'in_progress' } as const;
    return {
      state: 'completed',
      statusCode: existing.statusCode,
      body: existing.responseBody,
    } as const;
  }

  async complete(scope: string, key: string, statusCode: number, body: unknown) {
    await prisma.idempotencyKey.update({
      where: { scope_key: { scope, key } },
      data: {
        statusCode,
        responseBody: (body ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });
  }

  async release(scope: string, key: string) {
    await prisma.idempotencyKey.deleteMany({ where: { scope, key } });
  }
}

/** In-memory store for unit tests. */
export class MemoryIdempotencyStore implements IdempotencyStore {
  readonly rows = new Map<
    string,
    { requestHash: string; statusCode: number | null; body: unknown; expiresAt: Date }
  >();

  async begin(
    scope: string,
    key: string,
    requestHash: string,
    expiresAt: Date,
  ): Promise<BeginResult> {
    const id = `${scope}|${key}`;
    const row = this.rows.get(id);
    if (!row || row.expiresAt <= new Date()) {
      this.rows.set(id, { requestHash, statusCode: null, body: null, expiresAt });
      return { state: 'new' } as const;
    }
    if (row.requestHash !== requestHash) return { state: 'mismatch' } as const;
    if (row.statusCode === null) return { state: 'in_progress' } as const;
    return { state: 'completed', statusCode: row.statusCode, body: row.body } as const;
  }

  async complete(scope: string, key: string, statusCode: number, body: unknown) {
    const row = this.rows.get(`${scope}|${key}`);
    if (row) Object.assign(row, { statusCode, body });
  }

  async release(scope: string, key: string) {
    this.rows.delete(`${scope}|${key}`);
  }
}
