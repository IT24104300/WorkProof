import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SETTINGS_NAV } from '@/components/layout/nav-config';
import { SubNav } from '@/components/layout/SubNav';

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('settings');

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">{t('title')}</h1>
      <SubNav items={SETTINGS_NAV} namespace="settings" label={t('title')} />
      <div className="pt-6">{children}</div>
    </div>
  );
}
