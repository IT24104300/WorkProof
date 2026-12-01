import { withTenant } from '@workproof/db';
import type { CreateBranchInput, UpdateBranchInput } from '@workproof/shared';
import { recordActivity } from '../../common/events/activity';
import { AppError } from '../../common/errors/app-error';
import { decodeCursor, toCursorPage } from '../../common/http/pagination';
import type { AuthContext } from '../../types/express';
import { toBranchDto } from './branches.mapper';
import { canManageBranch, canReadBranch } from './branches.policy';
import * as repo from './branches.repository';

export async function list(auth: AuthContext, q: { cursor?: string; limit: number }) {
  return withTenant(auth.tenantId, async (tx) => {
    const rows = await repo.listBranches(
      tx,
      {
        tenantId: auth.tenantId,
        ...(auth.branchIds ? { id: { in: [...auth.branchIds] } } : {}),
      },
      q.limit + 1,
      decodeCursor(q.cursor),
    );
    const page = toCursorPage(rows, q.limit);
    return { ...page, items: page.items.map(toBranchDto) };
  });
}

export async function get(auth: AuthContext, id: string) {
  return withTenant(auth.tenantId, async (tx) => {
    const branch = await repo.findBranch(tx, id);
    if (!branch) throw AppError.notFound('Branch');
    canReadBranch(auth, branch);
    return toBranchDto(branch);
  });
}

export async function create(auth: AuthContext, input: CreateBranchInput, requestId: string) {
  if (auth.branchIds) {
    throw new AppError('FORBIDDEN', 'Only company-wide administrators can add branches.');
  }
  return withTenant(auth.tenantId, async (tx) => {
    const branch = await repo.createBranch(tx, {
      tenantId: auth.tenantId,
      name: input.name,
      address: input.address ?? null,
      timezone: input.timezone ?? null,
    });
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: 'branch',
      entityId: branch.id,
      action: 'branch.created',
      after: toBranchDto(branch),
      requestId,
    });
    return toBranchDto(branch);
  });
}

export async function update(
  auth: AuthContext,
  id: string,
  input: UpdateBranchInput,
  requestId: string,
) {
  return withTenant(auth.tenantId, async (tx) => {
    const existing = await repo.findBranch(tx, id);
    if (!existing) throw AppError.notFound('Branch');
    canManageBranch(auth, existing);
    const branch = await repo.updateBranch(tx, id, input);
    const changed = Object.keys(input) as (keyof UpdateBranchInput)[];
    const before = toBranchDto(existing);
    const after = toBranchDto(branch);
    await recordActivity(tx, {
      tenantId: auth.tenantId,
      actorId: auth.userId,
      entityType: 'branch',
      entityId: branch.id,
      action: 'branch.updated',
      before: Object.fromEntries(changed.map((k) => [k, before[k]])),
      after: Object.fromEntries(changed.map((k) => [k, after[k]])),
      requestId,
    });
    return after;
  });
}
