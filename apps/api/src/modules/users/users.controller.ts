import type { Request, Response } from 'express';
import type { InviteUserInput, TimelineQuery, UpdateUserInput } from '@workproof/shared';
import { paginated } from '../../common/http/pagination';
import { created, ok } from '../../common/http/response';
import * as service from './users.service';

const idOf = (req: Request) => (req.valid!.params as { id: string }).id;

export async function list(req: Request, res: Response) {
  const q = req.valid!.query as Parameters<typeof service.list>[1];
  return paginated(req, res, await service.list(req.auth!, q));
}

export async function get(req: Request, res: Response) {
  return ok(req, res, await service.get(req.auth!, idOf(req), String(req.id)));
}

export async function invite(req: Request, res: Response) {
  const input = req.valid!.body as InviteUserInput;
  return created(req, res, await service.invite(req.auth!, input, String(req.id)));
}

export async function update(req: Request, res: Response) {
  const input = req.valid!.body as UpdateUserInput;
  return ok(req, res, await service.update(req.auth!, idOf(req), input, String(req.id)));
}

export async function listInvitations(req: Request, res: Response) {
  return ok(req, res, await service.listInvitations(req.auth!));
}

export async function resendInvitation(req: Request, res: Response) {
  return ok(req, res, await service.resendInvitation(req.auth!, idOf(req), String(req.id)));
}

export async function revokeInvitation(req: Request, res: Response) {
  await service.revokeInvitation(req.auth!, idOf(req), String(req.id));
  return ok(req, res, { revoked: true });
}

export async function activity(req: Request, res: Response) {
  const q = req.valid!.query as TimelineQuery;
  return paginated(req, res, await service.activity(req.auth!, idOf(req), q));
}
