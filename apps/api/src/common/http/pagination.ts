import type { Request, Response } from 'express';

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

export function paginated<T>(req: Request, res: Response, page: CursorPage<T>) {
  return res.json({
    data: page.items,
    meta: { requestId: req.id, nextCursor: page.nextCursor },
  });
}
