import type { Permission } from '@workproof/shared';

/**
 * The authenticated caller. Set by `authenticate` + `tenantContext` (built in F1).
 * Everything here comes from the session and the active membership, never from
 * the request body (spec §14).
 */
export interface AuthContext {
  userId: string;
  sessionId: string;
  /** From the active membership, never from the client. */
  tenantId: string;
  membershipId: string;
  permissions: ReadonlySet<Permission>;
  /** Branches this member may work in. `null` = every branch in the tenant. */
  branchIds: readonly string[] | null;
  /** Set for customer-portal users: they only see records shared with this customer. */
  customerId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      id: string;
      auth?: AuthContext;
      valid?: { body?: unknown; query?: unknown; params?: unknown };
    }
  }
}

export {};
