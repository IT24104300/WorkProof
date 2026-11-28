import { describe, it } from 'vitest';

// AC-02: a user in tenant A can never read or change tenant B's data.
// Write this before any other feature (Phase 1, F1). It needs a real Postgres with
// migrations applied, so it runs in CI against the postgres service.
describe('tenant isolation (AC-02)', () => {
  it.todo('returns 404 when tenant A requests a tenant B customer by id');
  it.todo('never includes tenant B rows in tenant A list endpoints');
  it.todo('RLS returns no rows when app.tenant_id is not set');
});
