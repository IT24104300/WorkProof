import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { EvidenceCapture } from '@/features/evidence/components/EvidenceCapture';
import type { Job } from '@/features/jobs/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Capture evidence' };

/** Capture evidence for one job (spec F8, F10; AC-05). */
export default async function StaffCapturePage({
  params,
  searchParams,
}: {
  params: Promise<{ jobId: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const me = await requireSession();
  const t = await getTranslations('evidence.capture');
  const { jobId } = await params;
  const { item } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) notFound();
  const job = await serverGet<Job>(`/jobs/${jobId}`);
  if (!job) notFound();
  return (
    <div className="space-y-4">
      <Link
        href={`/staff/jobs/${job.id}`}
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {job.number} · {job.title}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
      <p className="text-sm text-muted-foreground">{t('hint')}</p>
      <EvidenceCapture
        job={job}
        userId={me.user.id}
        checklistItemId={item && /^[0-9a-f-]{36}$/i.test(item) ? item : undefined}
        canChooseVisibility={me.membership?.permissions.includes('job.update') ?? false}
      />
    </div>
  );
}
