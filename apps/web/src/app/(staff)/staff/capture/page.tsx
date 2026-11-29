import { getTranslations } from 'next-intl/server';

/**
 * Capture evidence, step 1: pick the job. Tapping a job opens
 * /staff/jobs/[jobId]/capture, so upload is two taps from staff home.
 */
export default async function CapturePickJobPage() {
  const t = await getTranslations('staff');

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t('captureEvidence')}</h1>
      <p className="text-sm text-muted-foreground">{t('pickJob')}</p>
      {/* TODO(F8/F10): list today's assigned jobs, each linking to /staff/jobs/[jobId]/capture. */}
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        {t('noJobs')}
      </p>
    </div>
  );
}
