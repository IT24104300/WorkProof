import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ChecklistsManager } from '@/features/jobs/components/JobSetupManagers';
import type { ChecklistTemplate, JobType } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Checklists' };

/** Settings > Checklists (spec F6: /app/settings/checklists). */
export default async function ChecklistsPage() {
  const me = await requireSession();
  const t = await getTranslations('jobSetup.checklists');
  const [checklists, jobTypes] = await Promise.all([
    serverGet<ChecklistTemplate[]>('/checklists').then((x) => x ?? []),
    serverGet<JobType[]>('/job-types').then((x) => x ?? []),
  ]);
  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{t('title')}</h2>
        <p className="text-sm text-muted-foreground">{t('pageDescription')}</p>
      </div>
      <ChecklistsManager
        checklists={checklists}
        jobTypes={jobTypes}
        canManage={me.membership?.permissions.includes('checklist.manage') ?? false}
      />
    </div>
  );
}
