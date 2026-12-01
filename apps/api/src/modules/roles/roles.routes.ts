import { Router } from 'express';
import { z } from 'zod';
import { createRoleSchema, rolePermissionsSchema } from '@workproof/shared';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as c from './roles.controller';

/** /api/v1/roles (spec F2). */
export const rolesRouter = Router();

const idParams = z.object({ id: z.string().uuid() });

rolesRouter.use(authenticate(), tenantContext);

rolesRouter.get('/', requirePermission('role.read'), c.list);
rolesRouter.post(
  '/',
  requirePermission('role.manage'),
  validate({ body: createRoleSchema }),
  c.create,
);
rolesRouter.put(
  '/:id/permissions',
  requirePermission('role.manage'),
  validate({ params: idParams, body: rolePermissionsSchema }),
  c.replacePermissions,
);

/** /api/v1/permissions — the permission catalogue for the roles screen. */
export const permissionsRouter = Router();

permissionsRouter.use(authenticate(), tenantContext);
permissionsRouter.get('/', requirePermission('role.read'), c.catalogue);
