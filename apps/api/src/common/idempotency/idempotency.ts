import { createHash } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/app-error';
import { logger } from '../logger';
import { logSecurityEvent } from '../logger/security-events';
import type { IdempotencyStore } from './store';

const KEY_FORMAT = /^[A-Za-z0-9_.:-]{8,255}$/;

export interface IdempotencyOptions {
  store: IdempotencyStore;
  /** Reject requests without a key (default true). */
  required?: boolean;
  /** How long a key is remembered. Default 24 hours. */
  ttlMs?: number;
  /**
   * Who the key belongs to. Defaults to the caller's tenant; payment webhooks pass
   * the provider name instead, since they arrive without a session.
   */
  owner?: (req: Request) => string;
}

/**
 * Idempotency keys (spec §13) for sensitive creates and payment callbacks.
 *
 * The client sends `Idempotency-Key: <unique id>` (the web app generates one per
 * form submission). The first request runs normally and its 2xx response is
 * saved; a retry with the same key and body gets the saved response back with
 * `Idempotent-Replayed: true`, so nothing is created twice. The same key with a
 * different body is refused. Failed requests (non-2xx) are forgotten, so the
 * client can simply retry.
 */
export function idempotency(opts: IdempotencyOptions): RequestHandler {
  const { store, required = true, ttlMs = 24 * 60 * 60_000 } = opts;

  return async (req, res, next) => {
    try {
      const key = req.header('idempotency-key');
      if (!key) {
        if (!required) return next();
        throw new AppError('VALIDATION_ERROR', 'This request needs an Idempotency-Key header.', [
          { field: 'Idempotency-Key', issue: 'Required' },
        ]);
      }
      if (!KEY_FORMAT.test(key)) {
        throw new AppError('VALIDATION_ERROR', 'Idempotency-Key is not valid.', [
          { field: 'Idempotency-Key', issue: 'Use 8-255 letters, digits, "_", "-", ".", ":"' },
        ]);
      }

      const owner = opts.owner?.(req) ?? req.auth?.tenantId ?? 'anonymous';
      const path = req.originalUrl.split('?')[0];
      const scope = `${owner}:${req.method}:${path}`;
      const requestHash = createHash('sha256')
        .update(`${req.method}\n${path}\n${JSON.stringify(req.body ?? null)}`)
        .digest('hex');

      const result = await store.begin(scope, key, requestHash, new Date(Date.now() + ttlMs));

      if (result.state === 'completed') {
        res.setHeader('Idempotent-Replayed', 'true');
        res.status(result.statusCode).json(result.body);
        return;
      }
      if (result.state === 'in_progress') {
        throw new AppError(
          'CONFLICT',
          'This request is already being processed. Try again shortly.',
        );
      }
      if (result.state === 'mismatch') {
        logSecurityEvent(req, 'idempotency.key_reused');
        throw new AppError(
          'CONFLICT',
          'This Idempotency-Key was already used for a different request.',
        );
      }

      // New request: save a successful response before sending it; forget failures.
      const send = res.json.bind(res);
      res.json = (body: unknown) => {
        const status = res.statusCode;
        const persist =
          status >= 200 && status < 300
            ? store.complete(scope, key, status, body)
            : store.release(scope, key);
        persist
          .catch((err: unknown) =>
            logger.error({ err, requestId: req.id }, 'Idempotency save failed'),
          )
          .finally(() => send(body));
        return res;
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
