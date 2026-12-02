import { Router } from 'express';
import { activityRouter } from './modules/audit/audit.routes';
import { authRouter } from './modules/auth/auth.routes';
import { branchesRouter } from './modules/branches/branches.routes';
import { customersRouter } from './modules/customers/customers.routes';
import { healthRouter } from './modules/health/health.routes';
import { permissionsRouter, rolesRouter } from './modules/roles/roles.routes';
import { companyRouter } from './modules/tenants/tenants.routes';
import { invitationsRouter, usersRouter } from './modules/users/users.routes';

/**
 * Every module router and the path it is mounted at under /api/v1.
 * Add each module here as its feature is built (F1 auth, tenants, branches, ...),
 * and document its endpoints in docs/openapi.yaml: a test fails if you forget.
 */
export const MOUNTED: Readonly<Record<string, Router>> = {
  '/health': healthRouter,
  '/auth': authRouter,
  '/invitations': invitationsRouter,
  '/company': companyRouter,
  '/branches': branchesRouter,
  '/users': usersRouter,
  '/roles': rolesRouter,
  '/permissions': permissionsRouter,
  '/customers': customersRouter,
  '/activity': activityRouter,
};

export const apiRouter = Router();

for (const [path, router] of Object.entries(MOUNTED)) apiRouter.use(path, router);
