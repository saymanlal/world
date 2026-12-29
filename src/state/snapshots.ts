import type { MacroSnapshot } from '../sim/types';

const DB_NAME = 'terra-live-snapshots';
const STORE_NAME = 'snapshots';
const DB_VERSION = 1;

const memoryFallback = new Map<string, MacroSnapshot>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function snapKey(timelineKey: string, year: number): string {
  return `${timelineKey}#${year}`;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('byTimeline', 'timelineKey', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function saveSnapshot(snapshot: MacroSnapshot): Promise<void> {
  const key = snapKey(snapshot.timelineKey, snapshot.year);
  memoryFallback.set(key, snapshot);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        key,
        timelineKey: snapshot.timelineKey,
        year: snapshot.year,
        snapshot,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadNearestSnapshot(
  timelineKey: string,
  targetYear: number
): Promise<MacroSnapshot | null> {
  let best: MacroSnapshot | null = null;
  const prefix = `${timelineKey}#`;
  for (const [k, v] of memoryFallback) {
    if (k.startsWith(prefix) && v.year <= targetYear && (!best || v.year > best.year)) {
      best = v;
    }
  }
  const db = await openDb();
  if (!db) return best;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const index = tx.objectStore(STORE_NAME).index('byTimeline');
      const req = index.getAll(IDBKeyRange.only(timelineKey));
      req.onsuccess = () => {
        const rows = req.result as { year: number; snapshot: MacroSnapshot }[];
        for (const r of rows) {
          if (r.year <= targetYear && (!best || r.year > best.year)) {
            best = r.snapshot;
          }
        }
        resolve(best);
      };
      req.onerror = () => resolve(best);
    } catch {
      resolve(best);
    }
  });
}

export async function clearSnapshots(timelineKey?: string): Promise<void> {
  if (!timelineKey) {
    memoryFallback.clear();
  } else {
    const prefix = `${timelineKey}#`;
    for (const k of memoryFallback.keys()) {
      if (k.startsWith(prefix)) memoryFallback.delete(k);
    }
  }
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (!timelineKey) {
        store.clear();
      } else {
        const idx = store.index('byTimeline');
        const req = idx.openCursor(IDBKeyRange.only(timelineKey));
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) {
            cur.delete();
            cur.continue();
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
