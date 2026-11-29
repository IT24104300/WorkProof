import { Camera, Plus } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { canAccess } from '@workproof/shared';
import { getViewerAccess } from '@/lib/viewer';

/**
 * Staff home (My work). Capture evidence and new job are one tap from here, so both
 * stay within two taps (spec §5 navigation rules).
 */
export default async function StaffHomePage() {
  const t = await getTranslations('staff');
  const access = await getViewerAccess('staff');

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

  return (
    <div className="mx-auto max-w-lg space-y-6">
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

      <section aria-labelledby="today-heading">
        <h2 id="today-heading" className="text-sm font-semibold">
          {t('today')}
        </h2>
        {/* TODO(F8): list the viewer's assigned jobs for today. */}
        <p className="mt-2 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {t('noJobs')}
        </p>
      </section>
    </div>
  );
}
