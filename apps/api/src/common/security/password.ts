import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { logger } from '../logger';

/**
 * Passwords (spec §14): Argon2id hashing, a minimum length, a block-list of the
 * most common passwords, and an optional breached-password check.
 * Plain-text passwords are never stored or logged.
 */

// OWASP-recommended Argon2id parameters (19 MiB, 2 iterations).
// Argon2id is the library default.
const ARGON2 = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2);
}

export async function verifyPassword(stored: string | null, password: string): Promise<boolean> {
  // Always do the work, even with no stored hash, so response time does not reveal
  // whether an account exists.
  const target = stored ?? (await dummyHash());
  try {
    const ok = await verify(target, password);
    return ok && stored !== null;
  } catch {
    return false;
  }
}

// A real Argon2id hash of a random string, made once, used when the user does not exist.
let dummy: Promise<string> | undefined;
function dummyHash() {
  dummy ??= hashPassword(randomBytes(16).toString('hex'));
  return dummy;
}

export type PasswordProblem =
  'too_short' | 'too_long' | 'too_common' | 'contains_email' | 'breached';

/** Most-used passwords (top of public breach lists). Kept short; HIBP covers the long tail. */
const COMMON = new Set([
  '123456789012',
  'password1234',
  'password12345',
  'qwertyuiop12',
  '1q2w3e4r5t6y',
  'iloveyou1234',
  'admin1234567',
  'welcome12345',
  'letmein12345',
  'abc123456789',
  'passwordpassword',
  'qwertyqwerty',
  '111111111111',
  '000000000000',
  'workproof123',
  'workproof1234',
]);

export interface PasswordCheckOptions {
  email?: string;
  breachCheck?: 'off' | 'hibp';
}

export async function checkPassword(
  password: string,
  opts: PasswordCheckOptions = {},
): Promise<PasswordProblem | null> {
  if (password.length < 12) return 'too_short';
  if (password.length > 128) return 'too_long';
  const lower = password.toLowerCase();
  if (COMMON.has(lower) || /^(.)\1+$/.test(password)) return 'too_common';
  const local = opts.email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'contains_email';
  if (opts.breachCheck === 'hibp' && (await isBreached(password))) return 'breached';
  return null;
}

/**
 * Have I Been Pwned range API: only the first 5 characters of the SHA-1 hash leave
 * the server (k-anonymity). Fails open: if the service is down, sign-up continues.
 */
async function isBreached(password: string): Promise<boolean> {
  const sha1 = createHash('sha1').update(password).digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'WorkProof-password-check' },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return false;
    const body = await res.text();
    return body.split('\n').some((line) => {
      const [hashSuffix, count] = line.trim().split(':');
      return hashSuffix === suffix && Number(count) > 0;
    });
  } catch (err) {
    logger.warn({ err }, 'Breached-password check unavailable; continuing');
    return false;
  }
}
