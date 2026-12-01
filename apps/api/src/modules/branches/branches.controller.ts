import type { Request, Response } from 'express';
import type { CreateBranchInput, UpdateBranchInput } from '@workproof/shared';
import { created, ok } from '../../common/http/response';
import { paginated } from '../../common/http/pagination';
import * as service from './branches.service';

export async function list(req: Request, res: Response) {
  const q = req.valid!.query as { cursor?: string; limit: number };
  return paginated(req, res, await service.list(req.auth!, q));
}

export async function get(req: Request, res: Response) {
  const { id } = req.valid!.params as { id: string };
  return ok(req, res, await service.get(req.auth!, id));
}

export async function create(req: Request, res: Response) {
  const input = req.valid!.body as CreateBranchInput;
  return created(req, res, await service.create(req.auth!, input, String(req.id)));
}

export async function update(req: Request, res: Response) {
  const { id } = req.valid!.params as { id: string };
  const input = req.valid!.body as UpdateBranchInput;
  return ok(req, res, await service.update(req.auth!, id, input, String(req.id)));
}
