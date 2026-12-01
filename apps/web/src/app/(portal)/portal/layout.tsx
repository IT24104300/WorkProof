import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { requireSession } from '@/lib/require-session';

/** Customer portal (F11). Signed-in members only. */
export default async function PortalLayout({ children }: { children: ReactNode }) {
  await requireSession();
  return <AppShell surface="portal">{children}</AppShell>;
}
