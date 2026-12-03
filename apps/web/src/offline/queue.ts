import { ApiError, api } from '@/lib/api-client';
import { clearAll, get, getAll, put, remove } from './db';

/**
 * The offline queue (spec §6.6, §18, AC-12). Every field update goes through it:
 * - online, it is sent at once and the result comes straight back;
 * - offline (or the connection drops), it waits on the device and is sent, in
 *   order, when the connection returns;
 * - if the server refuses a queued change later, it stays visible as failed with
 *   the reason, until the person retries or discards it. Nothing is dropped silently.
 * Each change carries an Idempotency-Key, so a change sent twice acts once.
 */

export interface QueuedRequest {
  id: string;
  userId: string;
  kind: 'request';
  /** Shown to the person, e.g. "Start J-1001". */
  label: string;
  jobId: string;
  method: 'POST' | 'PATCH' | 'PUT';
  path: string;
  body: unknown;
  idempotencyKey: string;
  createdAt: string;
  status: 'pending' | 'failed';
  error?: string;
}

export interface QueuedUpload {
  id: string;
  userId: string;
  kind: 'upload';
  label: string;
  jobId: string;
  /** The file is kept in the "files" store under this id. */
  fileId: string;
  fileName: string;
  mediaType: string;
  sizeBytes: number;
  /** evidenceType, visibility, caption, captureSource, clientCapturedAt, checklistItemId. */
  details: Record<string, unknown>;
  /** Set once the upload link was issued, so a retry continues instead of starting over. */
  evidenceId?: string;
  uploadUrl?: string;
  uploaded?: boolean;
  idempotencyKey: string;
  createdAt: string;
  status: 'pending' | 'failed';
  error?: string;
}

export type QueueItem = QueuedRequest | QueuedUpload;

// ---------------------------------------------------------------------------
// Change notifications for the UI
// ---------------------------------------------------------------------------

type Listener = () => void;
const listeners = new Set<Listener>();
/** Upload progress, 0..1, by queue item id (in memory only). */
export const progress = new Map<string, number>();

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function emit() {
  for (const l of listeners) l();
}

