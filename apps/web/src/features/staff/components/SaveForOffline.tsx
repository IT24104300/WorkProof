'use client';

import { useEffect } from 'react';
import { saveSnapshot } from '@/offline/queue';
import type { Job } from '@/features/jobs/types';

/**
 * Keeps a copy of the person's current jobs on the device (spec §18: staff can
 * view cached assigned jobs offline). Only their own jobs, cleared at sign-out.
 */
export function SaveForOffline({ userId, jobs }: { userId: string; jobs: Job[] }) {
  useEffect(() => {
    if (typeof indexedDB === 'undefined') return;
    void saveSnapshot(userId, 'my-jobs', jobs).catch(() => undefined);
  }, [userId, jobs]);
  return null;
}
