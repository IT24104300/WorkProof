'use client';

import { RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Alert } from './Alert';

/**
 * Error state (spec §10): plain-language message, a retry, and the reference
 * support can look up. Never shows stack traces or raw server messages.
 */
export function ErrorState({ reference, onRetry }: { reference?: string; onRetry?: () => void }) {
  const t = useTranslations('states');
  return (
    <div className="space-y-4">
      <Alert tone="error" title={t('errorTitle')}>
        <p>{t('errorBody')}</p>
        {reference && (
          <p className="mt-2 text-xs">
            {t('errorReference')} <code className="select-all">{reference}</code>
          </p>
        )}
      </Alert>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden className="size-4" />
          {t('retry')}
        </Button>
      )}
    </div>
  );
}
