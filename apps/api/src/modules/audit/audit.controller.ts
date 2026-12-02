import type { Request, Response } from 'express';
import type { ActivityListQuery, CreateCorrectionInput } from '@workproof/shared';
import { paginated } from '../../common/http/pagination';
import { created, ok } from '../../common/http/response';
import * as service from './audit.service';

const idOf = (req: Request) => (req.valid!.params as { id: string }).id;

export async function list(req: Request, res: Response) {
  return paginated(req, res, await service.list(req.auth!, req.valid!.query as ActivityListQuery));
}

export async function get(req: Request, res: Response) {
  return ok(req, res, await service.get(req.auth!, idOf(req)));
}

export async function addCorrection(req: Request, res: Response) {
  const { reason } = req.valid!.body as CreateCorrectionInput;
  const ctx = { auth: req.auth!, requestId: String(req.id) };
  return created(req, res, await service.addCorrection(ctx, idOf(req), reason));
}
