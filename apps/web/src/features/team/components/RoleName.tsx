'use client';

import { useTranslations } from 'next-intl';

/** Built-in roles are translated by key; custom roles show the name the company gave them. */
export function useRoleName() {
  const t = useTranslations('roleNames');
  return (role: { key: string; name: string }) => (t.has(role.key) ? t(role.key) : role.name);
}

export function RoleName({ role }: { role: { key: string; name: string } }) {
  return <>{useRoleName()(role)}</>;
}
