import { Router } from 'express';
import { updateCompanySchema } from '@workproof/shared';
import { authenticate } from '../../common/middleware/authenticate';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as c from './tenants.controller';

/** /api/v1/company — the signed-in member's company (spec F1). */
export const companyRouter = Router();

companyRouter.use(authenticate(), tenantContext);

companyRouter.get('/', requirePermission('company.read'), c.getCompany);
companyRouter.patch(
  '/',
  requirePermission('company.update'),
  validate({ body: updateCompanySchema }),
  c.updateCompany,
);
companyRouter.get('/onboarding', requirePermission('company.read'), c.getOnboarding);
