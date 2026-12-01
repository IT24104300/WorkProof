/**
 * Sign-in safety rules (spec §14, §19 account takeover).
 * Rate limits per IP live on the routes; this is the per-account lock.
 */
export const LOCKOUT = {
  /** Failed passwords in a row before the account locks. */
  maxFailures: 10,
  lockMinutes: 15,
};

export function lockUntilAfterFailure(failuresSoFar: number, now = Date.now()): Date | null {
  return failuresSoFar + 1 >= LOCKOUT.maxFailures
    ? new Date(now + LOCKOUT.lockMinutes * 60_000)
    : null;
}

export function isLocked(lockedUntil: Date | null, now = new Date()): boolean {
  return lockedUntil !== null && lockedUntil > now;
}

export const LINK_TTL = {
  emailVerification: 48 * 60 * 60_000,
  passwordReset: 60 * 60_000,
};
