'use client';

import { useTranslations } from 'next-intl';
import { JobStatusBadge } from '@/components/shared/StatusBadge';
import { useJob } from '../store';
import type { Job } from '../types';

/** Status, people and next action for the top of the job page; live as the job changes. */
export function LiveJobStatus({ job: initial }: { job: Job }) {
  const job = useJob(initial);
  const t = useTranslations('jobs');
  return (
    <span className="flex flex-wrap items-center gap-2" data-testid="job-status">
      <JobStatusBadge status={job.status} />
      {job.overdue && (
        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
          {t('overdue')}
        </span>
      )}
    </span>
  );
}

export function LiveJobPeople({ job: initial }: { job: Job }) {
  const job = useJob(initial);
  const t = useTranslations('jobs');
  if (job.assignees.length === 0)
    return <span className="text-muted-foreground">{t('nobody')}</span>;
  return <span>{job.assignees.map((a) => a.name ?? t('formerMember')).join(', ')}</span>;
}

/** The one thing to do next, in words (spec §5: every detail page shows the next action). */
export function nextActionKey(job: Job): string {
  if (job.status === 'DRAFT') return job.scheduledStart ? 'next.schedule' : 'next.setTime';
  if (job.status === 'SCHEDULED') return 'next.assign';
  if (job.status === 'ASSIGNED') return 'next.accept';
  if (job.status === 'ACCEPTED') return 'next.start';
  if (job.status === 'IN_PROGRESS')
    return job.openRequirements.length ? 'next.finishWork' : 'next.submit';
  if (job.status === 'ON_HOLD') return 'next.resume';
  if (job.status === 'SUBMITTED') return 'next.close';
  if (job.status === 'AWAITING_APPROVAL') return 'next.review';
  if (job.status === 'REWORK_REQUIRED') return 'next.rework';
  if (job.status === 'COMPLETED') return 'next.archive';
  return 'next.none';
}

export function LiveNextAction({ job: initial }: { job: Job }) {
  const job = useJob(initial);
  const t = useTranslations('jobs');
  return <span>{t(nextActionKey(job))}</span>;
}
