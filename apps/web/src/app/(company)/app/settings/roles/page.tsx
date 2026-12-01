import type { Metadata } from 'next';
import { RolesManager } from '@/features/team/components/RolesManager';
import type { PermissionInfo, Role } from '@/features/team/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Roles' };

/** Settings → Roles (spec F2, B3). */
export default async function RolesSettingsPage() {
  const me = await requireSession();
  const [roles, catalogue] = await Promise.all([
    serverGet<Role[]>('/roles').then((r) => r ?? []),
    serverGet<PermissionInfo[]>('/permissions').then((p) => p ?? []),
  ]);
  const mine = me.membership?.permissions ?? [];
  return (
    <RolesManager
      roles={roles}
      catalogue={catalogue}
      mine={mine}
      canManage={mine.includes('role.manage')}
    />
  );
}
