import type { Request, Response } from 'express';
import type { CreateRoleInput } from '@workproof/shared';
import { created, ok } from '../../common/http/response';
import * as service from './roles.service';

export async function list(req: Request, res: Response) {
  return ok(req, res, await service.list(req.auth!));
}

export async function catalogue(req: Request, res: Response) {
  return ok(req, res, service.catalogue());
}

export async function create(req: Request, res: Response) {
  const input = req.valid!.body as CreateRoleInput;
  return created(req, res, await service.create(req.auth!, input, String(req.id)));
}

export async function replacePermissions(req: Request, res: Response) {
  const { id } = req.valid!.params as { id: string };
  const { permissions } = req.valid!.body as { permissions: string[] };
  return ok(req, res, await service.replacePermissions(req.auth!, id, permissions, String(req.id)));
}
