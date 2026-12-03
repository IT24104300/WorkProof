import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { adminTenants } from '@/features/admin/server';

export const metadata: Metadata = { title: 'Billing' };

/** Subscriptions per company (spec F16). Charging runs through the chosen billing provider (open decision). */
export default async function AdminBillingPage() {
  const t = await getTranslations('admin.billing');
  const ts = await getTranslations('admin.tenants');
  const tenants = await adminTenants();
  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title={t('title')} description={t('description')} />
      <table className="w-full text-sm">
        <caption className="sr-only">{t('title')}</caption>
        <thead>
          <tr className="border-b text-left">
            <th scope="col" className="py-2">
              {t('company')}
            </th>
            <th scope="col" className="py-2">
              {t('plan')}
            </th>
            <th scope="col" className="py-2">
              {t('status')}
            </th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((x) => (
            <tr key={x.id} className="border-b">
              <td className="py-2">{x.name}</td>
              <td className="py-2">{x.plan?.name ?? ts('noPlan')}</td>
              <td className="py-2">{x.plan ? ts(`sub.${x.plan.status}`) : ts('sub.TRIALING')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
