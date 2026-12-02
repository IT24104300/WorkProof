import type { Request, Response } from 'express';
import type {
  CreateContactInput,
  CreateCustomerInput,
  CreateSiteInput,
  UpdateContactInput,
  UpdateCustomerInput,
  TimelineQuery,
  UpdateSiteInput,
} from '@workproof/shared';
import { paginated } from '../../common/http/pagination';
import { created, ok } from '../../common/http/response';
import * as service from './customers.service';

type Params = { id: string; siteId?: string; contactId?: string };
const params = (req: Request) => req.valid!.params as Params;
const ctx = (req: Request) => ({ auth: req.auth!, requestId: String(req.id) });
const body = <T>(req: Request) => req.valid!.body as T;

export async function list(req: Request, res: Response) {
  const q = req.valid!.query as Parameters<typeof service.list>[1];
  return paginated(req, res, await service.list(req.auth!, q));
}

export async function get(req: Request, res: Response) {
  return ok(req, res, await service.get(req.auth!, params(req).id));
}

export async function create(req: Request, res: Response) {
  return created(req, res, await service.create(ctx(req), body<CreateCustomerInput>(req)));
}

export async function update(req: Request, res: Response) {
  return ok(
    req,
    res,
    await service.update(ctx(req), params(req).id, body<UpdateCustomerInput>(req)),
  );
}

export async function activity(req: Request, res: Response) {
  const q = req.valid!.query as TimelineQuery;
  return paginated(req, res, await service.activity(req.auth!, params(req).id, q));
}

export async function listSites(req: Request, res: Response) {
  return ok(req, res, await service.listSites(req.auth!, params(req).id));
}

export async function createSite(req: Request, res: Response) {
  return created(
    req,
    res,
    await service.createSite(ctx(req), params(req).id, body<CreateSiteInput>(req)),
  );
}

export async function updateSite(req: Request, res: Response) {
  const p = params(req);
  return ok(
    req,
    res,
    await service.updateSite(ctx(req), p.id, p.siteId!, body<UpdateSiteInput>(req)),
  );
}

export async function listContacts(req: Request, res: Response) {
  return ok(req, res, await service.listContacts(req.auth!, params(req).id));
}

export async function createContact(req: Request, res: Response) {
  return created(
    req,
    res,
    await service.createContact(ctx(req), params(req).id, body<CreateContactInput>(req)),
  );
}

export async function updateContact(req: Request, res: Response) {
  const p = params(req);
  return ok(
    req,
    res,
    await service.updateContact(ctx(req), p.id, p.contactId!, body<UpdateContactInput>(req)),
  );
}

export async function listNotes(req: Request, res: Response) {
  return ok(req, res, await service.listNotes(req.auth!, params(req).id));
}

export async function createNote(req: Request, res: Response) {
  const { body: text } = body<{ body: string }>(req);
  return created(req, res, await service.createNote(ctx(req), params(req).id, text));
}

/** CSV download of all customers. */
export async function exportCsv(req: Request, res: Response) {
  const csv = await service.exportCsv(ctx(req));
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="customers-${date}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.send(csv);
}

export async function exportOne(req: Request, res: Response) {
  res.setHeader('Cache-Control', 'no-store');
  return ok(req, res, await service.exportOne(ctx(req), params(req).id));
}

export async function anonymize(req: Request, res: Response) {
  return ok(req, res, await service.anonymize(ctx(req), params(req).id));
}
