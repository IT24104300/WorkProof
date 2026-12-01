'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert } from '@/components/shared/Alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Field, Input } from '@/components/ui/field';
import { api } from '@/lib/api-client';
import { useApiForm } from '../use-api-form';

/** "Forgot password": always shows the same confirmation, whether or not the account exists. */
export function ForgotPasswordForm() {
  const t = useTranslations('auth.forgot');
  const { busy, formError, fieldErrors, run } = useApiForm();
  const [sent, setSent] = useState(false);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get('email');
    void run(async () => {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    });
  }

  if (sent)
    return (
      <Alert tone="success" title={t('sentTitle')} className="mt-6">
        {t('sentBody')}
      </Alert>
    );

  return (
    <Form className="mt-6 space-y-4" onSubmit={onSubmit}>
      {formError && <Alert tone="error" title={formError} />}
      <Field label={t('email')} error={fieldErrors.email}>
        {(a) => (
          <Input
            id={a.id}
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-invalid={a.invalid}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Button type="submit" className="w-full" disabled={busy} aria-busy={busy}>
        {t('submit')}
      </Button>
    </Form>
  );
}

/** Choose a new password from the emailed link. */
export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations('auth.reset');
  const router = useRouter();
  const { busy, formError, fieldErrors, run } = useApiForm();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get('password');
    void run(async () => {
      await api.post('/auth/reset-password', { token, password });
      router.replace('/login?reset=1');
    });
  }

  const linkProblem = fieldErrors.token;
  return (
    <Form className="mt-6 space-y-4" onSubmit={onSubmit}>
      {formError && <Alert tone="error" title={formError} />}
      {linkProblem && (
        <Alert tone="error" title={linkProblem}>
          <Link href="/forgot-password" className="text-primary underline">
            {t('newLink')}
          </Link>
        </Alert>
      )}
      <Field label={t('password')} hint={t('passwordHint')} error={fieldErrors.password}>
        {(a) => (
          <Input
            id={a.id}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            aria-invalid={a.invalid}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Button type="submit" className="w-full" disabled={busy} aria-busy={busy}>
        {t('submit')}
      </Button>
    </Form>
  );
}

/** Confirms the email address as soon as the page opens from the emailed link. */
export function VerifyEmailStatus({ token }: { token: string }) {
  const t = useTranslations('auth.verify');
  const [state, setState] = useState<'working' | 'done' | 'failed'>(token ? 'working' : 'failed');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .post('/auth/verify-email', { token })
      .then(() => setState('done'))
      .catch(() => setState('failed'));
  }, [token]);

  if (state === 'working') {
    return (
      <p role="status" className="mt-6 text-sm text-muted-foreground">
        {t('working')}
      </p>
    );
  }
  return state === 'done' ? (
    <div className="mt-6 space-y-4">
      <Alert tone="success" title={t('doneTitle')}>
        {t('doneBody')}
      </Alert>
      <Link href="/app/overview" className="text-sm font-medium text-primary hover:underline">
        {t('continue')}
      </Link>
    </div>
  ) : (
    <Alert tone="error" title={t('failedTitle')} className="mt-6">
      {t('failedBody')}
    </Alert>
  );
}
