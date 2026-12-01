import { isPermission } from '@workproof/shared';
import type { RoleRow } from './roles.repository';

export function rolePermissionKeys(role: RoleRow): string[] {
  return role.permissions
    .map((rp) => rp.permission.key)
    .filter(isPermission)
    .sort();
}

export function toRoleDto(role: RoleRow, tenantId: string) {
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    description: role.description,
    isSystemRole: role.isSystemRole,
    /** Built-in roles cannot be edited. */
    editable: !role.isSystemRole && role.tenantId === tenantId,
    permissions: rolePermissionKeys(role),
    memberCount: role._count.memberships,
  };
}
export type RoleDto = ReturnType<typeof toRoleDto>;
