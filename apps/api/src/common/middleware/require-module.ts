import type { RequestHandler } from 'express';
import { prisma } from '@workproof/db';
import type { ModuleKey } from '@workproof/shared';
import { AppError } from '../errors/app-error';

/** The modules a company's plan switches on (spec §5, F16). No plan yet = trial = everything. */
export async function companyModules(tenantId: string): Promise<ModuleKey[] | null> {
  const sub = await prisma.subscription.findUnique({
    where: { tenantId },
    include: { plan: true },
  });
  if (!sub || sub.status === 'CANCELLED') return sub ? ['core'] : null;
  const modules = Array.isArray(sub.plan.modules) ? (sub.plan.modules as ModuleKey[]) : [];
  return ['core', ...modules];
}

/**
 * Refuses a module the company's plan does not include. The web app hides it
 * too; this makes the plan binding for the API as well. Run after tenantContext.
 */
export function requireModule(module: ModuleKey): RequestHandler {
  return async (req, _res, next) => {
    try {
      const modules = await companyModules(req.auth!.tenantId);
      if (modules && !modules.includes(module)) {
        throw new AppError('FORBIDDEN', 'Your plan does not include this part of WorkProof.');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
