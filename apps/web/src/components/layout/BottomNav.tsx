'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { AccessContext } from '@workproof/shared';
import { cn } from '@/lib/utils';
import { SURFACES, filterNav, isActive, type Surface } from './nav-config';

/** Mobile bottom tab bar. Large touch targets, respects the iOS home indicator. */
export function BottomNav({
  surface,
  access,
  className,
}: {
  surface: Surface;
  access: AccessContext;
  className?: string;
}) {
  const items = filterNav(SURFACES[surface].mobile, access);
  const pathname = usePathname();
  const t = useTranslations('nav');
  const tc = useTranslations('common');

  return (
    <nav
      aria-label={tc('mainNav')}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]',
        className,
      )}
    >
      <ul className="mx-auto flex max-w-lg">
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground',
                  active && 'text-primary',
                )}
              >
                {Icon && <Icon aria-hidden className="size-5" />}
                {t(item.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
