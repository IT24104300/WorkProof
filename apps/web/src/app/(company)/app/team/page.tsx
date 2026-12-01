import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { MemberList } from '@/features/team/components/MemberList';
import { memberListQuery } from '@/features/team/list-query';
import type { Member } from '@/features/team/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Team' };

/** Team directory (spec F2: /app/team). */
export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const me = await requireSession();
  const t = await getTranslations('team');
  const members =
    (await serverGet<Member[]>(`/users?${memberListQuery(await searchParams)}`)) ?? [];
  const canInvite = me.membership?.permissions.includes('user.invite');

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          canInvite ? (
            <Link
              href="/app/settings/users"
              className="inline-flex h-touch items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {t('inviteButton')}
            </Link>
          ) : undefined
        }
      />
      <MemberList members={members} />
    </div>
  );
}
