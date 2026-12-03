import { AlertTriangle, Camera, Clock, Plus } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { canAccess } from '@workproof/shared';
import { JobStatusBadge } from '@/components/shared/StatusBadge';
import { formatTime, todayIn, utcToZoned, formatWhen } from '@/features/jobs/time';
import type { Job, JobSummary } from '@/features/jobs/types';
import { SaveForOffline } from '@/features/staff/components/SaveForOffline';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';
import { getViewerAccess } from '@/lib/viewer';

const ACTIVE = 'SCHEDULED,ASSIGNED,ACCEPTED,IN_PROGRESS,ON_HOLD,REWORK_REQUIRED';

/**
 * Staff home, "My work" (spec F8, §5): today's jobs, the next job, urgent alerts
 * and the sync state (in the layout). Capture evidence and new job are one tap
 * from here, so both stay within two taps.
 */
export default async function StaffHomePage() {
  const me = await requireSession();
  const t = await getTranslations('staff');
  const locale = await getLocale();
  const tz = me.activeTenant.timezone;
  const access = await getViewerAccess('staff');
  const mine = (await serverGet<JobSummary[]>(`/jobs?mine=true&status=${ACTIVE}&limit=50`)) ?? [];

  const today = todayIn(tz);
  const now = new Date().toISOString();
  const working = mine.filter((j) =>
    ['IN_PROGRESS', 'ON_HOLD', 'REWORK_REQUIRED'].includes(j.status),
  );
  const todays = mine.filter(
    (j) =>
      !working.includes(j) && j.scheduledStart && utcToZoned(j.scheduledStart, tz).day === today,
  );
  const next = mine
    .filter(
      (j) =>
        j.scheduledStart && j.scheduledStart > now && !working.includes(j) && !todays.includes(j),
    )
    .sort((a, b) => a.scheduledStart!.localeCompare(b.scheduledStart!))[0];
  const alerts = mine.filter((j) => j.status === 'REWORK_REQUIRED' || j.overdue);

  // Full details of current and today's jobs, kept on the phone for offline reading.
  const forOffline = (
    await Promise.all(
      [...working, ...todays].slice(0, 15).map((j) => serverGet<Job>(`/jobs/${j.id}`)),
    )
  ).filter((j): j is Job => !!j);

  const actions = [
    {
      href: '/staff/capture',
      label: t('captureEvidence'),
      icon: Camera,
      show: canAccess({ permission: 'evidence.upload' }, access),
    },
    {
      href: '/staff/jobs/new',
      label: t('newJob'),
      icon: Plus,
      show: canAccess({ permission: 'job.create' }, access),
    },
  ].filter((a) => a.show);

  const card = (j: JobSummary) => (
    <li key={j.id}>
      <Link
        href={`/staff/jobs/${j.id}`}
        className="block rounded-lg border p-4 hover:bg-muted/50"
        data-testid="staff-job"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">
            <span className="text-muted-foreground">{j.number}</span> {j.title}
          </p>
          <JobStatusBadge status={j.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {j.customer.name}
          {j.site ? ` · ${j.site.address}` : ''}
        </p>
        {j.scheduledStart && j.scheduledEnd && (
          <p className="mt-1 flex items-center gap-1 text-sm">
            <Clock aria-hidden className="size-4" />
            {formatTime(j.scheduledStart, locale, tz)} – {formatTime(j.scheduledEnd, locale, tz)}
          </p>
        )}
      </Link>
    </li>
  );

  return (
    <div className="space-y-6">
      <SaveForOffline userId={me.user.id} jobs={forOffline} />
      <h1 className="text-2xl font-semibold tracking-tight">{t('myWork')}</h1>

      {actions.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {actions.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm font-medium hover:bg-muted"
            >
              <Icon aria-hidden className="size-6 text-primary" />
              {label}
            </Link>
          ))}
        </div>
      )}

      {alerts.length > 0 && (
        <section
          aria-labelledby="alerts-heading"
          className="rounded-lg border border-warning/50 bg-warning/10 p-4"
        >
          <h2 id="alerts-heading" className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle aria-hidden className="size-4" />
            {t('alerts')}
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {alerts.map((j) => (
              <li key={j.id}>
                <Link href={`/staff/jobs/${j.id}`} className="underline-offset-4 hover:underline">
                  {t(j.status === 'REWORK_REQUIRED' ? 'alertRework' : 'alertOverdue', {
                    job: `${j.number} ${j.title}`,
                  })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {working.length > 0 && (
        <section aria-labelledby="working-heading">
          <h2 id="working-heading" className="text-sm font-semibold">
            {t('underWay')}
          </h2>
          <ul className="mt-2 space-y-2">{working.map(card)}</ul>
        </section>
      )}

      <section aria-labelledby="today-heading">
        <h2 id="today-heading" className="text-sm font-semibold">
          {t('today')}
        </h2>
        {todays.length === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            {t('noJobs')}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">{todays.map(card)}</ul>
        )}
      </section>

      {next && (
        <section aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-sm font-semibold">
            {t('nextJob', { when: formatWhen(next.scheduledStart, locale, tz) ?? '' })}
          </h2>
          <ul className="mt-2">{card(next)}</ul>
        </section>
      )}
    </div>
  );
}
