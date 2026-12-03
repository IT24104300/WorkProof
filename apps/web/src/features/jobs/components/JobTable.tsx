import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { Briefcase } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { JobStatusBadge } from '@/components/shared/StatusBadge';
import { formatTime, formatWhen } from '../time';
import type { JobSummary } from '../types';

/** A list of jobs: number, title, customer, when, who and status (spec §5 jobs list). */
export function JobTable({
  jobs,
  timeZone,
  hrefBase = '/app/jobs',
  emptyTitle,
  emptyBody,
}: {
  jobs: JobSummary[];
  timeZone: string;
  hrefBase?: string;
  emptyTitle?: string;
  emptyBody?: string;
}) {
  const t = useTranslations('jobs');
  const locale = useLocale();
  if (jobs.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title={emptyTitle ?? t('emptyTitle')}
        body={emptyBody ?? t('emptyBody')}
      />
    );
  }
  return (
    <ul className="divide-y rounded-lg border" aria-label={t('listLabel')}>
      {jobs.map((j) => (
        <li key={j.id}>
          <Link
            href={`${hrefBase}/${j.id}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-muted/50"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                <span className="text-muted-foreground">{j.number}</span> {j.title}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {j.customer.name}
                {j.site ? ` · ${j.site.address}` : ''}
              </p>
              <p className="text-sm text-muted-foreground">
                {j.scheduledStart && j.scheduledEnd
                  ? `${formatWhen(j.scheduledStart, locale, timeZone)} – ${formatTime(j.scheduledEnd, locale, timeZone)}`
                  : t('unscheduled')}
                {' · '}
                {j.assignees.length
                  ? j.assignees.map((a) => a.name ?? t('formerMember')).join(', ')
                  : t('nobody')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {j.priority === 'URGENT' || j.priority === 'HIGH' ? (
                <span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium">
                  {t(`priority.${j.priority}`)}
                </span>
              ) : null}
              {j.overdue && (
                <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
                  {t('overdue')}
                </span>
              )}
              <JobStatusBadge status={j.status} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
