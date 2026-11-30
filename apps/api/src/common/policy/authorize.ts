import type { Permission } from '@workproof/shared';
import type { AuthContext } from '../../types/express';
import { AppError } from '../errors/app-error';

/** The parts of a record that decide who may touch it. */
export interface ResourceScope {
  tenantId: string;
  /** Omit for records that are not tied to a branch. */
  branchId?: string | null;
  /** Owning customer, for records a customer-portal user might see. */
  customerId?: string | null;
}

export interface AuthorizeInput<S extends string = string> {
  /** Any one of these grants the action. */
  permission: Permission | readonly Permission[];
  resource?: ResourceScope;
  /** Resource state guard, e.g. a job can only be cancelled while scheduled. */
  state?: { current: S; allowed: readonly S[] };
}

/**
 * The spec §14 authorization decision:
 *   authenticated user + active tenant membership + permission
 *   + resource ownership/scope (tenant, branch, customer) + resource state.
 *
 * Throws AppError; returns nothing when allowed. Records outside the caller's
 * scope are reported as NOT_FOUND, so their existence is not revealed.
 * Module *.policy.ts files call this. It sits in front of RLS, never instead of it.
 */
export function authorize<S extends string>(
  auth: AuthContext | undefined,
  input: AuthorizeInput<S>,
): asserts auth is AuthContext {
  if (!auth) throw AppError.unauthenticated();

  const needed: readonly Permission[] =
    typeof input.permission === 'string' ? [input.permission] : input.permission;
  if (!needed.some((p) => auth.permissions.has(p))) throw AppError.forbidden();

  const r = input.resource;
  if (r) {
    if (r.tenantId !== auth.tenantId) throw AppError.notFound();
    if (auth.branchIds !== null && r.branchId && !auth.branchIds.includes(r.branchId)) {
      throw AppError.notFound();
    }
    if (auth.customerId !== null && r.customerId !== auth.customerId) {
      throw AppError.notFound();
    }
  }

  if (input.state && !input.state.allowed.includes(input.state.current)) {
    throw new AppError(
      'INVALID_TRANSITION',
      `This is not allowed while the record is ${input.state.current.toLowerCase()}.`,
    );
  }
}
