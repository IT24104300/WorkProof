'use client';

import { useSyncExternalStore } from 'react';
import type { Job } from './types';

/**
 * The job open on screen, shared by the parts of the page that show it (the
 * status at the top, the action buttons, tasks, people). Every confirmed reply
 * from the API updates it at once, so the page never waits for a refresh that
 * may arrive late or out of order.
 */
const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();

export function setJob(job: Job) {
  jobs.set(job.id, job);
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** The latest confirmed version of the job, or the server's copy until there is one. */
export function useJob(initial: Job): Job {
  return useSyncExternalStore(
    subscribe,
    () => jobs.get(initial.id) ?? initial,
    () => initial,
  );
}
