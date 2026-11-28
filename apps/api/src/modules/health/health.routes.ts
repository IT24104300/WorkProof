import { prisma } from '@workproof/db';
import { Router } from 'express';
import { AppError } from '../../common/errors/app-error';
import { ok } from '../../common/http/response';

export const healthRouter = Router();

/** Liveness: the process is up. No dependencies checked. */
healthRouter.get('/', (req, res) => {
  ok(req, res, { status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
});

/** Readiness: the database answers. Used by load balancers and deploy checks. */
healthRouter.get('/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new AppError('INTERNAL_ERROR', 'Database is not reachable.');
  }
  ok(req, res, { status: 'ready', database: 'ok' });
});
