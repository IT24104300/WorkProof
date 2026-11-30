import { canAccess, type AccessContext, type Permission } from '@workproof/shared';

/**
 * UI-only permission check (spec B3): hides buttons and links the viewer cannot
 * use. It is never authorization: the API checks every request again.
 *
 *   can(access, 'job.create')
 *   can(access, ['invoice.issue', 'payment.record'])   // any one of them
 */
export function can(access: AccessContext, permission: Permission | readonly Permission[]) {
  return canAccess({ permission }, access);
}
