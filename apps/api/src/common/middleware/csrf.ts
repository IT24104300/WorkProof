import type { RequestHandler } from 'express';
import { AppError } from '../errors/app-error';
import { logSecurityEvent } from '../logger/security-events';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection for cookie-authenticated requests (spec §19).
 *
 * Browsers always send an Origin header on cross-site POST/PUT/PATCH/DELETE. A
 * state-changing request that carries cookies must come from one of our own
 * origins; anything else is rejected. Together with SameSite=Lax session cookies
 * this blocks cross-site form posts and fetches.
 *
 * Requests without cookies (provider webhooks, token-authenticated clients) are
 * not exposed to CSRF and are left to their own checks (signatures, tokens).
 */
export function csrfOriginCheck(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins.map((o) => new URL(o).origin));

  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const hasCookies = Boolean(req.headers.cookie);
    if (!hasCookies) return next();

    const source = req.header('origin') ?? originOf(req.header('referer'));
    if (source && allowed.has(source)) return next();

    logSecurityEvent(req, 'csrf.rejected', { origin: source ?? null });
    next(new AppError('FORBIDDEN', 'This request was blocked for your security.'));
  };
}

function originOf(url: string | undefined) {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}
