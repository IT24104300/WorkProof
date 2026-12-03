import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';
import { adminTenants, gb } from '@/features/admin/server';

export const metadata: Metadata = { title: 'Usage' };

/** Usage per company: people, jobs this month, stored evidence (spec F16, §25 cost risk). */
export default async function AdminUsagePage() {
  const t = await getTranslations('admin.usage');
  const tenants = (await adminTenants()).sort(
    (a, b) => b.usage.storageBytes - a.usage.storageBytes,
  );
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
            <th scope="col" className="py-2 text-right">
              {t('people')}
            </th>
            <th scope="col" className="py-2 text-right">
              {t('jobs')}
            </th>
            <th scope="col" className="py-2 text-right">
              {t('storage')}
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {tenants.map((x) => (
            <tr key={x.id} className="border-b">
              <td className="py-2">{x.name}</td>
              <td className="py-2 text-right">{x.usage.users}</td>
              <td className="py-2 text-right">{x.usage.jobsThisMonth}</td>
              <td className="py-2 text-right">{gb(x.usage.storageBytes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
