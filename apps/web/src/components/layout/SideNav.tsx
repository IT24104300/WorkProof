'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { AccessContext } from '@workproof/shared';
import { cn } from '@/lib/utils';
import { SURFACES, filterNav, isActive, isGroup, type NavItem, type Surface } from './nav-config';

export function SideNav({ surface, access }: { surface: Surface; access: AccessContext }) {
  const entries = filterNav(SURFACES[surface].side ?? [], access);
  const pathname = usePathname();
  const t = useTranslations('nav');
  const tc = useTranslations('common');

  const link = (item: NavItem, nested = false) => {
    const active = isActive(pathname, item);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
          nested && 'pl-10',
          active && 'bg-accent text-accent-foreground hover:bg-accent',
        )}
      >
        {Icon && !nested && <Icon aria-hidden className="size-4 shrink-0" />}
        {t(item.labelKey)}
      </Link>
    );
  };

  return (
    <nav aria-label={tc('mainNav')} className="flex flex-col gap-0.5 p-2">
      {entries.map((entry) => {
        if (!isGroup(entry)) return link(entry);
        const Icon = entry.icon;
        const headingId = `nav-group-${entry.labelKey}`;
        return (
          <div
            key={entry.labelKey}
            role="group"
            aria-labelledby={headingId}
            className="flex flex-col gap-0.5"
          >
            <span
              id={headingId}
              className="flex h-10 items-center gap-3 px-3 text-sm font-medium text-muted-foreground"
            >
              {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
              {t(entry.labelKey)}
            </span>
            {entry.children.map((child) => link(child, true))}
          </div>
        );
      })}
    </nav>
  );
}
