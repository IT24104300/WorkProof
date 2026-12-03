import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { JobTable } from '@/features/jobs/components/JobTable';
import type { JobSummary } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Approvals' };

/** Work waiting for a decision: submitted and awaiting approval. */
export default async function ApprovalsPage() {
  const me = await requireSession();
  const t = await getTranslations('jobs.review');
  const jobs =
    (await serverGet<JobSummary[]>('/jobs?status=SUBMITTED,AWAITING_APPROVAL&limit=100')) ?? [];
  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title={t('listTitle')} description={t('listDescription')} />
      <JobTable
        jobs={jobs}
        timeZone={me.activeTenant.timezone}
        emptyTitle={t('emptyTitle')}
        emptyBody={t('emptyBody')}
      />
    </div>
  );
}
