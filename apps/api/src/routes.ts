import { Router } from 'express';
import { healthRouter } from './modules/health/health.routes';

/**
 * Mounts every module router under /api/v1.
 * Add each module's router here as its feature is built (F1 auth, tenants, branches, ...).
 */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
