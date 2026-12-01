import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { OnboardingChecklist } from '@/features/company/components/OnboardingChecklist';
import type { Onboarding } from '@/features/company/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

export const metadata: Metadata = { title: 'Get started' };

/** Guided setup after sign-up (spec §6.1). */
export default async function OnboardingPage() {
  const me = await requireSession();
  const t = await getTranslations('onboarding');
  const data = await serverGet<Onboarding>('/company/onboarding');

  return (
    <div className="max-w-2xl">
      <PageHeader title={t('welcome', { name: me.user.name })} description={t('intro')} />
      {data && <OnboardingChecklist data={data} />}
    </div>
  );
}
