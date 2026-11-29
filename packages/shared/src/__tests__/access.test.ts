import { describe, expect, it } from 'vitest';
import { canAccess } from '../access';

const ctx = { permissions: ['job.read', 'invoice.read'], modules: ['finance'] };

describe('canAccess', () => {
  it('allows entries with no rule', () => {
    expect(canAccess({}, ctx)).toBe(true);
  });

  it('requires any one of the listed permissions', () => {
    expect(canAccess({ permission: 'job.read' }, ctx)).toBe(true);
    expect(canAccess({ permission: ['quote.read', 'invoice.read'] }, ctx)).toBe(true);
    expect(canAccess({ permission: ['quote.read', 'payment.record'] }, ctx)).toBe(false);
  });

  it('hides modules the plan does not include', () => {
    expect(canAccess({ module: 'finance', permission: 'invoice.read' }, ctx)).toBe(true);
    expect(canAccess({ module: 'dispatch', permission: 'job.read' }, ctx)).toBe(false);
  });

  it('treats the core module as always on', () => {
    expect(canAccess({ module: 'core' }, { permissions: [], modules: [] })).toBe(true);
  });
});
