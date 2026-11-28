import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import { Logo } from './Logo';
import type { NavItem } from './nav-config';
import { SideNav } from './SideNav';
import { Topbar } from './Topbar';

/**
 * Shared shell: left sidebar on desktop, bottom tabs on mobile (plan Phase 0).
 * Pass `sideNav={null}` for mobile-first surfaces (staff PWA) that only use bottom tabs.
 */
export async function AppShell({
  sideNav,
  mobileNav,
  homeHref,
  children,
}: {
  sideNav: NavItem[] | null;
  mobileNav: NavItem[];
  homeHref: string;
  children: ReactNode;
}) {
  const t = await getTranslations('common');

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        {t('skipToContent')}
      </a>

      {sideNav && (
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r bg-muted/30 md:flex">
          <div className="flex h-14 items-center border-b px-4">
            <Logo href={homeHref} />
          </div>
          <SideNav items={sideNav} />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar homeHref={homeHref} />
        <main id="main" className="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          {children}
        </main>
      </div>

      <BottomNav items={mobileNav} className={sideNav ? 'md:hidden' : undefined} />
    </div>
  );
}
