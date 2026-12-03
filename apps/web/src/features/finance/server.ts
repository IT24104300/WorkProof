import 'server-only';
import type { JobSummary } from '@/features/jobs/types';
import { serverGet } from '@/lib/server-api';
import type { TaxRate } from './types';

/** What the new quote / invoice forms need. */
export async function documentFormData(perms: string[]) {
  const [customers, taxRates, jobs] = await Promise.all([
    serverGet<{ id: string; name: string }[]>('/customers?limit=100').then((c) => c ?? []),
    serverGet<TaxRate[]>('/tax-rates').then((x) => x ?? []),
    perms.includes('job.read')
      ? serverGet<JobSummary[]>(
          '/jobs?status=COMPLETED,SUBMITTED,AWAITING_APPROVAL,IN_PROGRESS&limit=100',
        ).then((x) => x ?? [])
      : Promise.resolve([] as JobSummary[]),
  ]);
  return { customers, taxRates, jobs };
}
