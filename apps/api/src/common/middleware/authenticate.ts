import type { RequestHandler } from 'express';
import { prisma } from '@workproof/db';
import { readSessionToken } from '../auth/session';
import { AppError } from '../errors/app-error';
import { hashToken } from '../security/tokens';

const SEEN_UPDATE_EVERY_MS = 5 * 60_000;

/**
 * Loads the session from the cookie. Rejects missing, expired or revoked
 * sessions and inactive users. A session waiting for its MFA code is only
 * accepted where `allowMfaPending` is set (the MFA verify endpoint).
 */
export function authenticate(opts: { allowMfaPending?: boolean } = {}): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = readSessionToken(req);
      if (!token) throw AppError.unauthenticated();

      const session = await prisma.session.findUnique({
        where: { tokenHash: hashToken(token) },
        include: { user: true },
      });
      const now = new Date();
      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= now ||
        session.user.status !== 'ACTIVE'
      ) {
        throw AppError.unauthenticated();
      }
      if (session.mfaPending && !opts.allowMfaPending) {
        throw new AppError('UNAUTHENTICATED', 'Enter the code from your authenticator app.');
      }

      if (now.getTime() - session.lastSeenAt.getTime() > SEEN_UPDATE_EVERY_MS) {
        await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
      }

      const u = session.user;
      req.session = {
        id: session.id,
        userId: u.id,
        activeTenantId: session.activeTenantId,
        mfaPending: session.mfaPending,
        user: {
          id: u.id,
          email: u.email,
          name: u.name,
          emailVerifiedAt: u.emailVerifiedAt,
          isPlatformAdmin: u.isPlatformAdmin,
          mfaEnabledAt: u.mfaEnabledAt,
        },
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Sensitive actions need a confirmed email address (spec §14). */
export const requireVerifiedEmail: RequestHandler = (req, _res, next) => {
  if (!req.session) return next(AppError.unauthenticated());
  if (!req.session.user.emailVerifiedAt) {
    return next(
      new AppError('FORBIDDEN', 'Please confirm your email address first. Check your inbox.'),
    );
  }
  next();
};
