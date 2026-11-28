import type { Request, Response } from 'express';

/** Standard success response (spec §13): { data, meta: { requestId } }. */
export function ok<T>(req: Request, res: Response, data: T, status = 200) {
  return res.status(status).json({ data, meta: { requestId: req.id } });
}

export function created<T>(req: Request, res: Response, data: T) {
  return ok(req, res, data, 201);
}
