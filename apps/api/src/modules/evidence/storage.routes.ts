import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, stat, unlink } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Router, type Request, type Response } from 'express';
import { ensureLocalDir, localPath, verifyToken } from '../../adapters/storage/s3';
import { AppError } from '../../common/errors/app-error';
import { env } from '../../config/env';

/**
 * /api/v1/storage/:token — the local storage driver's signed links (development
 * and tests). The token alone grants one action on one file until it expires;
 * no session is involved, exactly like an S3 presigned URL. Not mounted at all
 * when the S3 driver is in use.
 */
export const storageRouter = Router();

const tokenOf = (req: Request) => String(req.params.token ?? '');

storageRouter.put('/:token', async (req: Request, res: Response) => {
  if (env.STORAGE_DRIVER !== 'local') throw AppError.notFound();
  const t = verifyToken(tokenOf(req), 'put');
  if (!t) throw new AppError('FORBIDDEN', 'This upload link is invalid or has expired.');
  const type = (req.header('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (type !== t.ct) {
    throw new AppError('VALIDATION_ERROR', 'The file type does not match the upload link.', [
      { field: 'Content-Type', issue: 'type_mismatch' },
    ]);
  }
  const declared = Number(req.header('content-length') ?? '0');
  if (t.max && declared > t.max) {
    throw new AppError('VALIDATION_ERROR', 'The file is too large.', [{ issue: 'too_large' }]);
  }

  const final = localPath(t.k);
  await ensureLocalDir(t.k);
  // Originals are never replaced (spec §6.7): a second upload to the same key fails.
  const exists = await stat(final).then(
    () => true,
    () => false,
  );
  if (exists) throw new AppError('CONFLICT', 'This file was already uploaded.');

  const temp = `${final}.${randomUUID()}.part`;
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (t.max && size > t.max) done(new AppError('VALIDATION_ERROR', 'The file is too large.'));
      else done(null, chunk);
    },
  });
  try {
    await pipeline(req, limit, createWriteStream(temp, { flags: 'wx' }));
    // link() fails if the final name exists, so two racing uploads cannot overwrite.
    await link(temp, final);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new AppError('CONFLICT', 'This file was already uploaded.');
    }
    throw err;
  } finally {
    await unlink(temp).catch(() => undefined);
  }
  res.status(200).json({ data: { size }, meta: { requestId: req.id } });
});

storageRouter.get('/:token', async (req: Request, res: Response) => {
  if (env.STORAGE_DRIVER !== 'local') throw AppError.notFound();
  const t = verifyToken(tokenOf(req), 'get');
  if (!t) throw new AppError('FORBIDDEN', 'This link is invalid or has expired.');
  const file = localPath(t.k);
  const info = await stat(file).catch(() => null);
  if (!info) throw AppError.notFound('File');
  const name = (t.fn ?? 'file').replace(/["\\\r\n]/g, '_');
  res.set({
    'Content-Type': t.ct,
    'Content-Length': String(info.size),
    'Content-Disposition': `inline; filename="${name}"`,
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
    // A stored file can never run as a page on our origin.
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  await pipeline(createReadStream(file), res);
});
