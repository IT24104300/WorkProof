import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ChecklistForm } from '@/features/jobs/components/ChecklistForm';
import { canRecordWork } from '@/features/jobs/rules';
import type { Job, JobChecklist } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Checklist' };

/** The job's checklist in the staff app (spec F6, F8). Answers save one by one, offline too. */
export default async function StaffChecklistPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const me = await requireSession();
  const t = await getTranslations('jobs');
  const { jobId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) notFound();
  const [job, checklist] = await Promise.all([
    serverGet<Job>(`/jobs/${jobId}`),
    serverGet<JobChecklist>(`/jobs/${jobId}/checklist`),
  ]);
  if (!job || !checklist) notFound();
  return (
    <div className="space-y-4">
      <Link
        href={`/staff/jobs/${job.id}`}
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t('backToJob', { job: job.number })}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{t('checklist.title')}</h1>
      <ChecklistForm
        job={job}
        checklist={checklist}
        mode="staff"
        userId={me.user.id}
        editable={canRecordWork(job, me.membership?.permissions.includes('job.update') ?? false)}
        captureBase={`/staff/jobs/${job.id}/capture`}
      />
    </div>
  );
}
