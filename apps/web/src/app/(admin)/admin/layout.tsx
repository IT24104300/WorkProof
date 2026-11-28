import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

/** Platform super admin (F16). Separate from company roles (spec §14). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AppShell surface="admin">{children}</AppShell>;
}
