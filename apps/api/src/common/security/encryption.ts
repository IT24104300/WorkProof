import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM for small secrets kept in the database (e.g. MFA seeds), so a
 * database copy alone is not enough to use them (spec §14: no plain-text secrets).
 * The key is derived from SESSION_SECRET with HKDF and a purpose label.
 * Format: base64url(iv).base64url(tag).base64url(ciphertext)
 */
export function makeCipher(secret: string, purpose: string) {
  const key = Buffer.from(hkdfSync('sha256', secret, 'workproof', purpose, 32));

  return {
    encrypt(plain: string): string {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
      return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
    },
    decrypt(sealed: string): string {
      const [iv, tag, data] = sealed.split('.').map((p) => Buffer.from(p, 'base64url'));
      if (!iv || !tag || !data) throw new Error('Malformed encrypted value');
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    },
  };
}
