/* Shala Pravas PWA — IndexedDB Layer (shala_pravas_db v1)
   Implements all 10 object stores from the locked blueprint so Phases 2–6 require no schema reset. */

export const DB_NAME = 'shala_pravas_db';
export const DB_VERSION = 1;

export const STORES = [
  'meta',
  'teachers',
  'vehicles',
  'students',
  'trips',
  'tripParticipants',
  'attachments',
  'checkpoints',
  'scanLogs',
  'ledger'
];

export const DEFAULT_META = {
  schoolProfile: {
    name: '',
    dise: '',
    address: '',
    taluka: '',
    district: '',
    principalName: '',
    phone: '',
    email: '',
    logoDataUrl: '',
    usePreprintedLetterhead: false,
    topMarginMm: 35
  },
  pinHash: '',
  uiLang: 'gu',
  formalFont: 'Anek Gujarati',
  ratioPerTeacher: 15,
  creditLine: 'Created by Hitesh L. Goswami',
  idCardMode: 'fold-4',
  showParentPhoneOnId: false,
  activeTripId: ''
};

let dbInstance = null;

export function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains('teachers')) {
        const s = db.createObjectStore('teachers', { keyPath: 'id' });
        s.createIndex('active', 'active', { unique: false });
      }

      if (!db.objectStoreNames.contains('vehicles')) {
        db.createObjectStore('vehicles', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('students')) {
        const s = db.createObjectStore('students', { keyPath: 'id' });
        s.createIndex('std', 'std', { unique: false });
        s.createIndex('rollOrGr', 'rollOrGr', { unique: false });
        s.createIndex('active', 'active', { unique: false });
      }

      if (!db.objectStoreNames.contains('trips')) {
        const s = db.createObjectStore('trips', { keyPath: 'id' });
        s.createIndex('status', 'status', { unique: false });
        s.createIndex('startDate', 'startDate', { unique: false });
      }

      if (!db.objectStoreNames.contains('tripParticipants')) {
        const s = db.createObjectStore('tripParticipants', { keyPath: ['tripId', 'studentId'] });
        s.createIndex('tripId', 'tripId', { unique: false });
        s.createIndex('busId', 'busId', { unique: false });
      }

      if (!db.objectStoreNames.contains('attachments')) {
        const s = db.createObjectStore('attachments', { keyPath: 'id' });
        s.createIndex('tripId', 'tripId', { unique: false });
        s.createIndex('category', 'category', { unique: false });
      }

      if (!db.objectStoreNames.contains('checkpoints')) {
        const s = db.createObjectStore('checkpoints', { keyPath: 'id' });
        s.createIndex('tripId', 'tripId', { unique: false });
        s.createIndex('busId', 'busId', { unique: false });
      }

      if (!db.objectStoreNames.contains('scanLogs')) {
        const s = db.createObjectStore('scanLogs', { keyPath: ['checkpointId', 'studentId'] });
        s.createIndex('tripId', 'tripId', { unique: false });
        s.createIndex('busId', 'busId', { unique: false });
      }

      if (!db.objectStoreNames.contains('ledger')) {
        const s = db.createObjectStore('ledger', { keyPath: 'id' });
        s.createIndex('tripId', 'tripId', { unique: false });
        s.createIndex('kind', 'kind', { unique: false });
      }
    };

    req.onsuccess = () => {
      dbInstance = req.result;
      dbInstance.onversionchange = () => {
        dbInstance.close();
        dbInstance = null;
      };
      resolve(dbInstance);
    };

    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

function runTx(storeName, mode, operation) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      const req = operation(store);
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => { result = req.result; };
        req.onerror = () => reject(req.error);
      } else {
        result = req;
      }
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  }));
}

export const dbGet = (store, key) => runTx(store, 'readonly', (s) => s.get(key));
export const dbGetAll = (store) => runTx(store, 'readonly', (s) => s.getAll());
export const dbPut = (store, value) => runTx(store, 'readwrite', (s) => s.put(value));
export const dbDelete = (store, key) => runTx(store, 'readwrite', (s) => s.delete(key));
export const dbClear = (store) => runTx(store, 'readwrite', (s) => s.clear());
export const dbCount = (store) => runTx(store, 'readonly', (s) => s.count());

export function dbGetAllByIndex(store, indexName, query) {
  return runTx(store, 'readonly', (s) => s.index(indexName).getAll(query));
}

export async function getMeta(key) {
  const row = await dbGet('meta', key);
  if (row && row.value !== undefined) {
    if (key === 'schoolProfile') {
      return { ...DEFAULT_META.schoolProfile, ...row.value };
    }
    return row.value;
  }
  const fallback = DEFAULT_META[key];
  return typeof fallback === 'object' && fallback !== null ? { ...fallback } : fallback;
}

export async function setMeta(key, value) {
  await dbPut('meta', { key, value, updatedAt: new Date().toISOString() });
  return value;
}

export async function getAllMeta() {
  const rows = await dbGetAll('meta');
  const map = {
    ...DEFAULT_META,
    schoolProfile: { ...DEFAULT_META.schoolProfile }
  };
  for (const r of rows) {
    if (r.key === 'schoolProfile' && r.value) {
      map.schoolProfile = { ...DEFAULT_META.schoolProfile, ...r.value };
    } else {
      map[r.key] = r.value;
    }
  }
  return map;
}

export async function requestPersistentStorage() {
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    try {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export async function getStorageInfo() {
  const info = { usage: 0, quota: 0, persisted: false, supported: false };
  if (navigator.storage) {
    info.supported = true;
    try {
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        info.usage = est.usage || 0;
        info.quota = est.quota || 0;
      }
      if (navigator.storage.persisted) {
        info.persisted = await navigator.storage.persisted();
      }
    } catch {
      // Ignore quota API errors on restricted browsers
    }
  }
  return info;
}

// Phase 1 lightweight JSON backup/restore (expanded with Smart Merge in Phase 6)
export async function exportDatabaseJSON() {
  const payload = {
    app: 'shala-pravas',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    stores: {}
  };
  for (const store of STORES) {
    payload.stores[store] = await dbGetAll(store);
  }
  return payload;
}

export async function importDatabaseJSON(payload, { replace = false } = {}) {
  if (!payload || payload.app !== 'shala-pravas' || !payload.stores) {
    throw new Error('INVALID_BACKUP');
  }
  for (const store of STORES) {
    if (!Array.isArray(payload.stores[store])) continue;
    if (replace) {
      await dbClear(store);
    }
    for (const item of payload.stores[store]) {
      await dbPut(store, item);
    }
  }
  return true;
}
