import type { Request, Response } from 'express';
import type { UpdateCompanyInput } from '@workproof/shared';
import { ok } from '../../common/http/response';
import * as service from './tenants.service';

export async function getCompany(req: Request, res: Response) {
  return ok(req, res, await service.getCompany(req.auth!));
}

export async function updateCompany(req: Request, res: Response) {
  const input = req.valid!.body as UpdateCompanyInput;
  return ok(req, res, await service.updateCompany(req.auth!, input, String(req.id)));
}

export async function getOnboarding(req: Request, res: Response) {
  return ok(req, res, await service.getOnboarding(req.auth!));
}
