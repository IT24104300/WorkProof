import type { Job } from './types';

/** Statuses in which staff record work: tasks, checklist answers, evidence. */
export const WORKING_STATUSES = ['ACCEPTED', 'IN_PROGRESS', 'ON_HOLD', 'REWORK_REQUIRED'];
/** Statuses in which managers may still change the job. */
export const EDITABLE_STATUSES = ['DRAFT', 'SCHEDULED', 'ASSIGNED', ...WORKING_STATUSES];

/** Whether this person may tick tasks and answer the checklist now (the API checks again). */
export function canRecordWork(job: Pick<Job, 'status' | 'isAssignee'>, canUpdate: boolean) {
  if (canUpdate && EDITABLE_STATUSES.includes(job.status)) return true;
  return job.isAssignee && WORKING_STATUSES.includes(job.status);
}
