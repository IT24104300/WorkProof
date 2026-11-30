'use client';

import { WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/**
 * Offline state (spec §10, staff home): a visible, announced banner while the
 * device has no connection. F8 adds the pending-changes count from the sync queue.
 */
export function OfflineBanner() {
  const t = useTranslations('common');
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true, // server render: assume online, correct on hydration
  );

  if (online) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-sm"
    >
      <WifiOff aria-hidden className="size-4 shrink-0" />
      {t('offline')}
    </div>
  );
}
