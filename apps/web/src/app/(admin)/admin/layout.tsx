import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/require-session';

/** Platform super admin (F16). Separate from company roles (spec §14). Signed-in members only. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await requireSession();
  // Platform staff only; everyone else gets "not found" (the API checks again).
  if (!me.user.isPlatformAdmin) notFound();
  return <AppShell surface="admin">{children}</AppShell>;
}
