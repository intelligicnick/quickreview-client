import type { QuickScanHistoryRow } from './types';

const DB_NAME = 'quickscan-history';
const STORE = 'scans';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error('Could not open history'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('History failed'));
  }).finally(() => db.close());
}

export async function listScanHistory(): Promise<QuickScanHistoryRow[]> {
  if (typeof indexedDB === 'undefined') return [];
  const rows = await run<QuickScanHistoryRow[]>('readonly', (store) => store.getAll());
  return rows.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
}

export async function saveScanHistory(row: QuickScanHistoryRow): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await run('readwrite', (store) => store.put(row));
}

export async function deleteScanHistory(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await run('readwrite', (store) => store.delete(id));
}
