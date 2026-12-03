import type { RequiredEvidenceRule } from '@workproof/shared';
import type { ErrorDetail } from '../../common/errors/app-error';
import type { JobDetailRow } from './jobs.repository';

type Item = NonNullable<JobDetailRow['checklist']>['items'][number];

/** Whether a checklist answer counts as done for its item type. */
export function isAnswered(item: { responseType: string }, response: unknown): boolean {
  switch (item.responseType) {
    case 'CHECKBOX':
      return response === true;
    case 'YES_NO':
      return typeof response === 'boolean';
    case 'NUMBER':
      return typeof response === 'number' && Number.isFinite(response);
    default:
      return typeof response === 'string' && response.trim() !== '';
  }
}

/** Refuses an answer of the wrong shape for its item (null clears an answer). */
export function answerProblem(
  item: { responseType: string; options: unknown },
  response: unknown,
): string | null {
  if (response === null) return null;
  switch (item.responseType) {
    case 'CHECKBOX':
    case 'YES_NO':
      return typeof response === 'boolean' ? null : 'expected_yes_no';
    case 'NUMBER':
      return typeof response === 'number' && Number.isFinite(response) ? null : 'expected_number';
    case 'DATE':
      return typeof response === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(response)
        ? null
        : 'expected_date';
    case 'SELECT': {
      const options = Array.isArray(item.options) ? (item.options as string[]) : [];
      return typeof response === 'string' && options.includes(response) ? null : 'expected_option';
    }
    default:
      return typeof response === 'string' ? null : 'expected_text';
  }
}

const KIND_OF: Record<RequiredEvidenceRule['type'], (mime: string) => boolean> = {
  photo: (m) => m.startsWith('image/'),
  video: (m) => m.startsWith('video/'),
  document: (m) => m === 'application/pdf',
};

/**
 * Everything still missing before the work can be submitted (spec §6.4, AC-07):
 * required tasks, required checklist answers, photos required by checklist items,
 * and the job's required evidence rules. Empty = ready to submit.
 */
export function workProblems(job: JobDetailRow): ErrorDetail[] {
  const problems: ErrorDetail[] = [];

  for (const t of job.tasks) {
    if (t.required && t.status !== 'DONE') {
      problems.push({ field: 'tasks', issue: 'task_open', meta: { taskId: t.id, title: t.title } });
    }
  }

  const answers = new Map(job.responses.map((r) => [r.itemId, r.response]));
  const items: Item[] = job.checklist?.items ?? [];
  for (const item of items) {
    if (item.required && !isAnswered(item, answers.get(item.id))) {
      problems.push({
        field: 'checklist',
        issue: 'checklist_item_open',
        meta: { itemId: item.id, label: item.label },
      });
    }
    if (item.evidenceRequired && !job.evidence.some((e) => e.checklistItemId === item.id)) {
      problems.push({
        field: 'evidence',
        issue: 'checklist_photo_missing',
        meta: { itemId: item.id, label: item.label },
      });
    }
  }

  const rules = Array.isArray(job.requiredEvidence)
    ? (job.requiredEvidence as RequiredEvidenceRule[])
    : [];
  for (const rule of rules) {
    const have = job.evidence.filter(
      (e) =>
        KIND_OF[rule.type]?.(e.mediaType) &&
        (rule.visibility !== 'customer' || e.visibility === 'CUSTOMER_VISIBLE'),
    ).length;
    if (have < rule.minimumCount) {
      problems.push({
        field: 'evidence',
        issue: 'evidence_missing',
        meta: { type: rule.type, visibility: rule.visibility, needed: rule.minimumCount, have },
      });
    }
  }
  return problems;
}
