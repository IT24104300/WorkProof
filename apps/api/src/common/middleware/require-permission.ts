import type { Permission } from '@workproof/shared';
import type { RequestHandler } from 'express';
import { authorize } from '../policy/authorize';

/**
 * Route guard: allow the request only if the caller's membership grants at least
 * one of the listed permissions. Must run after `authenticate` and `tenantContext`.
 *
 * This is the coarse check. Services still call `authorize()` with the loaded
 * record to check tenant, branch and customer scope and the record's state (spec §14).
 */
export function requirePermission(...anyOf: [Permission, ...Permission[]]): RequestHandler {
  return (req, _res, next) => {
    try {
      authorize(req.auth, { permission: anyOf });
      next();
    } catch (err) {
      next(err);
    }
  };
}
