/* Shala Pravas PWA — IndexedDB Layer (shala_pravas_db v1)
   Includes binary-safe JSON Backup/Restore & Timestamp Smart Merge */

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
    schoolType: 'સરકારી માધ્યમિક શાળા',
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

const dbChangeListeners = new Set();

export function onDbChange(handler) {
  dbChangeListeners.add(handler);
  return () => dbChangeListeners.delete(handler);
}

function notifyDbChange(detail) {
  for (const fn of dbChangeListeners) {
    try { fn(detail); } catch (err) { console.error('[db] change hook error:', err); }
  }
}

export function keyToString(store, key) {
  if (Array.isArray(key)) return `${key[0] || ''}::${key[1] || ''}`;
  return String(key || '');
}

export const dbGet = (store, key) => runTx(store, 'readonly', (s) => s.get(key));
export const dbGetAll = (store) => runTx(store, 'readonly', (s) => s.getAll());
export const dbClear = (store) => runTx(store, 'readwrite', (s) => s.clear());
export const dbCount = (store) => runTx(store, 'readonly', (s) => s.count());

export async function dbPut(store, value, { silent = false } = {}) {
  const res = await runTx(store, 'readwrite', (s) => s.put(value));
  if (!silent) {
    notifyDbChange({ op: 'put', store, key: recordKey(store, value), value });
  }
  return res;
}

export async function dbDelete(store, key, { silent = false } = {}) {
  const res = await runTx(store, 'readwrite', (s) => s.delete(key));
  if (!silent) {
    notifyDbChange({ op: 'delete', store, key: keyToString(store, key) });
  }
  return res;
}

export async function clearAllLocalData() {
  for (const store of STORES) {
    await dbClear(store);
  }
}

export function dbGetAllByIndex(store, indexName, query) {
  return runTx(store, 'readonly', (s) => s.index(indexName).getAll(query));
}

export async function getMeta(key) {
  if (key === 'creditLine') return DEFAULT_META.creditLine;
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
  if (key === 'creditLine') return DEFAULT_META.creditLine;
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
    } else if (r.key !== 'creditLine') {
      map[r.key] = r.value;
    }
  }
  map.creditLine = DEFAULT_META.creditLine;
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

export async function getStorageBreakdown() {
  const counts = {};
  for (const s of STORES) {
    counts[s] = await dbCount(s);
  }
  const atts = await dbGetAll('attachments');
  let attBytes = 0;
  let pdfAttCount = 0;
  for (const a of atts) {
    attBytes += Number(a.sizeBytes) || 0;
    if (a.mimeType === 'application/pdf') pdfAttCount++;
  }
  return { counts, attBytes, pdfAttCount };
}

