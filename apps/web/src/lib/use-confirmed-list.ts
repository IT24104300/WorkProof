'use client';

import { useMemo, useState } from 'react';

/**
 * A list from the server plus changes the API has already confirmed.
 *
 * After a change we also ask the server to redraw the page (router.refresh), but
 * on a busy server or slow connection that redraw can arrive late, or an older
 * one can arrive after a newer one. Keeping the confirmed results here means the
 * screen always shows what the API said, whatever order redraws arrive in.
 */
export function useConfirmedList<T extends { id: string }>(serverItems: T[]) {
  const [upserts, setUpserts] = useState<Map<string, T>>(() => new Map());
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());

  const items = useMemo(() => {
    const seen = new Set<string>();
    const merged = serverItems.map((item) => {
      seen.add(item.id);
      return upserts.get(item.id) ?? item;
    });
    // Confirmed new items the server list does not include yet go first.
    const added = [...upserts.values()].filter((i) => !seen.has(i.id)).reverse();
    return [...added, ...merged].filter((i) => !removed.has(i.id));
  }, [serverItems, upserts, removed]);

  return {
    items,
    upsert: (item: T) => setUpserts((m) => new Map(m).set(item.id, item)),
    remove: (id: string) => setRemoved((s) => new Set(s).add(id)),
  };
}
