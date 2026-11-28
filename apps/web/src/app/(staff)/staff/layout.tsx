import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

/** Staff PWA: mobile-first, bottom tabs on every screen size. F8 adds the offline banner. */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell surface="staff">
      <div className="mx-auto max-w-lg">{children}</div>
    </AppShell>
  );
}
