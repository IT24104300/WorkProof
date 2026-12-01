import 'server-only';
import { cookies } from 'next/headers';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/**
 * Server-side reads for server components: calls the API directly, forwarding
 * the visitor's cookies so the API sees the same session. Returns null on 401/403/404
 * so pages can redirect or show an empty state.
 */
export async function serverGet<T>(path: string): Promise<T | null> {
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
  const json = (await res.json()) as { data: T };
  return json.data;
}
