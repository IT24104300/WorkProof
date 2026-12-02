import { AppError } from '../../common/errors/app-error';
import { authorize } from '../../common/policy/authorize';
import type { AuthContext } from '../../types/express';

/** The correction record's own action name. */
export const CORRECTION_ACTION = 'activity.corrected';

/**
 * The company-wide log shows events from every branch, so it is only for people
 * who work across all branches (and never for customer-portal users). Members
 * limited to some branches still see each record's timeline on records they can open.
 */
export function assertCompanyWideLog(
  auth: AuthContext,
  permission: 'audit.read' | 'audit.correct',
) {
  authorize(auth, { permission });
  if (auth.branchIds !== null || auth.customerId !== null) throw AppError.forbidden();
}

/** Corrections point at an original entry; a correction itself cannot be corrected. */
export function assertCorrectable(event: { action: string; correctsEventId: string | null }) {
  if (event.correctsEventId || event.action === CORRECTION_ACTION) {
    throw new AppError(
      'CONFLICT',
      'This is already a correction. Add another correction to the original entry instead.',
    );
  }
}
