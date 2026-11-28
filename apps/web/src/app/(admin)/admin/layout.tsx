import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { ADMIN_NAV } from '@/components/layout/nav-config';

/** Platform super admin (F16). Separate from company roles (spec §14). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell sideNav={ADMIN_NAV} mobileNav={ADMIN_NAV.slice(0, 5)} homeHref="/admin">
      {children}
    </AppShell>
  );
}
