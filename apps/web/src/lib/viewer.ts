import 'server-only';
import { cache } from 'react';
import {
  MODULE_KEYS,
  PLATFORM_PERMISSIONS,
  type AccessContext,
  type ModuleKey,
} from '@workproof/shared';
import type { Surface } from '@/components/layout/nav-config';
import { serverGet } from './server-api';
import { getMe } from './session';

/**
 * What the signed-in viewer can see: their permissions (from GET /auth/me) and
 * the plan modules enabled for their company.
 *
 * Modules come from the company's plan (F16). This only hides UI; the API enforces
 * permissions and plan modules on every request.
 */
export async function getViewerAccess(surface: Surface): Promise<AccessContext> {
  const me = await getMe();
  if (!me) return { permissions: [], modules: [] };
  const permissions =
    surface === 'admin' && me.user.isPlatformAdmin
      ? [...PLATFORM_PERMISSIONS]
      : (me.membership?.permissions ?? []);
  if (surface === 'admin' || !me.activeTenant) return { permissions, modules: [...MODULE_KEYS] };
  // F16: the modules the company's plan includes (no plan yet = trial = everything).
  const plan = await companyModules();
  return {
    permissions,
    modules: plan === 'all' || !plan ? [...MODULE_KEYS] : (plan as ModuleKey[]),
  };
}

const companyModules = cache(
  async () =>
    (await serverGet<{ modules: string[] | 'all' }>('/company/subscription'))?.modules ?? null,
);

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
