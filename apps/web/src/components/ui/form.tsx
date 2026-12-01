'use client';

import { useSyncExternalStore, type FormHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const noop = () => () => {};

/** False during server render and hydration, true once React controls the page. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/**
 * Form for API-backed client forms.
 *
 * - Controls stay disabled until the page is interactive. Otherwise a fast user
 *   (or a slow phone) could change a field before React takes over, and React
 *   would reset it to its starting value, silently losing the change.
 * - method="post": if submitted before JavaScript runs, values never end up in
 *   the URL, browser history or server logs (e.g. passwords).
 */
export function Form({
  children,
  className,
  disabled = false,
  ...props
}: FormHTMLAttributes<HTMLFormElement> & { disabled?: boolean }) {
  const hydrated = useHydrated();
  // Layout classes go on the fieldset, which holds the fields.
  return (
    <form method="post" noValidate {...props}>
      <fieldset
        disabled={!hydrated || disabled}
        className={cn('m-0 min-w-0 border-0 p-0', className)}
      >
        {children}
      </fieldset>
    </form>
  );
}
