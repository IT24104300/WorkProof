import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  createExpenseSchema,
  expenseDecisionSchema,
  financeListQuery,
  type CreateExpenseInput,
  type FinanceListQuery,
} from '@workproof/shared';
import { paginated } from '../../common/http/pagination';
import { created, ok } from '../../common/http/response';
import { authenticate } from '../../common/middleware/authenticate';
import { requireModule } from '../../common/middleware/require-module';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as service from './expenses.service';

/** /api/v1/expenses (spec F12). */
export const expensesRouter = Router();

const id = z.object({ id: z.string().uuid() });
const ctx = (req: Request) => ({ auth: req.auth!, requestId: String(req.id) });

expensesRouter.use(authenticate(), tenantContext, requireModule('finance'));

expensesRouter.get(
  '/',
  requirePermission('expense.create', 'expense.approve'),
  validate({ query: financeListQuery }),
  async (req: Request, res: Response) =>
    paginated(req, res, await service.list(req.auth!, req.valid!.query as FinanceListQuery)),
);
expensesRouter.post(
  '/',
  requirePermission('expense.create'),
  validate({ body: createExpenseSchema }),
  async (req: Request, res: Response) =>
    created(req, res, await service.create(ctx(req), req.valid!.body as CreateExpenseInput)),
);
expensesRouter.post(
  '/:id/decision',
  requirePermission('expense.approve'),
  validate({ params: id, body: expenseDecisionSchema }),
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.decide(
        ctx(req),
        (req.valid!.params as { id: string }).id,
        req.valid!.body as { approve: boolean; reason?: string },
      ),
    ),
);
