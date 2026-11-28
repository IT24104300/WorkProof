import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

/** Company console: sidebar + topbar on desktop, bottom tabs on mobile. */
export default function CompanyLayout({ children }: { children: ReactNode }) {
  return <AppShell surface="company">{children}</AppShell>;
}
