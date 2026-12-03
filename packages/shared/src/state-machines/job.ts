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
  // Paused on site (waiting for parts, access, the customer) and resumed later.
  IN_PROGRESS: ['ON_HOLD', 'SUBMITTED', 'CANCELLED'],
  ON_HOLD: ['IN_PROGRESS', 'CANCELLED'],
  SUBMITTED: ['AWAITING_APPROVAL', 'COMPLETED', 'CANCELLED'],
  AWAITING_APPROVAL: ['COMPLETED', 'REWORK_REQUIRED', 'CANCELLED'],
  REWORK_REQUIRED: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};

/** Statuses where work is still open: these can be cancelled and count as active. */
export const ACTIVE_JOB_STATUSES: readonly JobStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'SUBMITTED',
  'AWAITING_APPROVAL',
  'REWORK_REQUIRED',
];

/** Statuses in which assigned staff are expected on site (used for clashes and overdue checks). */
export const SCHEDULED_WORK_STATUSES: readonly JobStatus[] = [
  'SCHEDULED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'REWORK_REQUIRED',
];

/** Target statuses that must carry a reason. */
export const REASON_REQUIRED: ReadonlySet<JobStatus> = new Set(['CANCELLED', 'REWORK_REQUIRED']);

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return JOB_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: JobStatus): readonly JobStatus[] {
  return JOB_TRANSITIONS[from];
}
