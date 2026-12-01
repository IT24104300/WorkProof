/** Turns the page's ?q= and ?status= into a safe /users query string. */
export function memberListQuery(sp: { q?: string; status?: string }) {
  const qs = new URLSearchParams({ limit: '100' });
  if (sp.q) qs.set('q', sp.q.slice(0, 100));
  if (sp.status && ['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].includes(sp.status)) {
    qs.set('status', sp.status);
  }
  return qs.toString();
}
