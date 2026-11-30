'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

/** Shown by each surface's loading.tsx while a page's data loads. */
export function RouteLoading() {
  const t = useTranslations('states');
  return <LoadingState label={t('loading')} />;
}

/**
 * Shown by each surface's error.tsx when a page fails. The digest is the
 * reference Next.js logs on the server, so support can find the real error.
 */
export function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // F-later: report to Sentry (spec §17). Never show the raw message to users.
    console.error(error);
  }, [error]);

  return <ErrorState reference={error.digest} onRetry={reset} />;
}
