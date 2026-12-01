import type { Permission } from '@workproof/shared';
import { describe, expect, it } from 'vitest';
import type { AuthContext } from '../../types/express';
import { AppError } from '../errors/app-error';
import { authorize } from './authorize';

const TENANT = 'tenant-a';

function member(overrides: Partial<AuthContext> = {}, perms: Permission[] = ['job.read']) {
  return {
    userId: 'u1',
    sessionId: 's1',
    tenantId: TENANT,
    membershipId: 'm1',
    roleKey: 'operations_manager',
    permissions: new Set(perms),
    branchIds: null,
    customerId: null,
    ...overrides,
  } satisfies AuthContext;
}

function codeOf(fn: () => void) {
  try {
    fn();
    return 'ALLOWED';
  } catch (err) {
    return err instanceof AppError ? err.code : 'UNEXPECTED';
  }
}

describe('authorize (spec §14 decision)', () => {
  it('requires a signed-in caller', () => {
    expect(codeOf(() => authorize(undefined, { permission: 'job.read' }))).toBe('UNAUTHENTICATED');
  });

  it('requires one of the listed permissions', () => {
    const auth = member();
    expect(codeOf(() => authorize(auth, { permission: 'job.cancel' }))).toBe('FORBIDDEN');
    expect(codeOf(() => authorize(auth, { permission: ['job.cancel', 'job.read'] }))).toBe(
      'ALLOWED',
    );
  });

  it('reports other tenants’ records as not found', () => {
    const resource = { tenantId: 'tenant-b' };
    expect(codeOf(() => authorize(member(), { permission: 'job.read', resource }))).toBe(
      'NOT_FOUND',
    );
  });

  it('applies branch restrictions on top of the permission', () => {
    const auth = member({ branchIds: ['branch-1'] });
    const inBranch = { tenantId: TENANT, branchId: 'branch-1' };
    const otherBranch = { tenantId: TENANT, branchId: 'branch-2' };
    expect(codeOf(() => authorize(auth, { permission: 'job.read', resource: inBranch }))).toBe(
      'ALLOWED',
    );
    expect(codeOf(() => authorize(auth, { permission: 'job.read', resource: otherBranch }))).toBe(
      'NOT_FOUND',
    );
  });

  it('lets all-branch members see any branch', () => {
    const resource = { tenantId: TENANT, branchId: 'branch-9' };
    expect(codeOf(() => authorize(member(), { permission: 'job.read', resource }))).toBe('ALLOWED');
  });

  it('limits customer-portal users to records shared with their customer', () => {
    const auth = member({ customerId: 'cust-1' });
    const own = { tenantId: TENANT, customerId: 'cust-1' };
    const other = { tenantId: TENANT, customerId: 'cust-2' };
    const unshared = { tenantId: TENANT };
    expect(codeOf(() => authorize(auth, { permission: 'job.read', resource: own }))).toBe(
      'ALLOWED',
    );
    expect(codeOf(() => authorize(auth, { permission: 'job.read', resource: other }))).toBe(
      'NOT_FOUND',
    );
    expect(codeOf(() => authorize(auth, { permission: 'job.read', resource: unshared }))).toBe(
      'NOT_FOUND',
    );
  });

  it('checks the resource state', () => {
    const auth = member({}, ['job.cancel']);
    const state = { current: 'COMPLETED', allowed: ['SCHEDULED', 'ASSIGNED'] };
    expect(codeOf(() => authorize(auth, { permission: 'job.cancel', state }))).toBe(
      'INVALID_TRANSITION',
    );
  });
});
