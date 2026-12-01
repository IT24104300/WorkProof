import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { requireSession } from '@/lib/require-session';

/** Company console\: sidebar + topbar on desktop, bottom tabs on mobile. Signed-in members only. */
export default async function CompanyLayout({ children }: { children: ReactNode }) {
  await requireSession();
  return <AppShell surface="company">{children}</AppShell>;
}
