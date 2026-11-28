import type { Permission } from '@workproof/shared';
import type { RequestHandler } from 'express';
import { AppError } from '../errors/app-error';

/**
 * Allow the request only if the caller's membership grants every listed permission.
 * Must run after `authenticate` and `tenantContext`.
 */
export function requirePermission(...needed: Permission[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) return next(AppError.unauthenticated());
    const missing = needed.some((p) => !req.auth!.permissions.has(p));
    next(missing ? AppError.forbidden() : undefined);
  };
}
