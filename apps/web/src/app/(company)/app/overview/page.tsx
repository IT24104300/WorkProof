import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { PagePlaceholder } from '@/components/shared/PagePlaceholder';
import { OnboardingChecklist } from '@/features/company/components/OnboardingChecklist';
import type { Onboarding } from '@/features/company/types';
import { requireSession } from '@/lib/require-session';
import { serverGet } from '@/lib/server-api';

/** Overview. KPIs arrive with F13; until setup is finished it shows the setup progress. */
export default async function OverviewPage() {
  const me = await requireSession();
  const t = await getTranslations('nav');
  const onboarding = me.membership?.permissions.includes('company.read')
    ? await serverGet<Onboarding>('/company/onboarding')
    : null;

  return (
    <div className="space-y-6">
      <PageHeader title={t('overview')} description={me.activeTenant.name} />
      {onboarding && onboarding.completed < onboarding.total && (
        <OnboardingChecklist data={onboarding} compact />
      )}
      <PagePlaceholder nested />
    </div>
  );
}
