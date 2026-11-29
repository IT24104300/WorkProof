import type { ModuleKey } from './constants/modules';
import type { Permission } from './constants/permissions';

/** What a screen or nav entry needs before it is shown. */
export interface AccessRule {
  /** Any one of these permissions is enough. */
  permission?: Permission | readonly Permission[];
  /** Plan module that must be enabled for the tenant. */
  module?: ModuleKey;
}

/** What the signed-in viewer has. Plain arrays so it can be passed to client components. */
export interface AccessContext {
  permissions: readonly string[];
  modules: readonly string[];
}

/**
 * Whether the viewer may see something. This only hides UI: the API still
 * checks permissions and tenant scope on every request.
 */
export function canAccess(rule: AccessRule, ctx: AccessContext): boolean {
  if (rule.module && rule.module !== 'core' && !ctx.modules.includes(rule.module)) return false;
  if (rule.permission === undefined) return true;
  const needed: readonly Permission[] =
    typeof rule.permission === 'string' ? [rule.permission] : rule.permission;
  return needed.length === 0 || needed.some((p) => ctx.permissions.includes(p));
}
