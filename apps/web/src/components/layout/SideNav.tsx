'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { isActive, type NavItem } from './nav-config';

export function SideNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const t = useTranslations('nav');
  const tc = useTranslations('common');

  return (
    <nav aria-label={tc('mainNav')} className="flex flex-col gap-0.5 p-2">
      {items.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              active && 'bg-accent text-accent-foreground hover:bg-accent',
            )}
          >
            {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
            {t(item.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
