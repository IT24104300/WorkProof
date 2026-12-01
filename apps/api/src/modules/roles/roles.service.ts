import { prisma } from '@workproof/db';
import { PERMISSIONS, TENANT_PERMISSIONS, type CreateRoleInput } from '@workproof/shared';
import { recordActivity } from '../../common/events/activity';
import { AppError } from '../../common/errors/app-error';
import type { AuthContext } from '../../types/express';
import { rolePermissionKeys, toRoleDto } from './roles.mapper';
import { assertCanGrant, assertCustomRole, assertTenantPermissions } from './roles.policy';
import * as repo from './roles.repository';

export async function list(auth: AuthContext) {
  return (await repo.listRoles(auth.tenantId)).map((r) => toRoleDto(r, auth.tenantId));
}

/** The full permission catalogue (spec B3), grouped by resource for the roles screen. */
export function catalogue() {
  return TENANT_PERMISSIONS.map((key) => ({
    key,
    group: key.split('.')[0]!,
    description: PERMISSIONS[key],
  }));
}

function keyFromName(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `custom_${base || 'role'}`;
}

export async function create(auth: AuthContext, input: CreateRoleInput, requestId: string) {
  assertTenantPermissions(input.permissions);
  assertCanGrant(auth, input.permissions);

  let key = keyFromName(input.name);
  for (let i = 2; await repo.keyTaken(auth.tenantId, key); i++) {
    if (i > 20) throw new AppError('CONFLICT', 'A role with this name already exists.');
    key = `${keyFromName(input.name)}_${i}`;
  }
  const ids = await repo.permissionIds(input.permissions);

  const role = await prisma.$transaction(async (tx) => {
    const created = await tx.role.create({
      data: {
        tenantId: auth.tenantId,
        key,
        name: input.name,
        description: input.description ?? null,
        permissions: { create: ids.map((p) => ({ permissionId: p.id })) },
      },
    });
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${auth.tenantId}, true)`;
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: 'role',
      entityId: created.id,
      action: 'role.created',
      after: { name: input.name, permissions: [...input.permissions].sort() },
      requestId,
    });
    return created;
  });
  return toRoleDto((await repo.findRoleForTenant(auth.tenantId, role.id))!, auth.tenantId);
}

export async function replacePermissions(
  auth: AuthContext,
  roleId: string,
  permissions: string[],
  requestId: string,
) {
  const role = await repo.findRoleForTenant(auth.tenantId, roleId);
  if (!role) throw AppError.notFound('Role');
  assertCustomRole(role);
  assertTenantPermissions(permissions);
  // Both what is added and what stays must be within the actor's own rights.
  assertCanGrant(auth, permissions);

  const before = rolePermissionKeys(role);
  const ids = await repo.permissionIds(permissions);
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({
      data: ids.map((p) => ({ roleId, permissionId: p.id })),
    });
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${auth.tenantId}, true)`;
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: 'role',
      entityId: roleId,
      action: 'role.permissions_changed',
      before: { permissions: before },
      after: { permissions: [...permissions].sort() },
      requestId,
    });
  });
  return toRoleDto((await repo.findRoleForTenant(auth.tenantId, roleId))!, auth.tenantId);
}
