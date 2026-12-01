import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { requireSession } from '@/lib/require-session';

/** Platform super admin (F16). Separate from company roles (spec §14). Signed-in members only. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireSession();
  return <AppShell surface="admin">{children}</AppShell>;
}
