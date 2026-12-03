'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { items, progress, subscribe, sync, type QueueItem } from './queue';

function onlineSubscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    onlineSubscribe,
    () => navigator.onLine,
    () => true,
  );
}

/**
 * The person's waiting changes, kept up to date, and syncing whenever the
 * connection comes back, the app opens, or every 30 seconds while anything waits.
 */
export function useOfflineQueue(userId: string) {
  const online = useOnline();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [uploads, setUploads] = useState<Record<string, number>>({});

  const refresh = useCallback(async () => {
    if (typeof indexedDB === 'undefined') return;
    setQueue(await items(userId));
    setUploads(Object.fromEntries(progress));
  }, [userId]);

  useEffect(() => {
    void refresh();
    const off = subscribe(() => void refresh());
    return () => {
      off();
    };
  }, [refresh]);

  useEffect(() => {
    if (online) void sync(userId);
  }, [online, userId]);

  const waiting = queue.filter((i) => i.status === 'pending').length;
  useEffect(() => {
    if (!online || waiting === 0) return;
    const t = setInterval(() => void sync(userId), 30_000);
    return () => clearInterval(t);
  }, [online, waiting, userId]);

  return {
    online,
    queue,
    waiting,
    failed: queue.filter((i) => i.status === 'failed'),
    uploads,
  };
}
