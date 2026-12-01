import { createHash, randomBytes } from 'node:crypto';

/**
 * Random, URL-safe secrets for session cookies, invitation links and one-time
 * email links. Only `hashToken(token)` is stored, so a database leak does not
 * hand out working links or sessions.
 */
export function newToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
