import {
  MODULE_KEYS,
  PLATFORM_PERMISSIONS,
  TENANT_PERMISSIONS,
  type AccessContext,
} from '@workproof/shared';
import type { Surface } from '@/components/layout/nav-config';

/**
 * What the signed-in viewer can see: their permissions and the plan modules
 * enabled for their tenant.
 *
 * TODO(F1/F2): read this from the session (GET /api/v1/auth/me). Until sign-in
 * exists, every surface shows everything so all screens can be reached in dev.
 * This only hides UI; the API enforces permissions on every request.
 */
export async function getViewerAccess(surface: Surface): Promise<AccessContext> {
  return {
    permissions: surface === 'admin' ? [...PLATFORM_PERMISSIONS] : [...TENANT_PERMISSIONS],
    modules: [...MODULE_KEYS],
  };
}
