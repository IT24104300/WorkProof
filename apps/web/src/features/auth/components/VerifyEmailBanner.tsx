'use client';

import { MailWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api-client';

/** Reminds owners to confirm their email (needed before sensitive actions, spec §14). */
export function VerifyEmailBanner({ email }: { email: string }) {
  const t = useTranslations('account');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-warning/40 bg-warning/10 px-4 py-2 text-sm md:px-8"
    >
      <MailWarning aria-hidden className="size-4 shrink-0" />
      <span>{t('verifyBanner', { email })}</span>
      {state === 'sent' ? (
        <span className="font-medium">{t('verifySent')}</span>
      ) : (
        <button
          type="button"
          className="font-medium text-primary underline disabled:opacity-50"
          disabled={state === 'sending'}
          onClick={() => {
            setState('sending');
            api
              .post('/auth/resend-verification')
              .then(() => setState('sent'))
              .catch(() => setState('idle'));
          }}
        >
          {t('verifyResend')}
        </button>
      )}
    </div>
  );
}
