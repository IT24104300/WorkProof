'use client';

import { useEffect } from 'react';

/**
 * Registers public/sw.js in production builds only, so the dev server's hot reload
 * is never served stale files.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // The app works without it; nothing to show the user.
    });
  }, []);

  return null;
}
