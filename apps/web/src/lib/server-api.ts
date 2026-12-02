import 'server-only';
import { cookies } from 'next/headers';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/** Calls the API directly, forwarding the visitor's cookies so it sees the same session. */
async function fetchApi(path: string): Promise<Response | null> {
  const cookieHeader = (await cookies())
    .getAll()
    .map((c) => `${c.name}=${encodeURIComponent(c.value)}`)
    .join('; ');

  const res = await fetch(`${API_URL}/api/v1${path}`, {
    headers: { cookie: cookieHeader, accept: 'application/json' },
    cache: 'no-store',
  });
  if (res.status === 401 || res.status === 403 || res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} failed with ${res.status}`);
  return res;
}

/**
 * Server-side reads for server components. Returns null on 401/403/404
 * so pages can redirect or show an empty state.
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  const res = await fetchApi(path);
  if (!res) return null;
  const json = (await res.json()) as { data: T };
  return json.data;
}

/** Like serverGet, for cursor-paged lists: the items and the cursor for the next page. */
export async function serverGetPage<T>(
  path: string,
): Promise<{ items: T[]; nextCursor: string | null } | null> {
  const res = await fetchApi(path);
  if (!res) return null;
  const json = (await res.json()) as { data: T[]; meta?: { nextCursor?: string | null } };
  return { items: json.data, nextCursor: json.meta?.nextCursor ?? null };
}
