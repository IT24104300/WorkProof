import { TENANT_PERMISSIONS, type Permission } from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import type { AuthContext } from '../../types/express';

/**
 * "Roles may be customised by a company administrator within safe limits" (spec §3)
 * and least privilege against insider misuse (spec §19):
 *
 * 1. Built-in (system) roles are fixed; companies add their own roles beside them.
 * 2. Custom roles can only hold company permissions, never platform ones.
 * 3. Nobody can create, change or hand out a role with permissions they do not
 *    hold themselves (no privilege escalation).
 * 4. Only an owner can make someone else an owner.
 */
export const OWNER_ROLE_KEY = 'owner';

export function assertTenantPermissions(permissions: readonly string[]) {
  const bad = permissions.filter((p) => !TENANT_PERMISSIONS.includes(p as Permission));
  if (bad.length > 0) {
    throw new AppError('VALIDATION_ERROR', 'These permissions cannot be given to company roles.', [
      { field: 'permissions', issue: 'permission_invalid' },
    ]);
  }
}

/** The actor must already hold every permission they give to someone else. */
export function assertCanGrant(auth: AuthContext, permissions: readonly string[]) {
  const missing = permissions.filter((p) => !auth.permissions.has(p as Permission));
  if (missing.length > 0) {
    throw new AppError(
      'FORBIDDEN',
      'You cannot give permissions that you do not have yourself.',
      missing.map((p) => ({ field: 'permissions', issue: `not_held:${p}` })),
    );
  }
}

export function assertCanAssignRole(
  auth: AuthContext,
  role: { key: string; permissions: readonly string[] },
) {
  if (role.key === OWNER_ROLE_KEY && auth.roleKey !== OWNER_ROLE_KEY) {
    throw new AppError('FORBIDDEN', 'Only an owner can make someone an owner.');
  }
  assertCanGrant(auth, role.permissions);
}

export function assertCustomRole(role: { isSystemRole: boolean }) {
  if (role.isSystemRole) {
    throw new AppError(
      'CONFLICT',
      'Built-in roles cannot be changed. Create a custom role instead.',
    );
  }
}
