import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  evidenceCompleteSchema,
  evidenceDeletionDecisionSchema,
  evidenceDeletionSchema,
  evidenceUploadUrlSchema,
  updateEvidenceSchema,
  type EvidenceUploadUrlInput,
  type UpdateEvidenceInput,
} from '@workproof/shared';
import { created, ok } from '../../common/http/response';
import { idempotency } from '../../common/idempotency/idempotency';
import { PrismaIdempotencyStore } from '../../common/idempotency/store';
import { requirePermission } from '../../common/middleware/require-permission';
import { validate } from '../../common/middleware/validate';
import * as service from './evidence.service';

/**
 * /api/v1/jobs/:id/evidence (spec F10). Mounted inside the jobs router, which has
 * already signed the caller in; every handler checks the caller can see the job.
 */
export const evidenceRouter = Router({ mergeParams: true });

const job = z.object({ id: z.string().uuid() });
const one = job.extend({ evidenceId: z.string().uuid() });
const replaySafe = idempotency({ store: new PrismaIdempotencyStore(), required: false });

const ctx = (req: Request) => ({ auth: req.auth!, requestId: String(req.id) });
const p = (req: Request) => req.valid!.params as { id: string; evidenceId?: string };

evidenceRouter.get(
  '/',
  requirePermission('evidence.read'),
  validate({ params: job }),
  async (req: Request, res: Response) => ok(req, res, await service.list(req.auth!, p(req).id)),
);

evidenceRouter.post(
  '/upload-url',
  requirePermission('evidence.upload'),
  validate({ params: job, body: evidenceUploadUrlSchema }),
  async (req: Request, res: Response) =>
    created(
      req,
      res,
      await service.uploadUrl(ctx(req), p(req).id, req.valid!.body as EvidenceUploadUrlInput),
    ),
);

evidenceRouter.post(
  '/complete',
  requirePermission('evidence.upload'),
  validate({ params: job, body: evidenceCompleteSchema }),
  replaySafe,
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.complete(
        ctx(req),
        p(req).id,
        (req.valid!.body as { evidenceId: string }).evidenceId,
      ),
    ),
);

evidenceRouter.patch(
  '/:evidenceId',
  requirePermission('evidence.upload', 'job.update'),
  validate({ params: one, body: updateEvidenceSchema }),
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.update(
        ctx(req),
        p(req).id,
        p(req).evidenceId!,
        req.valid!.body as UpdateEvidenceInput,
      ),
    ),
);

evidenceRouter.post(
  '/:evidenceId/deletion-request',
  requirePermission('evidence.delete_request'),
  validate({ params: one, body: evidenceDeletionSchema }),
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.requestDeletion(
        ctx(req),
        p(req).id,
        p(req).evidenceId!,
        (req.valid!.body as { reason: string }).reason,
      ),
    ),
);

evidenceRouter.post(
  '/:evidenceId/deletion-decision',
  requirePermission('job.close'),
  validate({ params: one, body: evidenceDeletionDecisionSchema }),
  async (req: Request, res: Response) =>
    ok(
      req,
      res,
      await service.decideDeletion(
        ctx(req),
        p(req).id,
        p(req).evidenceId!,
        req.valid!.body as { approve: boolean; reason?: string },
      ),
    ),
);
