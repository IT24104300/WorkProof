import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes';

/**
 * Every module router and the path it is mounted at under /api/v1.
 * Add each module here as its feature is built (F1 auth, tenants, branches, ...),
 * and document its endpoints in docs/openapi.yaml: a test fails if you forget.
 */
export const MOUNTED: Readonly<Record<string, Router>> = {
  '/health': healthRouter,
};

export const apiRouter = Router();

for (const [path, router] of Object.entries(MOUNTED)) apiRouter.use(path, router);
