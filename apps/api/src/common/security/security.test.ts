import { describe, expect, it } from 'vitest';
import { makeCipher } from './encryption';
import { checkPassword, hashPassword, verifyPassword } from './password';
import { hashToken, newToken } from './tokens';
import { generateTotpSecret, otpauthUri, totpCode, verifyTotp } from './totp';

describe('passwords', () => {
  it('hashes with Argon2id and verifies', async () => {
    const stored = await hashPassword('correct horse battery');
    expect(stored).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(stored, 'correct horse battery')).toBe(true);
    expect(await verifyPassword(stored, 'wrong password!!')).toBe(false);
  });

  it('never verifies when there is no stored hash', async () => {
    expect(await verifyPassword(null, 'anything at all')).toBe(false);
  });

  it('applies the password rules', async () => {
    expect(await checkPassword('short1')).toBe('too_short');
    expect(await checkPassword('password1234')).toBe('too_common');
    expect(await checkPassword('aaaaaaaaaaaaaa')).toBe('too_common');
    expect(await checkPassword('nimal-perera-2026', { email: 'nimal@example.com' })).toBe(
      'contains_email',
    );
    expect(await checkPassword('tea plantation sunrise')).toBeNull();
  });
});

describe('tokens', () => {
  it('are random and only their hash is stored', () => {
    const a = newToken();
    expect(a).not.toBe(newToken());
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
  });
});

describe('encryption', () => {
  it('round-trips and detects tampering', () => {
    const c = makeCipher('x'.repeat(40), 'mfa');
    const sealed = c.encrypt('JBSWY3DPEHPK3PXP');
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP');
    expect(c.decrypt(sealed)).toBe('JBSWY3DPEHPK3PXP');
    const [iv, tag, data] = sealed.split('.');
    expect(() => c.decrypt([iv, tag, `${data}A`].join('.'))).toThrow();
    expect(() => makeCipher('y'.repeat(40), 'mfa').decrypt(sealed)).toThrow();
  });
});

describe('TOTP (RFC 6238)', () => {
  // RFC 6238 appendix B test secret "12345678901234567890" in base32.
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('matches the RFC 6238 SHA-1 test vectors (last 6 digits)', () => {
    expect(totpCode(rfcSecret, 59_000)).toBe('287082');
    expect(totpCode(rfcSecret, 1_111_111_109_000)).toBe('081804');
    expect(totpCode(rfcSecret, 1_234_567_890_000)).toBe('005924');
  });

  it('accepts the current code and one step of clock drift only', () => {
    const secret = generateTotpSecret();
    const now = 1_800_000_000_000;
    expect(verifyTotp(secret, totpCode(secret, now), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now - 90_000), now)).toBe(false);
    expect(verifyTotp(secret, 'abcdef', now)).toBe(false);
  });

  it('builds an authenticator link', () => {
    expect(otpauthUri('ABC', 'owner@example.com')).toBe(
      'otpauth://totp/WorkProof%3Aowner%40example.com?secret=ABC&issuer=WorkProof&algorithm=SHA1&digits=6&period=30',
    );
  });
});
