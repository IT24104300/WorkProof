'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';

/**
 * Phase 0: layout only. Submission is blocked so credentials never land in a URL.
 * F1: validate with `loginSchema` from @workproof/shared, POST to /api/v1/auth/login,
 * show field errors from the API error format, then redirect.
 */
export function LoginForm() {
  const t = useTranslations('auth.login');

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium">
          {t('email')}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-touch w-full rounded-md border border-input bg-background px-3 text-base"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium">
            {t('password')}
          </label>
          <Link href="/forgot-password" className="text-sm text-primary hover:underline">
            {t('forgot')}
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-touch w-full rounded-md border border-input bg-background px-3 text-base"
        />
      </div>

      <button
        type="submit"
        className="h-touch w-full rounded-md bg-primary font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t('submit')}
      </button>
    </form>
  );
}
