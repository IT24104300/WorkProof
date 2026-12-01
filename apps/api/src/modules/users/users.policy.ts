import type { UpdateUserInput } from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import type { AuthContext } from '../../types/express';
import { OWNER_ROLE_KEY } from '../roles/roles.policy';

/** Rules for changing a team member (spec §6.2, §19 least privilege). */

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60_000;

/** People cannot change their own role or status, so nobody can lock out or promote themselves. */
export function assertNotSelfChange(
  auth: AuthContext,
  targetUserId: string,
  input: UpdateUserInput,
) {
  if (auth.userId === targetUserId && (input.roleId !== undefined || input.status !== undefined)) {
    throw new AppError(
      'FORBIDDEN',
      'You cannot change your own role or status. Ask another administrator.',
    );
  }
}

/** Only owners may change an owner. */
export function assertCanChangeMember(auth: AuthContext, target: { role: { key: string } }) {
  if (target.role.key === OWNER_ROLE_KEY && auth.roleKey !== OWNER_ROLE_KEY) {
    throw new AppError('FORBIDDEN', 'Only an owner can change another owner.');
  }
}

/** The company must always keep at least one active owner. */
export function assertKeepsAnOwner(activeOwners: number, removingAnOwner: boolean) {
  if (removingAnOwner && activeOwners <= 1) {
    throw new AppError(
      'CONFLICT',
      'The company must keep at least one active owner. Make someone else an owner first.',
    );
  }
}
