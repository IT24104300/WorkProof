import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { PlanForm } from '@/features/admin/components/AdminManagers';
import { adminPlans } from '@/features/admin/server';

export const metadata: Metadata = { title: 'Plans' };

/** Plans (spec F16): price, limits and the modules each plan switches on. */
export default async function AdminPlansPage() {
  const t = await getTranslations('admin.plans');
  const plans = await adminPlans();
  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title={t('title')} description={t('description')} />
      <p className="rounded-md bg-warning/15 p-3 text-sm">{t('pilotNote')}</p>
      <ul className="space-y-3">
        {plans.map((p) => (
          <li key={p.id} className="space-y-2" data-testid="plan">
            <p className="font-medium">
              {p.name} · {p.priceMonthly} {p.currency} ·{' '}
              {p.active ? t('activeLabel') : t('inactiveLabel')}
            </p>
            <PlanForm plan={p} />
          </li>
        ))}
      </ul>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">{t('new')}</h2>
        <PlanForm />
      </section>
    </div>
  );
}
