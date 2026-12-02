import 'server-only';
import { MODULE_KEYS, PLATFORM_PERMISSIONS, type AccessContext } from '@workproof/shared';
import type { Surface } from '@/components/layout/nav-config';
import { getMe } from './session';

/**
 * What the signed-in viewer can see: their permissions (from GET /auth/me) and
 * the plan modules enabled for their company.
 *
 * Plans and per-tenant modules arrive with subscriptions (F16); until then every
 * module is on. This only hides UI; the API enforces permissions on every request.
 */
export async function getViewerAccess(surface: Surface): Promise<AccessContext> {
  const me = await getMe();
  if (!me) return { permissions: [], modules: [] };
  const permissions =
    surface === 'admin' && me.user.isPlatformAdmin
      ? [...PLATFORM_PERMISSIONS]
      : (me.membership?.permissions ?? []);
  return { permissions, modules: [...MODULE_KEYS] };
}

/**
 * Whether the viewer may open Settings → Activity log: audit.read and access to
 * every branch (the API refuses branch-limited members, since the log spans branches).
 */
export function canOpenFullLog(me: {
  membership: { branchId: string | null; permissions: string[] } | null;
}) {
  return (
    !!me.membership &&
    me.membership.branchId === null &&
    me.membership.permissions.includes('audit.read')
  );
}
