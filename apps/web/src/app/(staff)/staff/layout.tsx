import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { STAFF_NAV } from '@/components/layout/nav-config';

/** Staff PWA: mobile-first, bottom tabs on every screen size. F8 adds the offline banner. */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell sideNav={null} mobileNav={STAFF_NAV} homeHref="/staff">
      <div className="mx-auto max-w-lg">{children}</div>
    </AppShell>
  );
}
