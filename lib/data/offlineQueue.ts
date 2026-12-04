import type { RegisterEvidenceInput } from './repository';

/**
 * Durable, per-device queue of evidence captures waiting to reach the server.
 * Stored in IndexedDB (files are Blobs) so a closed tab, dead battery or lost signal never loses a capture.
 */
export interface QueuedCapture {
  id: string;
  userId: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
  /** 'failed' items were rejected by the server (e.g. permission) and need a human decision. */
  status: 'pending' | 'failed';
  input: RegisterEvidenceInput;
}

const DB_NAME = 'etrace-offline';
const STORE = 'queue';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// Fallback when IndexedDB is unavailable (private mode): survives only until the tab closes.
const memory = new Map<string, QueuedCapture>();

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const req = fn(db.transaction(STORE, mode).objectStore(STORE));
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      })
  );
}

export async function enqueueCapture(userId: string, input: RegisterEvidenceInput): Promise<QueuedCapture> {
  const item: QueuedCapture = {
    id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: 'pending',
    input,
  };
  const stored = await tx('readwrite', (s) => s.put(item));
  if (stored === null) memory.set(item.id, item);
  return item;
}

export async function listCaptures(userId: string): Promise<QueuedCapture[]> {
  const all = (await tx<QueuedCapture[]>('readonly', (s) => s.getAll())) ?? [];
  const merged = [...all, ...memory.values()];
  return merged.filter((q) => q.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function updateCapture(item: QueuedCapture): Promise<void> {
  if (memory.has(item.id)) {
    memory.set(item.id, item);
    return;
  }
  await tx('readwrite', (s) => s.put(item));
}

export async function removeCapture(id: string): Promise<void> {
  memory.delete(id);
  await tx('readwrite', (s) => s.delete(id));
}
