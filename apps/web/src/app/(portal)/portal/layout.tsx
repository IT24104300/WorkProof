import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { PORTAL_NAV } from '@/components/layout/nav-config';

/** Customer portal (F11). */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell sideNav={PORTAL_NAV} mobileNav={PORTAL_NAV.slice(0, 5)} homeHref="/portal/jobs">
      {children}
    </AppShell>
  );
}
