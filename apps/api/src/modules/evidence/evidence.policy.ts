import type { JobStatus } from '@workproof/shared';
import { AppError } from '../../common/errors/app-error';
import type { AuthContext } from '../../types/express';
import { EDITABLE, WORKING } from '../jobs/jobs.policy';

/**
 * Who may add evidence to a job: the assigned staff while the work is under way,
 * or a manager (job.update) while the job is open.
 */
export function assertCanUpload(
  auth: AuthContext,
  job: { status: string; assignments: { userId: string }[] },
) {
  if (!auth.permissions.has('evidence.upload')) throw AppError.forbidden();
  const status = job.status as JobStatus;
  const assignee = job.assignments.some((a) => a.userId === auth.userId);
  if (auth.permissions.has('job.update') && EDITABLE.includes(status)) return;
  if (assignee && WORKING.includes(status)) return;
  if (!assignee && !auth.permissions.has('job.update')) {
    throw new AppError('FORBIDDEN', 'Only the people assigned to this job can add evidence.');
  }
  throw new AppError('INVALID_TRANSITION', 'Evidence can only be added while the job is open.');
}

/**
 * The file's real type from its first bytes, so a renamed file is caught
 * (spec §19 malicious upload). Returns the family the bytes belong to.
 */
export function sniff(head: Buffer): 'jpeg' | 'png' | 'webp' | 'pdf' | 'iso-bmff' | 'webm' | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg';
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'png';
  }
  if (
    head.subarray(0, 4).toString('latin1') === 'RIFF' &&
    head.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  if (head.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  // HEIC photos and MP4/MOV videos share the ISO base media format ("ftyp" box).
  if (head.subarray(4, 8).toString('latin1') === 'ftyp') return 'iso-bmff';
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'webm';
  return null;
}

const FAMILY: Record<string, ReturnType<typeof sniff>> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'image/heic': 'iso-bmff',
  'video/mp4': 'iso-bmff',
  'video/quicktime': 'iso-bmff',
  'video/webm': 'webm',
};

export function bytesMatchType(mediaType: string, head: Buffer) {
  const family = sniff(head);
  return family !== null && FAMILY[mediaType] === family;
}
