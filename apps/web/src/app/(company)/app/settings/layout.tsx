import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SETTINGS_NAV } from '@/components/layout/nav-config';
import { SubNav } from '@/components/layout/SubNav';
import { getViewerAccess } from '@/lib/viewer';

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('settings');
  const access = await getViewerAccess('company');

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">{t('title')}</h1>
      <SubNav items={SETTINGS_NAV} access={access} namespace="settings" label={t('title')} />
      <div className="pt-6">{children}</div>
    </div>
  );
}
