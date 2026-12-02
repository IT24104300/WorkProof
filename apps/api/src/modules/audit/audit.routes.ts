import { Router } from 'express';
import { z } from 'zod';
import { activityListQuery, createCorrectionSchema } from '@workproof/shared';
import { authenticate, requireVerifiedEmail } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as c from './audit.controller';

/**
 * /api/v1/activity (spec F4): the company-wide audit log. Each record's own
 * timeline lives with the record: /customers/:id/activity, /users/:id/activity,
 * and /jobs/:id/activity once jobs exist (F5).
 */
export const activityRouter = Router();

const id = z.object({ id: z.string().uuid() });
const read = requirePermission('audit.read');

activityRouter.use(authenticate(), tenantContext);

activityRouter.get('/', read, validate({ query: activityListQuery }), c.list);
activityRouter.get('/:id', read, validate({ params: id }), c.get);
activityRouter.post(
  '/:id/corrections',
  requirePermission('audit.correct'),
  requireVerifiedEmail,
  validate({ params: id, body: createCorrectionSchema }),
  c.addCorrection,
);
