import type { Metadata } from 'next';
import { BranchesManager } from '@/features/company/components/BranchesManager';
import type { Branch } from '@/features/company/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Branches' };

export default async function BranchesSettingsPage() {
  const me = await requireSession();
  const branches = (await serverGet<Branch[]>('/branches?limit=100')) ?? [];
  return (
    <BranchesManager
      branches={branches}
      canManage={me.membership?.permissions.includes('branch.manage') ?? false}
    />
  );
}