export async function items(userId: string): Promise<QueueItem[]> {
  const all = await getAll<QueueItem>('queue');
  return all
    .filter((i) => i.userId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const isNetwork = (err: unknown) => err instanceof ApiError && err.status === 0;

// ---------------------------------------------------------------------------
// Doing things
// ---------------------------------------------------------------------------

export type Outcome<T> = { sent: true; data: T } | { sent: false };

/**
 * Sends a change now, or keeps it for later when there is no connection.
 * Throws the server's ApiError if the server refuses it (shown where it happened).
 */
export async function perform<T>(
  input: Omit<QueuedRequest, 'id' | 'kind' | 'createdAt' | 'status' | 'idempotencyKey'>,
): Promise<Outcome<T>> {
  const item: QueuedRequest = {
    ...input,
    id: crypto.randomUUID(),
    kind: 'request',
    idempotencyKey: `q-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
  // Saved first: even if the page closes mid-request, the change is not lost.
  await put('queue', item);
  emit();
  // Earlier changes go first, so the server sees them in the order they were made.
  const earlier = (await items(input.userId)).filter(
    (i) => i.id !== item.id && i.status === 'pending',
  );
  if (earlier.length > 0 || !navigator.onLine) return { sent: false };
  try {
    const data = await send<T>(item);
    await remove('queue', item.id);
    emit();
    return { sent: true, data };
  } catch (err) {
    if (isNetwork(err)) return { sent: false };
    // Refused in front of the person: they see the reason right there.
    await remove('queue', item.id);
    emit();
    throw err;
  }
}

function send<T>(item: QueuedRequest) {
  return api.send<T>(item.method, item.path, item.body, { idempotencyKey: item.idempotencyKey });
}

/** Keeps a photo or file to upload, and starts uploading if online. */
export async function queueUpload(
  input: Omit<QueuedUpload, 'id' | 'kind' | 'createdAt' | 'status' | 'idempotencyKey' | 'fileId'>,
  file: Blob,
) {
  const fileId = crypto.randomUUID();
  await put('files', { id: fileId, blob: file });
  const item: QueuedUpload = {
    ...input,
    id: crypto.randomUUID(),
    kind: 'upload',
    fileId,
    idempotencyKey: `u-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
  await put('queue', item);
  emit();
  void sync(input.userId);
  return item.id;
}

function putFile(url: string, blob: Blob, type: string, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status < 300 || xhr.status === 409
        ? resolve() // 409: already uploaded by an earlier attempt
        : reject(new ApiError(xhr.status, 'UPLOAD_FAILED', 'The upload was refused.'));
    xhr.onerror = () => reject(new ApiError(0, 'NETWORK_ERROR', 'Connection lost during upload.'));
    xhr.send(blob);
  });
}

async function runUpload(item: QueuedUpload) {
  if (!item.evidenceId) {
    const res = await api.post<{ evidenceId: string; upload: { url: string } }>(
      `/jobs/${item.jobId}/evidence/upload-url`,
      {
        fileName: item.fileName,
        mediaType: item.mediaType,
        sizeBytes: item.sizeBytes,
        ...item.details,
      },
    );
    item.evidenceId = res.evidenceId;
    item.uploadUrl = res.upload.url;
    await put('queue', item);
  }
  if (!item.uploaded) {
    const stored = await get<{ id: string; blob: Blob }>('files', item.fileId);
    if (!stored) throw new ApiError(410, 'FILE_MISSING', 'The photo is no longer on this device.');
    await putFile(item.uploadUrl!, stored.blob, item.mediaType, (p) => {
      progress.set(item.id, p);
      emit();
    });
    item.uploaded = true;
    await put('queue', item);
  }
  await api.send(
    'POST',
    `/jobs/${item.jobId}/evidence/complete`,
    { evidenceId: item.evidenceId },
    {
      idempotencyKey: item.idempotencyKey,
    },
  );
  await remove('files', item.fileId);
}

let running: Promise<void> | null = null;

/**
 * Sends everything waiting, oldest first. Stops at the first connection problem
 * (it will be tried again); a refusal marks that one change failed and moves on.
 */
export function sync(userId: string): Promise<void> {
  if (running) return running;
  running = (async () => {
    try {
      for (const item of await items(userId)) {
        if (item.status !== 'pending') continue;
        if (!navigator.onLine) return;
        try {
          if (item.kind === 'request') await send(item);
          else await runUpload(item);
          await remove('queue', item.id);
          progress.delete(item.id);
        } catch (err) {
          if (isNetwork(err)) return;
          await put('queue', {
            ...item,
            status: 'failed',
            error: err instanceof Error ? err.message : String(err),
          });
          // Later changes to the same job depend on this one: leave them waiting.
          const rest = (await items(userId)).filter(
            (i) => i.jobId === item.jobId && i.status === 'pending',
          );
          if (rest.length) return;
        } finally {
          emit();
        }
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

export async function retry(userId: string, id: string) {
  const item = (await items(userId)).find((i) => i.id === id);
  if (!item) return;
  await put('queue', { ...item, status: 'pending', error: undefined });
  emit();
  await sync(userId);
}

/** Only ever on the person's own explicit choice, after a confirmation. */
export async function discard(userId: string, id: string) {
  const item = (await items(userId)).find((i) => i.id === id);
  if (!item) return;
  if (item.kind === 'upload') await remove('files', item.fileId);
  await remove('queue', id);
  emit();
}

// ---------------------------------------------------------------------------
// Cached jobs for offline reading
// ---------------------------------------------------------------------------

export async function saveSnapshot<T>(userId: string, name: string, data: T) {
  await put('snapshots', {
    key: `${userId}:${name}`,
    userId,
    savedAt: new Date().toISOString(),
    data,
  });
}

export async function loadSnapshot<T>(userId: string, name: string) {
  return get<{ key: string; savedAt: string; data: T }>('snapshots', `${userId}:${name}`);
}

/** Changes on this device not yet sent, for anyone (used before signing out). */
export async function pendingChanges() {
  if (typeof indexedDB === 'undefined') return 0;
  return (await getAll<QueueItem>('queue').catch(() => [])).length;
}

export async function clearDevice() {
  await clearAll().catch(() => undefined);
  emit();
}
