import { Router } from 'express';
import { z } from 'zod';
import { createBranchSchema, updateBranchSchema } from '@workproof/shared';
import { cursorQuery } from '../../common/http/pagination';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as c from './branches.controller';

/** /api/v1/branches (spec F1). */
export const branchesRouter = Router();

const idParams = z.object({ id: z.string().uuid() });

branchesRouter.use(authenticate(), tenantContext);

branchesRouter.get(
  '/',
  requirePermission('company.read'),
  validate({ query: cursorQuery }),
  c.list,
);
branchesRouter.post(
  '/',
  requirePermission('branch.manage'),
  validate({ body: createBranchSchema }),
  c.create,
);
branchesRouter.get(
  '/:id',
  requirePermission('company.read'),
  validate({ params: idParams }),
  c.get,
);
branchesRouter.patch(
  '/:id',
  requirePermission('branch.manage'),
  validate({ params: idParams, body: updateBranchSchema }),
  c.update,
);
