import type { Request, Response } from 'express';
import { z } from 'zod';

/** Hard ceiling for any list endpoint (spec §13: lists must enforce pagination limits). */
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 25;

const limit = z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE);

/** ?cursor=&limit= — preferred, and required for activity feeds (spec §13). */
export const cursorQuery = z.object({
  cursor: z.string().max(200).optional(),
  limit,
});

/** ?page=&limit= — acceptable for admin lists (spec §13). */
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit,
});

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * Cursor pagination helper. Fetch `limit + 1` rows; if the extra row exists there is a next page.
 * The cursor is the last item's id, base64url-encoded so clients treat it as opaque.
 */
export function toCursorPage<T extends { id: string }>(rows: T[], limit: number): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  return {
    items,
    nextCursor: hasMore && last ? Buffer.from(last.id).toString('base64url') : null,
  };
}

export function decodeCursor(cursor: string | undefined): string | undefined {
  return cursor ? Buffer.from(cursor, 'base64url').toString('utf8') : undefined;
}

/** Prisma skip/take for page/limit lists. */
export function pageToSkipTake(q: { page: number; limit: number }) {
  return { skip: (q.page - 1) * q.limit, take: q.limit };
}

export function paginated<T>(req: Request, res: Response, page: CursorPage<T>) {
  return res.json({
    data: page.items,
    meta: { requestId: req.id, nextCursor: page.nextCursor },
  });
}

export function paged<T>(
  req: Request,
  res: Response,
  items: T[],
  q: { page: number; limit: number },
  total: number,
) {
  return res.json({
    data: items,
    meta: { requestId: req.id, page: q.page, limit: q.limit, total },
  });
}
