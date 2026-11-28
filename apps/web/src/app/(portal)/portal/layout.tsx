import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

/** Customer portal (F11). */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return <AppShell surface="portal">{children}</AppShell>;
}
