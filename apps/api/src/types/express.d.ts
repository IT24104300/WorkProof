import type { Permission } from '@workproof/shared';

/** The authenticated caller. Set by `authenticate` + `tenantContext` (built in F1). */
export interface AuthContext {
  userId: string;
  sessionId: string;
  /** From the active membership, never from the client. */
  tenantId: string;
  membershipId: string;
  permissions: ReadonlySet<Permission>;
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
