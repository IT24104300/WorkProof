import { Writable } from 'node:stream';
import { pino } from 'pino';
import { describe, expect, it } from 'vitest';
import { REDACT_PATHS, maskEmail, maskPhone } from './index';

describe('log masking', () => {
  it('masks emails but keeps the domain for diagnosis', () => {
    expect(maskEmail('nimal.perera@example.com')).toBe('n***@example.com');
    expect(maskEmail('not-an-email')).toBe('***');
  });

  it('keeps only the last four digits of phone numbers', () => {
    expect(maskPhone('+94 77 123 4567')).toBe('***4567');
    expect(maskPhone('123')).toBe('***');
  });
});

describe('log redaction', () => {
  it('never writes passwords, tokens or card data', () => {
    let out = '';
    const sink = new Writable({
      write(chunk, _enc, cb) {
        out += chunk.toString();
        cb();
      },
    });
    const log = pino({ redact: { paths: REDACT_PATHS, censor: '[redacted]' } }, sink);
    log.info({
      body: { password: 'hunter2', refreshToken: 'rt_secret', cardNumber: '4111111111111111' },
      req: { headers: { authorization: 'Bearer abc', cookie: 'sid=xyz' } },
    });
    for (const secret of ['hunter2', 'rt_secret', '4111111111111111', 'Bearer abc', 'sid=xyz']) {
      expect(out).not.toContain(secret);
    }
    expect(out).toContain('[redacted]');
  });
});
