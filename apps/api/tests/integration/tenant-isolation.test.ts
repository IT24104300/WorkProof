import { describe, it } from 'vitest';

// AC-02: a user in tenant A can never read or change tenant B's data.
//
// The database layer is already covered by packages/db/src/__tests__/rls.test.ts
// (RLS, run in CI against Postgres as the restricted app role). These API-level
// cases need the auth and customer endpoints, so they are written in F1-F3.
describe('tenant isolation over HTTP (AC-02)', () => {
  it.todo('returns 404 when tenant A requests a tenant B customer by id');
  it.todo('never includes tenant B rows in tenant A list endpoints');
  it.todo('ignores a tenantId sent in the request body');
});
