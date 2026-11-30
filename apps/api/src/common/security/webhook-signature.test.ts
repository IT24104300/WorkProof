import { describe, expect, it } from 'vitest';
import { signWebhook, verifyWebhookSignature } from './webhook-signature';

const secret = 'whsec_test';
const body = '{"event":"payment.succeeded","id":"evt_1"}';
const now = 1_800_000_000_000;
const ts = String(now / 1000);

describe('verifyWebhookSignature', () => {
  it('accepts a correctly signed, fresh event', () => {
    const signature = signWebhook(body, ts, secret);
    expect(
      verifyWebhookSignature({ rawBody: body, signature, timestamp: ts, secret, now: () => now }),
    ).toEqual({ ok: true });
  });

  it('rejects a tampered body', () => {
    const signature = signWebhook(body, ts, secret);
    const tampered = body.replace('evt_1', 'evt_2');
    expect(
      verifyWebhookSignature({
        rawBody: tampered,
        signature,
        timestamp: ts,
        secret,
        now: () => now,
      }).ok,
    ).toBe(false);
  });

  it('rejects the wrong secret and malformed signatures', () => {
    const signature = signWebhook(body, ts, 'other');
    for (const sig of [signature, 'zz', '']) {
      expect(
        verifyWebhookSignature({
          rawBody: body,
          signature: sig,
          timestamp: ts,
          secret,
          now: () => now,
        }).ok,
      ).toBe(false);
    }
  });

  it('rejects replays outside the time window', () => {
    const old = String(now / 1000 - 3600);
    const signature = signWebhook(body, old, secret);
    expect(
      verifyWebhookSignature({ rawBody: body, signature, timestamp: old, secret, now: () => now }),
    ).toEqual({ ok: false, reason: 'stale' });
  });

  it('rejects missing headers', () => {
    expect(
      verifyWebhookSignature({ rawBody: body, signature: undefined, timestamp: ts, secret }),
    ).toEqual({ ok: false, reason: 'missing' });
  });
});
