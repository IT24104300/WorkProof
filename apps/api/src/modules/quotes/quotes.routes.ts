import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  convertQuoteSchema,
  createQuoteSchema,
  financeListQuery,
  quoteDecisionSchema,
  updateQuoteSchema,
  type CreateQuoteInput,
  type FinanceListQuery,
  type UpdateQuoteInput,
} from '@workproof/shared';
import { paginated } from '../../common/http/pagination';
import { created, ok } from '../../common/http/response';
import { authenticate } from '../../common/middleware/authenticate';
import { requireModule } from '../../common/middleware/require-module';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as service from './quotes.service';

/** /api/v1/quotes (spec F12). */
export const quotesRouter = Router();

const id = z.object({ id: z.string().uuid() });
const ctx = (req: Request) => ({ auth: req.auth!, requestId: String(req.id) });
const idOf = (req: Request) => (req.valid!.params as { id: string }).id;
const write = requirePermission('quote.create');
const note = (req: Request) => (req.valid!.body as { note?: string | null }).note;

quotesRouter.use(authenticate(), tenantContext, requireModule('finance'));

quotesRouter.get(
  '/',
  requirePermission('quote.read', 'quote.create'),
  validate({ query: financeListQuery }),
  async (req: Request, res: Response) =>
    paginated(req, res, await service.list(req.auth!, req.valid!.query as FinanceListQuery)),
);
quotesRouter.post(
  '/',
  write,
  validate({ body: createQuoteSchema }),
  async (req: Request, res: Response) =>
    created(req, res, await service.create(ctx(req), req.valid!.body as CreateQuoteInput)),
);
quotesRouter.get(
  '/:id',
  requirePermission('quote.read', 'quote.create'),
  validate({ params: id }),
  async (req: Request, res: Response) => ok(req, res, await service.get(req.auth!, idOf(req))),
);
quotesRouter.patch(
  '/:id',
  write,
  validate({ params: id, body: updateQuoteSchema }),
  async (req: Request, res: Response) =>
    ok(req, res, await service.update(ctx(req), idOf(req), req.valid!.body as UpdateQuoteInput)),
);
quotesRouter.post(
  '/:id/send',
  write,
  validate({ params: id }),
  async (req: Request, res: Response) => ok(req, res, await service.send(ctx(req), idOf(req))),
);
quotesRouter.post(
  '/:id/accept',
  write,
  validate({ params: id, body: quoteDecisionSchema }),
  async (req: Request, res: Response) =>
    ok(req, res, await service.accept(ctx(req), idOf(req), note(req))),
);
quotesRouter.post(
  '/:id/reject',
  write,
  validate({ params: id, body: quoteDecisionSchema }),
  async (req: Request, res: Response) =>
    ok(req, res, await service.reject(ctx(req), idOf(req), note(req))),
);
quotesRouter.post(
  '/:id/convert',
  write,
  validate({ params: id, body: convertQuoteSchema }),
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.convert(ctx(req), idOf(req), (req.valid!.body as { to: 'job' | 'invoice' }).to),
    ),
);
