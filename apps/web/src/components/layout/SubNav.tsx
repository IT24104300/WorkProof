'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { AccessContext } from '@workproof/shared';
import { cn } from '@/lib/utils';
import { filterNav, isActive, type NavItem } from './nav-config';

/** Secondary navigation (e.g. Settings). Scrolls horizontally on small screens. */
export function SubNav({
  items: allItems,
  access,
  namespace,
  label,
}: {
  items: NavItem[];
  access: AccessContext;
  namespace: 'settings' | 'nav';
  label: string;
}) {
  const items = filterNav(allItems, access);
  const pathname = usePathname();
  const t = useTranslations(namespace);

  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      <ul className="flex gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground hover:text-foreground',
                  active && 'border-primary text-foreground',
                )}
              >
                {t(item.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
