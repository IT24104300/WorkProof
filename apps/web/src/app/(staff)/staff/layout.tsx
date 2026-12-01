import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { OfflineBanner } from '@/components/shared/OfflineBanner';
import { requireSession } from '@/lib/require-session';

/** Staff PWA: mobile-first, bottom tabs on every screen size, offline banner (spec §10). */
export default async function StaffLayout({ children }: { children: ReactNode }) {
  await requireSession();
  return (
    <AppShell surface="staff">
      <div className="-mx-4 -mt-6 mb-4 md:-mx-8">
        <OfflineBanner />
      </div>
      <div className="mx-auto max-w-lg">{children}</div>
    </AppShell>
  );
}
