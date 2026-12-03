'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ApiError, api } from '@/lib/api-client';
import { perform } from '@/offline/queue';
import { setJob } from './store';
import type { Job } from './types';

export interface JobActionResult<T> {
  ok: boolean;
  /** Kept on the device and sent later (staff app, no connection). */
  queued?: boolean;
  data?: T;
}

/**
 * Sends one change to a job. In the staff app every change goes through the
 * offline queue (it waits on the phone when there is no signal); in the company
 * console it is sent directly. A confirmed job comes back into the page at once.
 */
export function useJobAction(
  job: { id: string; number: string },
  mode: 'staff' | 'company',
  userId: string,
) {
  const t = useTranslations('errors');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [queued, setQueued] = useState(false);

  async function run<T = Job>(
    label: string,
    method: 'POST' | 'PATCH' | 'PUT',
    path: string,
    body: unknown,
  ): Promise<JobActionResult<T>> {
    setBusy(true);
    setError(null);
    setQueued(false);
    try {
      let data: T;
      if (mode === 'staff') {
        const out = await perform<T>({
          userId,
          label: `${label} · ${job.number}`,
          jobId: job.id,
          method,
          path,
          body,
        });
        if (!out.sent) {
          setQueued(true);
          return { ok: true, queued: true };
        }
        data = out.data;
      } else {
        data = await api.send<T>(method, path, body);
      }
      if (data && typeof data === 'object' && 'allowedTransitions' in data)
        setJob(data as unknown as Job);
      // The timeline beside the page is server-rendered: refresh it in the background.
      router.refresh();
      return { ok: true, data };
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(500, 'INTERNAL_ERROR', t('generic')));
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }

  return { run, busy, error, queued, clearError: () => setError(null) };
}
