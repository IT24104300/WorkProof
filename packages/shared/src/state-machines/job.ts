import type { JobStatus } from '../constants/statuses';

/**
 * Allowed job transitions (spec §7). The web app uses this for UI hints only;
 * the API is the authority and also checks the actor and the guards.
 */
export const JOB_TRANSITIONS: Readonly<Record<JobStatus, readonly JobStatus[]>> = {
  DRAFT: ['SCHEDULED', 'CANCELLED'],
  SCHEDULED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['AWAITING_APPROVAL', 'COMPLETED', 'CANCELLED'],
  AWAITING_APPROVAL: ['COMPLETED', 'REWORK_REQUIRED', 'CANCELLED'],
  REWORK_REQUIRED: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};

/** Target statuses that must carry a reason. */
export const REASON_REQUIRED: ReadonlySet<JobStatus> = new Set(['CANCELLED', 'REWORK_REQUIRED']);

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return JOB_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: JobStatus): readonly JobStatus[] {
  return JOB_TRANSITIONS[from];
}
