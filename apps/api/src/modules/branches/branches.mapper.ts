import type { Branch } from '@prisma/client';

export function toBranchDto(b: Branch) {
  return {
    id: b.id,
    name: b.name,
    address: b.address,
    timezone: b.timezone,
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}
export type BranchDto = ReturnType<typeof toBranchDto>;
