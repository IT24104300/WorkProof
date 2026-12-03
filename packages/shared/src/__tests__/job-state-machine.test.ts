import { describe, expect, it } from 'vitest';
import { JOB_STATUSES } from '../constants/statuses';
import { JOB_TRANSITIONS, canTransition } from '../state-machines/job';

describe('job state machine', () => {
  it('defines transitions for every status', () => {
    for (const s of JOB_STATUSES) expect(JOB_TRANSITIONS[s]).toBeDefined();
  });

  it('allows the happy path', () => {
    const path = [
      'DRAFT',
      'SCHEDULED',
      'ASSIGNED',
      'ACCEPTED',
      'IN_PROGRESS',
      'SUBMITTED',
      'AWAITING_APPROVAL',
      'COMPLETED',
    ] as const;
    for (let i = 1; i < path.length; i++) {
      expect(canTransition(path[i - 1]!, path[i]!)).toBe(true);
    }
  });

  it('loops rework back to in progress', () => {
    expect(canTransition('AWAITING_APPROVAL', 'REWORK_REQUIRED')).toBe(true);
    expect(canTransition('REWORK_REQUIRED', 'IN_PROGRESS')).toBe(true);
  });

  it('pauses and resumes work on site', () => {
    expect(canTransition('IN_PROGRESS', 'ON_HOLD')).toBe(true);
    expect(canTransition('ON_HOLD', 'IN_PROGRESS')).toBe(true);
    expect(canTransition('ON_HOLD', 'SUBMITTED')).toBe(false);
  });

  it('rejects skipping states and leaving terminal states', () => {
    expect(canTransition('DRAFT', 'COMPLETED')).toBe(false);
    expect(canTransition('COMPLETED', 'IN_PROGRESS')).toBe(false);
    expect(JOB_TRANSITIONS.ARCHIVED).toHaveLength(0);
  });
});
