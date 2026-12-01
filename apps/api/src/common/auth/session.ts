import type { Request, Response } from 'express';
import { prisma } from '@workproof/db';
import { env } from '../../config/env';
import { hashToken, newToken } from '../security/tokens';

/**
 * Browser sessions (spec §13-14): an opaque random token in a Secure, HttpOnly,
 * SameSite=Lax cookie. The database stores only its SHA-256, so sessions can be
 * listed and revoked, and a database leak does not expose working tokens.
 */
export const SESSION_COOKIE = 'wp_session';

const ttlMs = () => env.SESSION_TTL_DAYS * 24 * 60 * 60_000;

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ttlMs(),
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

export function readSessionToken(req: Request): string | undefined {
  const value: unknown = req.cookies?.[SESSION_COOKIE];
  return typeof value === 'string' && value.length >= 20 && value.length <= 200 ? value : undefined;
}

export async function createSession(
  req: Request,
  userId: string,
  opts: { activeTenantId: string | null; mfaPending: boolean },
) {
  const token = newToken();
  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      activeTenantId: opts.activeTenantId,
      mfaPending: opts.mfaPending,
      userAgent: req.header('user-agent')?.slice(0, 300) ?? null,
      ipAddress: req.ip ?? null,
      expiresAt: new Date(Date.now() + ttlMs()),
    },
  });
  return { token, session };
}

/** Replace the session's token (refresh, sign-in step-up). The old token stops working at once. */
export async function rotateSession(sessionId: string, data: { mfaPending?: boolean } = {}) {
  const token = newToken();
  await prisma.session.update({
    where: { id: sessionId },
    data: { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs()), ...data },
  });
  return token;
}

export async function revokeSession(sessionId: string) {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Sign the user out everywhere (password reset, suspension, suspected compromise). */
export async function revokeAllSessions(userId: string) {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
