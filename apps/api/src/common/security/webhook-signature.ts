import { createHmac, timingSafeEqual } from 'node:crypto';

export interface VerifyWebhookOptions {
  /** The exact raw request body bytes. Never re-serialise parsed JSON. */
  rawBody: Buffer | string;
  /** Hex HMAC-SHA256 sent by the provider. */
  signature: string | undefined;
  /** Unix seconds the provider signed at. */
  timestamp: string | undefined;
  secret: string;
  /** Reject events older than this, to stop replays (spec §19). Default 5 minutes. */
  toleranceSeconds?: number;
  now?: () => number;
}

export type WebhookCheck = { ok: true } | { ok: false; reason: 'missing' | 'stale' | 'mismatch' };

/**
 * Verifies a signed webhook: HMAC-SHA256 over `${timestamp}.${rawBody}`, compared
 * in constant time, with a timestamp window against replays. Each payment or
 * messaging adapter maps its provider's header format onto this. Idempotency
 * (processing each event id once) is handled separately by the caller.
 */
export function verifyWebhookSignature(opts: VerifyWebhookOptions): WebhookCheck {
  const { signature, timestamp, secret } = opts;
  if (!signature || !timestamp || !/^\d+$/.test(timestamp)) return { ok: false, reason: 'missing' };

  const nowSeconds = Math.floor((opts.now?.() ?? Date.now()) / 1000);
  if (Math.abs(nowSeconds - Number(timestamp)) > (opts.toleranceSeconds ?? 300)) {
    return { ok: false, reason: 'stale' };
  }

  const expected = signWebhook(opts.rawBody, timestamp, secret);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'mismatch' };
  return { ok: true };
}

/** The signature a sender would produce; used by tests and by our own outgoing webhooks. */
export function signWebhook(rawBody: Buffer | string, timestamp: string, secret: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}
