import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ApprovalPanel, type ApprovalView } from '@/features/approvals/components/ApprovalPanel';
import { EvidenceGallery } from '@/features/evidence/components/EvidenceGallery';
import { ChecklistForm } from '@/features/jobs/components/ChecklistForm';
import { JobActions } from '@/features/jobs/components/JobActions';
import { LiveJobStatus } from '@/features/jobs/components/JobHeaderFacts';
import { JobTabs } from '@/features/jobs/components/JobTabs';
import { Panel } from '@/features/jobs/components/JobWorkPanels';
import type { Evidence, Job, JobChecklist } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Review work' };

/**
 * Review submitted work (spec F5: /app/jobs/[jobId]/approval): the checklist
 * answers and the evidence side by side, then approve or send back with a reason.
 * Approval requests (F11) are listed with who decided, when and on which submission.
 */
export default async function JobApprovalPage({ params }: { params: Promise<{ jobId: string }> }) {
  const me = await requireSession();
  const t = await getTranslations('jobs.review');
  const { jobId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) notFound();
  const job = await serverGet<Job>(`/jobs/${jobId}`);
  if (!job) notFound();
  const perms = me.membership?.permissions ?? [];
  const [checklist, evidence, approvals] = await Promise.all([
    serverGet<JobChecklist>(`/jobs/${jobId}/checklist`).then(
      (c) => c ?? { template: null, items: [] },
    ),
    perms.includes('evidence.read')
      ? serverGet<Evidence[]>(`/jobs/${jobId}/evidence`).then((e) => e ?? [])
      : Promise.resolve([] as Evidence[]),
    serverGet<ApprovalView[]>(`/jobs/${jobId}/approvals`).then((a) => a ?? []),
  ]);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">
        {job.number} · {job.title}
      </h1>
      <JobTabs jobId={job.id} active="approval" evidenceCount={job.evidenceCount} showApproval />
      <Panel title={t('decision')}>
        <LiveJobStatus job={job} />
        <p className="text-sm text-muted-foreground">{t(`policy.${job.approvalPolicy}`)}</p>
        <JobActions
          job={job}
          mode="company"
          userId={me.user.id}
          canOverride={false}
          only={['COMPLETED', 'REWORK_REQUIRED']}
        />
      </Panel>
      <Panel title={t('requests')}>
        <ApprovalPanel
          jobId={job.id}
          approvals={approvals}
          timeZone={me.activeTenant.timezone}
          canRequest={perms.includes('approval.request')}
          canOverride={perms.includes('approval.override')}
          awaiting={job.status === 'AWAITING_APPROVAL'}
        />
      </Panel>
      <Panel title={t('checklist')}>
        <ChecklistForm
          job={job}
          checklist={checklist}
          mode="company"
          userId={me.user.id}
          editable={false}
        />
      </Panel>
      <Panel title={t('evidence')}>
        <EvidenceGallery
          jobId={job.id}
          evidence={evidence}
          timeZone={me.activeTenant.timezone}
          canChangeVisibility={false}
          canRequestDeletion={false}
          canDecideDeletion={false}
        />
      </Panel>
    </div>
  );
}
