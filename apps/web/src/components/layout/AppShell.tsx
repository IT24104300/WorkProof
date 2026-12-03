import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { getMe } from '@/lib/session';
import { getViewerAccess } from '@/lib/viewer';
import { BottomNav } from './BottomNav';
import { Logo } from './Logo';
import { SURFACES, type Surface } from './nav-config';
import { SideNav } from './SideNav';
import { Topbar } from './Topbar';

/**
 * Shared shell: left sidebar on desktop, bottom tabs on mobile (spec §5).
 * Surfaces without a sidebar (staff PWA) use bottom tabs on every screen size.
 * Navigation shows only what the viewer's plan and permissions allow.
 */
export async function AppShell({ surface, children }: { surface: Surface; children: ReactNode }) {
  const t = await getTranslations('common');
  const { side, home } = SURFACES[surface];
  const access = await getViewerAccess(surface);
  const me = await getMe();

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        {t('skipToContent')}
      </a>

      {side && (
        <aside className="sticky top-0 hidden h-dvh print:hidden w-60 shrink-0 flex-col overflow-y-auto border-r bg-muted/30 md:flex">
          <div className="flex h-14 items-center border-b px-4">
            <Logo href={home} />
          </div>
          <SideNav surface={surface} access={access} />
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar surface={surface} access={access} />
        {me && !me.user.emailVerified && <VerifyEmailBanner email={me.user.email} />}
        <main id="main" className="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          {children}
        </main>
      </div>

      <BottomNav
        surface={surface}
        access={access}
        className={side ? 'md:hidden print:hidden' : 'print:hidden'}
      />
    </div>
  );
}
