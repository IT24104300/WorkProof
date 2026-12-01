import type { Branch } from '@prisma/client';
import { authorize } from '../../common/policy/authorize';
import type { AuthContext } from '../../types/express';

/**
 * Who may see or change a branch. A member tied to one branch only sees that
 * branch; others get 404 (spec §14 scope rules).
 */
export function canReadBranch(auth: AuthContext, branch: Branch) {
  authorize(auth, {
    permission: 'company.read',
    resource: { tenantId: branch.tenantId, branchId: branch.id },
  });
}

export function canManageBranch(auth: AuthContext, branch: Branch) {
  authorize(auth, {
    permission: 'branch.manage',
    resource: { tenantId: branch.tenantId, branchId: branch.id },
  });
}
