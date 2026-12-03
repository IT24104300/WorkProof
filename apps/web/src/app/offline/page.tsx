import { WifiOff } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { OfflineJobs } from '@/features/staff/components/OfflineJobs';

/**
 * Shown by the service worker (public/sw.js) when a page is opened without a
 * connection, with the jobs and waiting changes kept on this phone (AC-12).
 */
export default async function OfflinePage() {
  const t = await getTranslations('offlinePage');

  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <WifiOff aria-hidden className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t('body')}</p>
        <a
          href="/staff"
          className="mt-6 inline-flex h-touch items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          {t('retry')}
        </a>
        <OfflineJobs />
      </div>
    </main>
  );
}
