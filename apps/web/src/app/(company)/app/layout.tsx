import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { COMPANY_MOBILE_NAV, COMPANY_NAV } from '@/components/layout/nav-config';

/** Company console: sidebar + topbar on desktop, bottom tabs on mobile. */
export default function CompanyLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell sideNav={COMPANY_NAV} mobileNav={COMPANY_MOBILE_NAV} homeHref="/app/overview">
      {children}
    </AppShell>
  );
}