/* ==================== BINARY-SAFE JSON SERIALIZATION & SMART MERGE ==================== */
function uint8ToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToUint8(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function serializeRecord(store, rec) {
  if (store !== 'attachments' || !rec) return rec;
  const copy = { ...rec };
  if (copy.pdfBytes instanceof Uint8Array) {
    copy.pdfBytesB64 = uint8ToBase64(copy.pdfBytes);
    delete copy.pdfBytes;
  } else if (copy.pdfBytes && typeof copy.pdfBytes === 'object') {
    const vals = Object.values(copy.pdfBytes);
    if (vals.length > 0 && typeof vals[0] === 'number') {
      copy.pdfBytesB64 = uint8ToBase64(new Uint8Array(vals));
      delete copy.pdfBytes;
    }
  }
  return copy;
}

function deserializeRecord(store, rec) {
  if (store !== 'attachments' || !rec) return rec;
  const copy = { ...rec };
  if (typeof copy.pdfBytesB64 === 'string') {
    copy.pdfBytes = base64ToUint8(copy.pdfBytesB64);
    delete copy.pdfBytesB64;
  }
  return copy;
}

export function recordKey(store, rec) {
  if (!rec) return '';
  if (store === 'meta') return String(rec.key || '');
  if (store === 'tripParticipants') return `${rec.tripId || ''}::${rec.studentId || ''}`;
  if (store === 'scanLogs') return `${rec.checkpointId || ''}::${rec.studentId || ''}`;
  return String(rec.id || '');
}

export function recordTimestamp(rec) {
  return String(rec?.updatedAt || rec?.scannedAt || rec?.createdAt || '');
}

export async function exportDatabaseJSON({ includePdfProofs = true } = {}) {
  const payload = {
    app: 'shala-pravas',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    includePdfProofs: Boolean(includePdfProofs),
    stores: {}
  };
  for (const store of STORES) {
    const rows = await dbGetAll(store);
    const filtered = (store === 'attachments' && !includePdfProofs)
      ? rows.filter((r) => r.mimeType !== 'application/pdf')
      : rows;
    payload.stores[store] = filtered.map((r) => serializeRecord(store, r));
  }
  return payload;
}

export async function analyzeBackupSmartMerge(payload) {
  if (!payload || payload.app !== 'shala-pravas' || !payload.stores) {
    throw new Error('INVALID_BACKUP');
  }
  const summary = {
    exportedAt: payload.exportedAt || '',
    totalAdd: 0,
    totalUpdate: 0,
    totalKeepLocal: 0,
    byStore: {}
  };

  for (const store of STORES) {
    const incoming = Array.isArray(payload.stores[store]) ? payload.stores[store] : [];
    const local = await dbGetAll(store);
    const localMap = new Map(local.map((r) => [recordKey(store, r), r]));

    let add = 0;
    let update = 0;
    let keepLocal = 0;

    for (const item of incoming) {
      const k = recordKey(store, item);
      if (!k) continue;
      // Preserve local PIN hash unless local has none
      if (store === 'meta' && k === 'creditLine') { keepLocal++; continue; }
      if (store === 'meta' && k === 'pinHash' && localMap.has(k) && localMap.get(k)?.value) {
        keepLocal++;
        continue;
      }
      const existing = localMap.get(k);
      if (!existing) {
        add++;
      } else {
        const incTs = recordTimestamp(item);
        const locTs = recordTimestamp(existing);
        if (incTs && (!locTs || incTs > locTs)) update++;
        else keepLocal++;
      }
    }

    summary.byStore[store] = { incoming: incoming.length, local: local.length, add, update, keepLocal };
    summary.totalAdd += add;
    summary.totalUpdate += update;
    summary.totalKeepLocal += keepLocal;
  }

  return summary;
}

export async function importDatabaseJSON(payload, { mode = 'merge' } = {}) {
  if (!payload || payload.app !== 'shala-pravas' || !payload.stores) {
    throw new Error('INVALID_BACKUP');
  }

  let applied = 0;
  for (const store of STORES) {
    const incoming = Array.isArray(payload.stores[store]) ? payload.stores[store] : null;
    if (!incoming) continue;

    if (mode === 'replace') {
      await dbClear(store);
      for (const raw of incoming) {
        if (store === 'meta' && raw?.key === 'creditLine') continue;
        await dbPut(store, deserializeRecord(store, raw));
        applied++;
      }
    } else {
      // Smart Merge: newer updatedAt wins; preserve existing local PIN hash
      const local = await dbGetAll(store);
      const localMap = new Map(local.map((r) => [recordKey(store, r), r]));
      for (const raw of incoming) {
        const k = recordKey(store, raw);
        if (!k) continue;
        if (store === 'meta' && k === 'creditLine') continue;
        if (store === 'meta' && k === 'pinHash' && localMap.has(k) && localMap.get(k)?.value) {
          continue;
        }
        const existing = localMap.get(k);
        if (!existing) {
          await dbPut(store, deserializeRecord(store, raw));
          applied++;
        } else {
          const incTs = recordTimestamp(raw);
          const locTs = recordTimestamp(existing);
          if (incTs && (!locTs || incTs > locTs)) {
            await dbPut(store, deserializeRecord(store, raw));
            applied++;
          }
        }
      }
    }
  }
  return { applied };
}
