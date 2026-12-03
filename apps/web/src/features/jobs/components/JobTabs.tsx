import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export type JobTab = 'details' | 'evidence' | 'approval' | 'activity';

/** Sub-pages of a job (spec §5 routes /app/jobs/[jobId]/...). */
export function JobTabs({
  jobId,
  active,
  evidenceCount,
  showApproval,
}: {
  jobId: string;
  active: JobTab;
  evidenceCount: number;
  showApproval: boolean;
}) {
  const t = useTranslations('jobs.tabs');
  const tabs: { key: JobTab; href: string; label: string }[] = [
    { key: 'details', href: `/app/jobs/${jobId}`, label: t('details') },
    {
      key: 'evidence',
      href: `/app/jobs/${jobId}/evidence`,
      label: t('evidence', { count: evidenceCount }),
    },
    ...(showApproval
      ? [{ key: 'approval' as const, href: `/app/jobs/${jobId}/approval`, label: t('approval') }]
      : []),
    { key: 'activity', href: `/app/jobs/${jobId}/activity`, label: t('activity') },
  ];
  return (
    <nav aria-label={t('label')} className="-mx-1 flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? 'page' : undefined}
          className={cn(
            'inline-flex h-touch shrink-0 items-center border-b-2 px-3 text-sm font-medium',
            tab.key === active
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
