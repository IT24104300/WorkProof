import type { Prisma } from '@workproof/db';
import {
  ACTIVE_JOB_STATUSES,
  REASON_REQUIRED,
  canTransition,
  type JobStatus,
  type Permission,
} from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import type { AuthContext } from '../../types/express';

/**
 * Which jobs a person may see (spec §14, AC-04):
 * - job.read: every job in their branches (all jobs if they work across branches);
 * - job.read_assigned only: jobs they are currently assigned to.
 * Anything else is "not found", never "forbidden", so ids reveal nothing.
 */
export function jobScope(auth: AuthContext): Prisma.JobWhereInput {
  if (auth.customerId !== null) throw AppError.forbidden();
  const assignedToMe: Prisma.JobWhereInput = {
    assignments: { some: { userId: auth.userId, assignmentStatus: { not: 'REMOVED' } } },
  };
  if (auth.permissions.has('job.read')) {
    if (auth.branchIds === null) return { tenantId: auth.tenantId };
    return {
      tenantId: auth.tenantId,
      OR: [{ branchId: { in: [...auth.branchIds] } }, assignedToMe],
    };
  }
  if (auth.permissions.has('job.read_assigned'))
    return { tenantId: auth.tenantId, ...assignedToMe };
  throw AppError.forbidden();
}

export interface JobFacts {
  status: JobStatus;
  scheduledStart: Date | null;
  scheduledEnd: Date | null;
  approvalPolicy: string;
  /** The caller is one of the job's current assignees. */
  isAssignee: boolean;
  activeAssignees: number;
}

interface Rule {
  /** Any one of these grants the move. */
  permissions: readonly Permission[];
  /** Only the people doing the work (a manager with `managerPermission` may also). */
  assigneeOnly?: boolean;
  managerPermission?: Permission;
}

/** Who may make each move (spec §7 transition table). Keyed by "FROM>TO"; "*>TO" applies from any state. */
const RULES: Record<string, Rule> = {
  'DRAFT>SCHEDULED': { permissions: ['job.update', 'job.create'] },
  'SCHEDULED>ASSIGNED': { permissions: ['job.assign'] },
  'ASSIGNED>ACCEPTED': { permissions: ['job.start'], assigneeOnly: true },
  'ACCEPTED>IN_PROGRESS': { permissions: ['job.start'], assigneeOnly: true },
  'IN_PROGRESS>ON_HOLD': {
    permissions: ['job.start', 'job.update'],
    assigneeOnly: true,
    managerPermission: 'job.update',
  },
  'ON_HOLD>IN_PROGRESS': {
    permissions: ['job.start', 'job.update'],
    assigneeOnly: true,
    managerPermission: 'job.update',
  },
  'IN_PROGRESS>SUBMITTED': {
    permissions: ['job.start', 'job.close'],
    assigneeOnly: true,
    managerPermission: 'job.close',
  },
  'SUBMITTED>AWAITING_APPROVAL': { permissions: ['job.close', 'approval.request'] },
  'SUBMITTED>COMPLETED': { permissions: ['job.close'] },
  'AWAITING_APPROVAL>COMPLETED': { permissions: ['approval.review'] },
  'AWAITING_APPROVAL>REWORK_REQUIRED': { permissions: ['approval.review'] },
  'REWORK_REQUIRED>IN_PROGRESS': {
    permissions: ['job.start', 'job.assign'],
    assigneeOnly: true,
    managerPermission: 'job.assign',
  },
  'COMPLETED>ARCHIVED': { permissions: ['job.close'] },
  'CANCELLED>ARCHIVED': { permissions: ['job.close'] },
  '*>CANCELLED': { permissions: ['job.cancel'] },
};

function ruleFor(from: JobStatus, to: JobStatus): Rule | undefined {
  return RULES[`${from}>${to}`] ?? (to === 'CANCELLED' ? RULES['*>CANCELLED'] : undefined);
}

/** Whether this person may move the job to `to` now (ignores reasons and work checks). */
export function mayTransition(auth: AuthContext, job: JobFacts, to: JobStatus): boolean {
  if (!canTransition(job.status, to)) return false;
  if (to === 'CANCELLED' && !ACTIVE_JOB_STATUSES.includes(job.status)) return false;
  const rule = ruleFor(job.status, to);
  if (!rule || !rule.permissions.some((p) => auth.permissions.has(p))) return false;
  if (rule.assigneeOnly && !job.isAssignee) {
    return !!rule.managerPermission && auth.permissions.has(rule.managerPermission);
  }
  return true;
}

/**
 * The full check for a move: allowed path (never an arbitrary status string),
 * actor, reason, and the guards from the spec's transition table. Work rules
 * for submission (tasks, checklist, evidence) are checked by the service.
 */
export function assertTransition(
  auth: AuthContext,
  job: JobFacts,
  to: JobStatus,
  reason: string | undefined,
) {
  if (!canTransition(job.status, to)) {
    throw new AppError(
      'INVALID_TRANSITION',
      `A job that is ${label(job.status)} cannot be moved to ${label(to)}.`,
    );
  }
  if (!mayTransition(auth, job, to)) {
    const rule = ruleFor(job.status, to);
    if (rule?.assigneeOnly && rule.permissions.some((p) => auth.permissions.has(p))) {
      throw new AppError('FORBIDDEN', 'Only the people assigned to this job can do this.');
    }
    throw AppError.forbidden();
  }
  if (REASON_REQUIRED.has(to) && !reason) {
    throw new AppError('VALIDATION_ERROR', 'Please give a reason.', [
      { field: 'reason', issue: 'required' },
    ]);
  }
  if (to === 'SCHEDULED' && (!job.scheduledStart || !job.scheduledEnd)) {
    throw new AppError('VALIDATION_ERROR', 'Set the date and time before scheduling the job.', [
      { field: 'scheduledStart', issue: 'required' },
    ]);
  }
  if (to === 'ASSIGNED' && job.activeAssignees === 0) {
    throw new AppError('VALIDATION_ERROR', 'Assign someone to the job first.', [
      { field: 'userIds', issue: 'required' },
    ]);
  }
  if (to === 'AWAITING_APPROVAL' && job.approvalPolicy === 'NONE') {
    throw new AppError('INVALID_TRANSITION', 'This job does not need approval.');
  }
}

/** Every status the person could move the job to now (the buttons the app shows). */
export function allowedTransitions(auth: AuthContext, job: JobFacts, all: readonly JobStatus[]) {
  return all.filter((to) => to !== job.status && mayTransition(auth, job, to));
}

const label = (s: JobStatus) => s.toLowerCase().replace(/_/g, ' ');

/** Statuses in which the job's details can still be edited. */
export const EDITABLE: readonly JobStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'REWORK_REQUIRED',
];

/** Statuses in which staff record work: tasks, checklist answers, evidence. */
export const WORKING: readonly JobStatus[] = [
  'ACCEPTED',
  'IN_PROGRESS',
  'ON_HOLD',
  'REWORK_REQUIRED',
];
