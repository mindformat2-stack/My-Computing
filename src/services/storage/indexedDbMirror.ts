/**
 * Lightweight zero-dependency IndexedDB snapshot mirror for MyComputing.
 *
 * Why this exists alongside localStorage:
 * - localStorage provides synchronous boot for React's useSyncExternalStore (~5 MB limit).
 * - IndexedDB provides 50 MB–1 GB+ non-blocking asynchronous storage so full pupil
 *   evidence image snapshots and offline edits never get lost to QuotaExceededError.
 * - Gracefully degrades to a safe no-op in Node/Vitest or restricted private browsing.
 */

const DB_NAME = 'mycomputing_idb_v1';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

export interface IndexedDbRecord<T> {
  key: string;
  updatedAt: number;
  data: T;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && typeof indexedDB.open === 'function';
}

function openMirrorDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function readIndexedDbSnapshot<T>(key: string): Promise<IndexedDbRecord<T> | null> {
  const db = await openMirrorDb();
  if (!db) return null;

  return new Promise<IndexedDbRecord<T> | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as IndexedDbRecord<T> | undefined;
        resolve(record && typeof record.updatedAt === 'number' ? record : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeIndexedDbSnapshot<T>(key: string, data: T): Promise<boolean> {
  const db = await openMirrorDb();
  if (!db) return false;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: IndexedDbRecord<T> = {
        key,
        updatedAt: Date.now(),
        data,
      };
      store.put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deleteIndexedDbSnapshot(key: string): Promise<boolean> {
  const db = await openMirrorDb();
  if (!db) return false;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}
