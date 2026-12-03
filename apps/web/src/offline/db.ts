/**
 * The staff app's on-device store (spec §6.6, §18): IndexedDB, which keeps data
 * across reloads and while offline. Three stores:
 * - queue: changes waiting to be sent, oldest first;
 * - files: photos and videos waiting to upload (Blobs);
 * - snapshots: the person's own assigned jobs, to read while offline.
 * Everything is tagged with the user id and cleared at sign-out, so a shared
 * phone never shows one person's work to the next.
 */

const DB_NAME = 'workproof-offline';
const VERSION = 1;
export type StoreName = 'queue' | 'files' | 'snapshots';

let opening: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('snapshots')) {
        db.createObjectStore('snapshots', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function get<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDb();
  await done(db.transaction(store, 'readwrite').objectStore(store).put(value));
}

export async function remove(store: StoreName, key: string): Promise<void> {
  const db = await openDb();
  await done(db.transaction(store, 'readwrite').objectStore(store).delete(key));
}

/** Sign-out: nothing of this person's stays on the device. */
export async function clearAll(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  const tx = db.transaction(['queue', 'files', 'snapshots'], 'readwrite');
  for (const s of ['queue', 'files', 'snapshots'] as const) tx.objectStore(s).clear();
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
