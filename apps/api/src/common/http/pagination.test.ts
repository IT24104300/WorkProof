import { describe, expect, it } from 'vitest';
import {
  MAX_PAGE_SIZE,
  cursorQuery,
  decodeCursor,
  pageQuery,
  pageToSkipTake,
  toCursorPage,
} from './pagination';

describe('pagination limits', () => {
  it('defaults the page size and caps it', () => {
    expect(cursorQuery.parse({}).limit).toBe(25);
    expect(cursorQuery.safeParse({ limit: String(MAX_PAGE_SIZE + 1) }).success).toBe(false);
    expect(cursorQuery.safeParse({ limit: '0' }).success).toBe(false);
  });

  it('turns page/limit into skip/take', () => {
    expect(pageToSkipTake(pageQuery.parse({ page: '3', limit: '20' }))).toEqual({
      skip: 40,
      take: 20,
    });
  });
});

describe('cursor pages', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('returns a cursor only when there is another page', () => {
    const page = toCursorPage(rows, 2);
    expect(page.items).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(decodeCursor(page.nextCursor!)).toBe('b');
    expect(toCursorPage(rows, 3).nextCursor).toBeNull();
  });
});
