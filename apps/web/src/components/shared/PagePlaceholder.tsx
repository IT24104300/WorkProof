'use client';

import { Construction } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

/** Stand-in for pages whose feature is not built yet. Delete when the real page lands. */
export function PagePlaceholder() {
  const pathname = usePathname();
  const t = useTranslations('common');

  return (
    <div className="grid place-items-center rounded-lg border border-dashed px-6 py-16 text-center">
      <Construction aria-hidden className="size-8 text-muted-foreground" />
      <h1 className="mt-3 text-lg font-semibold">{t('comingSoon')}</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t('comingSoonBody')}</p>
      <code className="mt-4 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
        {pathname}
      </code>
    </div>
  );
}
