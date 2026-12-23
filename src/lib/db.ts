import type {
  AppBackupData,
  CandidateProfile,
  CustomPosterTemplate,
  PollingCenter,
  PrintLogItem,
  SearchHistoryItem,
  VoterRecord,
} from '../types';

const DB_NAME = 'VoterESlipProDB';
const DB_VERSION = 1;

export type StoreName =
  | 'centers'
  | 'voters'
  | 'candidates'
  | 'posters'
  | 'printLogs'
  | 'searchHistory';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('centers')) {
        db.createObjectStore('centers', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('voters')) {
        const store = db.createObjectStore('voters', { keyPath: 'id' });
        store.createIndex('centerId', 'centerId', { unique: false });
      }
      if (!db.objectStoreNames.contains('candidates')) {
        db.createObjectStore('candidates', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('posters')) {
        db.createObjectStore('posters', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('printLogs')) {
        db.createObjectStore('printLogs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('searchHistory')) {
        db.createObjectStore('searchHistory', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = fn(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function getAllRecords<T>(storeName: StoreName): Promise<T[]> {
  return withStore<T[]>(storeName, 'readonly', (store) => store.getAll());
}

export async function putRecord<T>(storeName: StoreName, item: T): Promise<void> {
  await withStore(storeName, 'readwrite', (store) => store.put(item));
}

export async function putManyRecords<T>(storeName: StoreName, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function deleteRecord(storeName: StoreName, id: string): Promise<void> {
  await withStore(storeName, 'readwrite', (store) => store.delete(id));
}

export async function deleteVotersByCenter(centerId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('voters', 'readwrite');
    const store = tx.objectStore('voters');
    const index = store.index('centerId');
    const req = index.getAllKeys(centerId);
    req.onsuccess = () => {
      for (const key of req.result) {
        store.delete(key);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearStore(storeName: StoreName): Promise<void> {
  await withStore(storeName, 'readwrite', (store) => store.clear());
}

export async function loadAllAppData() {
  const [centers, voters, candidates, posters, printLogs, searchHistory] = await Promise.all([
    getAllRecords<PollingCenter>('centers'),
    getAllRecords<VoterRecord>('voters'),
    getAllRecords<CandidateProfile>('candidates'),
    getAllRecords<CustomPosterTemplate>('posters'),
    getAllRecords<PrintLogItem>('printLogs'),
    getAllRecords<SearchHistoryItem>('searchHistory'),
  ]);
  return {
    centers: centers.sort((a, b) => b.updatedAt - a.updatedAt),
    voters,
    candidates: candidates.sort((a, b) => b.createdAt - a.createdAt),
    posters: posters.sort((a, b) => b.createdAt - a.createdAt),
    printLogs: printLogs.sort((a, b) => b.timestamp - a.timestamp),
    searchHistory: searchHistory.sort((a, b) => b.timestamp - a.timestamp),
  };
}

export async function exportFullBackup(): Promise<AppBackupData> {
  const data = await loadAllAppData();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export async function importFullBackup(backup: AppBackupData, mode: 'merge' | 'replace') {
  if (mode === 'replace') {
    await Promise.all([
      clearStore('centers'),
      clearStore('voters'),
      clearStore('candidates'),
      clearStore('posters'),
      clearStore('printLogs'),
      clearStore('searchHistory'),
    ]);
  }
  await Promise.all([
    putManyRecords('centers', backup.centers || []),
    putManyRecords('voters', backup.voters || []),
    putManyRecords('candidates', backup.candidates || []),
    putManyRecords('posters', backup.posters || []),
    putManyRecords('printLogs', backup.printLogs || []),
    putManyRecords('searchHistory', backup.searchHistory || []),
  ]);
}

export async function resetAllData(): Promise<void> {
  await Promise.all([
    clearStore('centers'),
    clearStore('voters'),
    clearStore('candidates'),
    clearStore('posters'),
    clearStore('printLogs'),
    clearStore('searchHistory'),
  ]);
}
