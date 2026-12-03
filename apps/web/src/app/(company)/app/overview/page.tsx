import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { OnboardingChecklist } from '@/features/company/components/OnboardingChecklist';
import type { Onboarding } from '@/features/company/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

interface OverviewData {
  meta: { timeZone: string; currency: string; generatedAt: string };
  pipeline: Record<string, number>;
  jobsToday: number;
  overdueJobs: number;
  pendingApprovals: number;
  receivables: { outstanding: string; overdue: string } | null;
}

const PIPELINE = [
  'DRAFT',
  'SCHEDULED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'SUBMITTED',
  'AWAITING_APPROVAL',
  'REWORK_REQUIRED',
  'COMPLETED',
];

/** Company overview (spec F13: KPIs, job pipeline, overdue work, approvals, receivables). */
export default async function OverviewPage() {
  const me = await requireSession();
  const t = await getTranslations('overview');
  const tn = await getTranslations('nav');
  const ts = await getTranslations('status.job');
  const perms = me.membership?.permissions ?? [];
  const [onboarding, data] = await Promise.all([
    perms.includes('company.read')
      ? serverGet<Onboarding>('/company/onboarding')
      : Promise.resolve(null),
    serverGet<OverviewData>('/reports/overview'),
  ]);

  const kpis = data
    ? [
        { label: t('jobsToday'), value: String(data.jobsToday), href: '/app/calendar?view=day' },
        {
          label: t('overdue'),
          value: String(data.overdueJobs),
          href: '/app/jobs',
          alert: data.overdueJobs > 0,
        },
        { label: t('approvals'), value: String(data.pendingApprovals), href: '/app/approvals' },
        ...(data.receivables
          ? [
              {
                label: t('outstanding'),
                value: `${data.receivables.outstanding} ${data.meta.currency}`,
                href: '/app/invoices',
              },
              {
                label: t('overdueMoney'),
                value: `${data.receivables.overdue} ${data.meta.currency}`,
                href: '/app/invoices?status=OVERDUE',
                alert: Number(data.receivables.overdue) > 0,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title={tn('overview')} description={me.activeTenant.name} />
      {onboarding && onboarding.completed < onboarding.total && (
        <OnboardingChecklist data={onboarding} compact />
      )}
      {data && (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-label={t('kpis')}>
            {kpis.map((k) => (
              <li key={k.label}>
                <Link
                  href={k.href}
                  className={`block rounded-lg border p-4 hover:bg-muted/50 ${k.alert ? 'border-destructive/50' : ''}`}
                >
                  <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums" data-testid="kpi">
                    {k.value}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <section aria-labelledby="pipeline-heading" className="rounded-lg border p-4">
            <h2 id="pipeline-heading" className="text-base font-semibold">
              {t('pipeline')}
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-5">
              {PIPELINE.map((s) => (
                <li key={s} className="rounded-md bg-muted/50 p-3">
                  <Link href={`/app/jobs?status=${s}`} className="block">
                    <p className="text-xs text-muted-foreground">{ts(s)}</p>
                    <p className="text-lg font-semibold tabular-nums">{data.pipeline[s] ?? 0}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">
            {t('meta', {
              timeZone: data.meta.timeZone,
              currency: data.meta.currency,
              when: new Date(data.meta.generatedAt).toLocaleString(),
            })}
          </p>
        </>
      )}
    </div>
  );
}
