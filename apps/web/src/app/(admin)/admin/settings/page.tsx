import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/layout/PageHeader';

export const metadata: Metadata = { title: 'Platform settings' };

/** The rules platform staff work under (spec §14). */
export default async function AdminSettingsPage() {
  const t = await getTranslations('admin.settings');
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title={t('title')} description={t('description')} />
      <ul className="list-disc space-y-2 pl-5 text-sm">
        <li>{t('rule1')}</li>
        <li>{t('rule2')}</li>
        <li>{t('rule3')}</li>
        <li>{t('rule4')}</li>
      </ul>
    </div>
  );
}
