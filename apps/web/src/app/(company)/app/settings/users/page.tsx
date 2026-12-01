import type { Metadata } from 'next';
import type { Branch } from '@/features/company/types';
import { InvitePanel } from '@/features/team/components/InvitePanel';
import { MemberList } from '@/features/team/components/MemberList';
import { memberListQuery } from '@/features/team/list-query';
import type { Invitation, Member, Role } from '@/features/team/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Users' };

/** Settings → Users: invitations and everyone's access (spec F2). */
export default async function UsersSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const me = await requireSession();
  const canInvite = (me.membership?.permissions ?? []).includes('user.invite');
  const query = memberListQuery(await searchParams);

  const [members, roles, branches, invitations] = await Promise.all([
    serverGet<Member[]>(`/users?${query}`).then((m) => m ?? []),
    canInvite ? serverGet<Role[]>('/roles').then((r) => r ?? []) : Promise.resolve([]),
    canInvite
      ? serverGet<Branch[]>('/branches?limit=100').then((b) => b ?? [])
      : Promise.resolve([]),
    canInvite ? serverGet<Invitation[]>('/invitations').then((i) => i ?? []) : Promise.resolve([]),
  ]);

  return (
    <div className="max-w-4xl space-y-8">
      <InvitePanel
        roles={roles}
        branches={branches}
        invitations={invitations}
        canInvite={canInvite}
        emailVerified={me.user.emailVerified}
      />
      <MemberList members={members} />
    </div>
  );
}
