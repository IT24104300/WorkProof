import type { RequestHandler } from 'express';
import { prisma } from '@workproof/db';
import { isPermission, type Permission } from '@workproof/shared';
import { AppError } from '../errors/app-error';

/**
 * Sets `req.auth` from the session's active tenant (spec §12, §14):
 * the tenant comes from an ACTIVE membership of the signed-in user, never from
 * the request. Permissions come from the membership's role; a branch on the
 * membership limits the member to that branch.
 * Must run after `authenticate()`.
 */
export const tenantContext: RequestHandler = async (req, _res, next) => {
  try {
    const s = req.session;
    if (!s) throw AppError.unauthenticated();
    if (!s.activeTenantId) {
      throw new AppError('FORBIDDEN', 'You are not a member of any company yet.');
    }

    const membership = await prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: s.activeTenantId, userId: s.userId } },
      include: {
        tenant: { select: { status: true } },
        role: { include: { permissions: { include: { permission: true } } } },
      },
    });
    if (!membership || membership.status !== 'ACTIVE') throw AppError.forbidden();
    if (membership.tenant.status !== 'ACTIVE') {
      throw new AppError('FORBIDDEN', 'This company account is not active.');
    }

    const permissions = new Set<Permission>(
      membership.role.permissions.map((rp) => rp.permission.key).filter(isPermission),
    );

    req.auth = {
      userId: s.userId,
      sessionId: s.id,
      tenantId: membership.tenantId,
      membershipId: membership.id,
      roleKey: membership.role.key,
      permissions,
      branchIds: membership.branchId ? [membership.branchId] : null,
      customerId: null, // customer-portal users arrive with F11
    };
    next();
  } catch (err) {
    next(err);
  }
};
