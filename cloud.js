/* Shala Pravas PWA — Supabase Multi-School Auth & Offline-First Cloud Sync */

import {
  STORES,
  dbGet,
  dbGetAll,
  dbPut,
  dbDelete,
  setMeta,
  getMeta,
  clearAllLocalData,
  recordKey,
  recordTimestamp,
  onDbChange
} from './db.js';
import { state, emit, loadInitialState } from './state.js';
import {
  fromGuDigits,
  cleanMobile,
  isValidMobile
} from './utils.js';

export const SUPABASE_URL = 'https://zckewiqclfdkxcufppcb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_eGhDWpVZRVNQjXkSzdm58g_m09eV8pM';

const STORAGE_BUCKET = 'trip-proofs';
const LS_CACHED_SESSION = 'sp_cached_school_session_v1';
const LS_LOCAL_OWNER = 'sp_local_owner_uid_v1';
const LS_GUEST_MODE = 'sp_guest_mode_v1';
const LS_LAST_SYNC = 'sp_last_sync_at_v1';

const SKIP_META_KEYS = new Set(['creditLine', 'pinHash']);

export const cloudState = {
  user: null,         // { id, diseCode, mobile, schoolName }
  guestMode: false,
  syncStatus: 'idle', // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  pendingCount: 0,
  lastSyncedAt: localStorage.getItem(LS_LAST_SYNC) || '',
  lastError: ''
};

let supabaseClient = null;
let dbHookAttached = false;
let syncInFlight = false;
let syncDebounceTimer = null;

function getSupabase() {
  if (supabaseClient) return supabaseClient;
  if (window.supabase && typeof window.supabase.createClient === 'function') {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
    return supabaseClient;
  }
  return null;
}

async function waitForSupabase(maxWaitMs = 3500) {
  let sb = getSupabase();
  if (sb) return sb;
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    await new Promise((r) => setTimeout(r, 80));
    sb = getSupabase();
    if (sb) return sb;
  }
  return null;
}

export function normalizeDise(raw) {
  return fromGuDigits(String(raw || '')).replace(/\D/g, '').slice(0, 11);
}

export function isValidDise(raw) {
  return /^\d{11}$/.test(normalizeDise(raw));
}

function diseToAuthEmail(dise) {
  return `shalapravas.${normalizeDise(dise)}@gmail.com`;
}

function queueStorageKey(uid) {
  return `sp_sync_queue_${uid}`;
}

function readQueue(uid) {
  if (!uid) return {};
  try {
    const raw = localStorage.getItem(queueStorageKey(uid));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeQueue(uid, qMap) {
  if (!uid) return;
  try {
    localStorage.setItem(queueStorageKey(uid), JSON.stringify(qMap));
  } catch {
    // ignore quota error
  }
  cloudState.pendingCount = Object.keys(qMap).length;
}

function saveCachedSession(user) {
  try {
    if (user) localStorage.setItem(LS_CACHED_SESSION, JSON.stringify(user));
    else localStorage.removeItem(LS_CACHED_SESSION);
  } catch {
    // ignore
  }
}

function readCachedSession() {
  try {
    const raw = localStorage.getItem(LS_CACHED_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setSyncStatus(status, errMsg = '') {
  cloudState.syncStatus = status;
  cloudState.lastError = errMsg;
  emit('cloud:changed', { ...cloudState });
}

function attachDbChangeHook() {
  if (dbHookAttached) return;
  dbHookAttached = true;

  onDbChange(({ op, store, key }) => {
    const uid = cloudState.user?.id;
    if (!uid || !store || !key) return;
    if (store === 'meta' && SKIP_META_KEYS.has(key)) return;

    const q = readQueue(uid);
    q[`${store}::${key}`] = { op, store, key, ts: new Date().toISOString() };
    writeQueue(uid, q);

    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    emit('cloud:changed', { ...cloudState });
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
      flushSyncQueue().catch(() => {});
    }, 1200);
  });

  window.addEventListener('online', () => {
    if (cloudState.user) {
      syncNow({ fullPull: false }).catch(() => {});
    }
  });

  window.addEventListener('offline', () => {
    if (cloudState.user) {
      setSyncStatus('offline');
    }
  });
}

/* ==================== SERIALIZATION HELPERS FOR SUPABASE ==================== */
function idbKeyFromString(store, keyStr) {
  if (store === 'tripParticipants' || store === 'scanLogs') {
    const idx = keyStr.indexOf('::');
    return idx >= 0 ? [keyStr.slice(0, idx), keyStr.slice(idx + 2)] : [keyStr, ''];
  }
  return keyStr;
}

async function prepareCloudRecord(uid, store, rec) {
  if (store !== 'attachments' || !rec) return rec;
  const copy = { ...rec };

  // Store heavy PDF binaries in private Supabase Storage bucket instead of JSONB
  if (copy.mimeType === 'application/pdf' && copy.pdfBytes) {
    const sb = getSupabase();
    if (sb) {
      const storagePath = `${uid}/${copy.id}.pdf`;
      const bytes = copy.pdfBytes instanceof Uint8Array
        ? copy.pdfBytes
        : new Uint8Array(Object.values(copy.pdfBytes));
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const { error } = await sb.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, blob, { upsert: true, contentType: 'application/pdf' });
      if (!error) {
        copy.storagePath = storagePath;
      }
    }
    delete copy.pdfBytes;
  }
  return copy;
}

async function hydrateFromCloudRecord(store, rec, localExisting) {
  if (store !== 'attachments' || !rec) return rec;
  const copy = { ...rec };

  if (copy.mimeType === 'application/pdf' && copy.storagePath) {
    if (localExisting?.pdfBytes instanceof Uint8Array && localExisting.pdfBytes.length > 0) {
      copy.pdfBytes = localExisting.pdfBytes;
    } else {
      const sb = getSupabase();
      if (sb) {
        try {
          const { data, error } = await sb.storage
            .from(STORAGE_BUCKET)
            .download(copy.storagePath);
          if (!error && data) {
            copy.pdfBytes = new Uint8Array(await data.arrayBuffer());
          }
        } catch (err) {
          console.warn('[cloud] PDF download skipped:', copy.storagePath, err);
        }
      }
    }
  }
  return copy;
}

async function ensureSchoolAccountRow(sb, authUser) {
  const { data } = await sb
    .from('school_accounts')
    .select('user_id, dise_code, mobile, school_name')
    .eq('user_id', authUser.id)
    .maybeSingle();

  if (data) {
    return {
      id: authUser.id,
      diseCode: data.dise_code,
      mobile: data.mobile,
      schoolName: data.school_name || ''
    };
  }

  // Fallback from auth user metadata if account row wasn't inserted yet
  const meta = authUser.user_metadata || {};
  const diseCode = meta.dise_code || normalizeDise(String(authUser.email || '').split('@')[0]);
  const mobile = meta.mobile || '';
  const schoolName = meta.school_name || '';

  if (diseCode && mobile) {
    await sb.from('school_accounts').upsert({
      user_id: authUser.id,
      dise_code: diseCode,
      mobile,
      school_name: schoolName,
      updated_at: new Date().toISOString()
    });
  }

  return { id: authUser.id, diseCode, mobile, schoolName };
}

/* ==================== AUTH LIFECYCLE ==================== */
export async function initCloudAuth() {
  attachDbChangeHook();
  const isGuest = localStorage.getItem(LS_GUEST_MODE) === '1';
  const cachedUser = readCachedSession();
  const sb = navigator.onLine ? await waitForSupabase(2500) : getSupabase();

  if (!navigator.onLine || !sb) {
    if (cachedUser?.id) {
      cloudState.user = cachedUser;
      cloudState.guestMode = false;
      cloudState.pendingCount = Object.keys(readQueue(cachedUser.id)).length;
      setSyncStatus('offline');
      return { authenticated: true, offlineSession: true, user: cachedUser };
    }
    cloudState.guestMode = isGuest;
    return { authenticated: false, guest: isGuest };
  }

  try {
    const { data, error } = await sb.auth.getSession();
    if (error || !data?.session?.user) {
      saveCachedSession(null);
      cloudState.user = null;
      cloudState.guestMode = isGuest;
      return { authenticated: false, guest: isGuest };
    }

    const schoolUser = await ensureSchoolAccountRow(sb, data.session.user);
    cloudState.user = schoolUser;
    cloudState.guestMode = false;
    saveCachedSession(schoolUser);
    localStorage.removeItem(LS_GUEST_MODE);
    cloudState.pendingCount = Object.keys(readQueue(schoolUser.id)).length;

    // Ensure local DB matches this logged-in school
    const prevOwner = localStorage.getItem(LS_LOCAL_OWNER);
    if (prevOwner && prevOwner !== schoolUser.id) {
      await clearAllLocalData();
    }
    localStorage.setItem(LS_LOCAL_OWNER, schoolUser.id);

    emit('cloud:changed', { ...cloudState });
    return { authenticated: true, user: schoolUser };
  } catch (err) {
    console.warn('[cloud] session check fallback:', err);
    if (cachedUser?.id) {
      cloudState.user = cachedUser;
      cloudState.pendingCount = Object.keys(readQueue(cachedUser.id)).length;
      setSyncStatus('offline');
      return { authenticated: true, offlineSession: true, user: cachedUser };
    }
    cloudState.guestMode = isGuest;
    return { authenticated: false, guest: isGuest };
  }
}

export async function loginWithDise(rawDise, password) {
  if (!navigator.onLine) throw new Error('OFFLINE');
  const sb = await waitForSupabase(3500);
  if (!sb) throw new Error('OFFLINE');

  const dise = normalizeDise(rawDise);
  if (!isValidDise(dise)) throw new Error('INVALID_DISE');
  if (!password || password.length < 6) throw new Error('INVALID_PASS');

  const { data, error } = await sb.auth.signInWithPassword({
    email: diseToAuthEmail(dise),
    password
  });

  if (error || !data?.user) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const schoolUser = await ensureSchoolAccountRow(sb, data.user);
  const prevOwner = localStorage.getItem(LS_LOCAL_OWNER);

  // Strict multi-school isolation: wipe any previous school/guest data on login
  if (prevOwner !== schoolUser.id) {
    await clearAllLocalData();
  }

  cloudState.user = schoolUser;
  cloudState.guestMode = false;
  saveCachedSession(schoolUser);
  localStorage.setItem(LS_LOCAL_OWNER, schoolUser.id);
  localStorage.removeItem(LS_GUEST_MODE);
  cloudState.pendingCount = Object.keys(readQueue(schoolUser.id)).length;

  await syncNow({ fullPull: true });

  // Seed schoolProfile dise/name/phone if cloud profile was empty
  const sp = await getMeta('schoolProfile');
  if (!sp.dise || (!sp.name && schoolUser.schoolName)) {
    await setMeta('schoolProfile', {
      ...sp,
      name: sp.name || schoolUser.schoolName || '',
      dise: sp.dise || schoolUser.diseCode,
      phone: sp.phone || schoolUser.mobile || ''
    });
  }

  await loadInitialState();
  emit('cloud:changed', { ...cloudState });
  return schoolUser;
}

export async function signupSchool({ diseCode, mobile, schoolName, password }) {
  if (!navigator.onLine) throw new Error('OFFLINE');
  const sb = await waitForSupabase(3500);
  if (!sb) throw new Error('OFFLINE');

  const dise = normalizeDise(diseCode);
  const mob = cleanMobile(mobile);
  const name = String(schoolName || '').trim();

  if (!isValidDise(dise)) throw new Error('INVALID_DISE');
  if (!isValidMobile(mob)) throw new Error('INVALID_MOBILE');
  if (!name) throw new Error('REQ_FIELDS');
  if (!password || password.length < 6) throw new Error('INVALID_PASS');

  // 1. Check duplicate DISE or Mobile via SECURITY DEFINER RPC
  const { data: avail, error: rpcErr } = await sb.rpc('check_signup_availability', {
    p_dise: dise,
    p_mobile: mob
  });
  if (!rpcErr && avail) {
    if (avail.dise_taken) throw new Error('DISE_TAKEN');
    if (avail.mobile_taken) throw new Error('MOBILE_TAKEN');
  }

  // 2. Create Supabase Auth account
  const { data, error } = await sb.auth.signUp({
    email: diseToAuthEmail(dise),
    password,
    options: {
      data: { dise_code: dise, mobile: mob, school_name: name }
    }
  });

  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('already registered') || msg.includes('already exists')) {
      throw new Error('DISE_TAKEN');
    }
    throw new Error(error.message || 'SIGNUP_FAILED');
  }

  if (!data?.session || !data?.user) {
    throw new Error('EMAIL_CONFIRM_ON');
  }

  // 3. Register unique DISE + Mobile in school_accounts
  const { error: accErr } = await sb.from('school_accounts').insert({
    user_id: data.user.id,
    dise_code: dise,
    mobile: mob,
    school_name: name
  });
  if (accErr) {
    const msg = String(accErr.message || '').toLowerCase();
    if (msg.includes('mobile')) throw new Error('MOBILE_TAKEN');
    if (msg.includes('dise')) throw new Error('DISE_TAKEN');
  }

  const prevOwner = localStorage.getItem(LS_LOCAL_OWNER);
  // If browser previously belonged to another logged-in school, wipe it first.
  // If user came from Guest/Local mode (no prevOwner), preserve their local work and upload it!
  if (prevOwner && prevOwner !== data.user.id) {
    await clearAllLocalData();
  }

  const schoolUser = { id: data.user.id, diseCode: dise, mobile: mob, schoolName: name };
  cloudState.user = schoolUser;
  cloudState.guestMode = false;
  saveCachedSession(schoolUser);
  localStorage.setItem(LS_LOCAL_OWNER, schoolUser.id);
  localStorage.removeItem(LS_GUEST_MODE);

  // Pre-fill schoolProfile with registration details if missing
  const sp = await getMeta('schoolProfile');
  await setMeta('schoolProfile', {
    ...sp,
    name: sp.name || name,
    dise: dise,
    phone: sp.phone || mob
  });

  await pushAllLocalToCloud();
  await loadInitialState();
  emit('cloud:changed', { ...cloudState });
  return schoolUser;
}

export async function logoutSchool() {
  const uid = cloudState.user?.id;
  if (uid && navigator.onLine) {
    try { await flushSyncQueue(); } catch { /* ignore */ }
  }

  const sb = getSupabase();
  if (sb) {
    try { await sb.auth.signOut(); } catch { /* ignore */ }
  }

  if (uid) {
    localStorage.removeItem(queueStorageKey(uid));
  }
  saveCachedSession(null);
  localStorage.removeItem(LS_LOCAL_OWNER);
  localStorage.removeItem(LS_GUEST_MODE);
  localStorage.removeItem(LS_LAST_SYNC);

  await clearAllLocalData();

  cloudState.user = null;
  cloudState.guestMode = false;
  cloudState.pendingCount = 0;
  cloudState.lastSyncedAt = '';
  setSyncStatus('idle');
  await loadInitialState();
}

export async function changeSchoolPassword(newPassword) {
  if (!navigator.onLine) throw new Error('OFFLINE');
  const sb = getSupabase();
  if (!sb || !cloudState.user) throw new Error('NOT_LOGGED_IN');
  if (!newPassword || newPassword.length < 6) throw new Error('INVALID_PASS');
  const { error } = await sb.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message || 'PASS_UPDATE_FAILED');
}

export function enterGuestOfflineMode() {
  cloudState.guestMode = true;
  localStorage.setItem(LS_GUEST_MODE, '1');
  emit('cloud:changed', { ...cloudState });
}

/* ==================== SYNC ENGINE (QUEUE FLUSH + FULL PULL/PUSH) ==================== */
export async function flushSyncQueue() {
  const uid = cloudState.user?.id;
  if (!uid) return { flushed: 0 };
  if (!navigator.onLine) {
    setSyncStatus('offline');
    return { flushed: 0 };
  }
  const sb = getSupabase();
  if (!sb) return { flushed: 0 };

  const q = readQueue(uid);
  const items = Object.values(q);
  if (items.length === 0) {
    if (cloudState.syncStatus !== 'syncing') setSyncStatus('synced');
    return { flushed: 0 };
  }

  setSyncStatus('syncing');
  let flushed = 0;
  const remaining = { ...q };

  try {
    const upserts = [];
    const deletes = [];

    for (const item of items) {
      const qKey = `${item.store}::${item.key}`;
      if (item.store === 'meta' && SKIP_META_KEYS.has(item.key)) {
        delete remaining[qKey];
        continue;
      }

      if (item.op === 'delete') {
        deletes.push(item);
      } else {
        const localRec = await dbGet(item.store, idbKeyFromString(item.store, item.key));
        if (!localRec) {
          deletes.push(item);
        } else {
          const cloudData = await prepareCloudRecord(uid, item.store, localRec);
          upserts.push({
            qKey,
            row: {
              user_id: uid,
              store_name: item.store,
              record_key: item.key,
              data: cloudData,
              updated_at: recordTimestamp(localRec) || new Date().toISOString()
            }
          });
        }
      }
    }

    // Batch upsert in chunks of 20 (safe for student photos & large records)
    for (let i = 0; i < upserts.length; i += 20) {
      const batch = upserts.slice(i, i + 20);
      const { error } = await sb
        .from('school_records')
        .upsert(batch.map((b) => b.row), { onConflict: 'user_id,store_name,record_key' });
      if (error) throw error;
      for (const b of batch) {
        delete remaining[b.qKey];
        flushed++;
      }
    }

    // Apply deletes
    for (const del of deletes) {
      const { error } = await sb
        .from('school_records')
        .delete()
        .eq('user_id', uid)
        .eq('store_name', del.store)
        .eq('record_key', del.key);
      if (error) throw error;
      if (del.store === 'attachments') {
        await sb.storage.from(STORAGE_BUCKET).remove([`${uid}/${del.key}.pdf`]).catch(() => {});
      }
      delete remaining[`${del.store}::${del.key}`];
      flushed++;
    }

    // Keep school_accounts.school_name fresh when schoolProfile changes
    const sp = await getMeta('schoolProfile');
    if (sp?.name && sp.name !== cloudState.user.schoolName) {
      await sb.from('school_accounts').update({
        school_name: sp.name,
        updated_at: new Date().toISOString()
      }).eq('user_id', uid);
      cloudState.user.schoolName = sp.name;
      saveCachedSession(cloudState.user);
    }

    writeQueue(uid, remaining);
    cloudState.lastSyncedAt = new Date().toISOString();
    localStorage.setItem(LS_LAST_SYNC, cloudState.lastSyncedAt);
    setSyncStatus('synced');
    return { flushed };
  } catch (err) {
    console.error('[cloud] flush error:', err);
    writeQueue(uid, remaining);
    setSyncStatus('error', err.message || 'Sync error');
    throw err;
  }
}

export async function pushAllLocalToCloud() {
  const uid = cloudState.user?.id;
  if (!uid || !navigator.onLine) return;
  const sb = getSupabase();
  if (!sb) return;

  setSyncStatus('syncing');
  try {
    const allRows = [];
    for (const store of STORES) {
      const localList = await dbGetAll(store);
      for (const rec of localList) {
        const key = recordKey(store, rec);
        if (!key) continue;
        if (store === 'meta' && SKIP_META_KEYS.has(key)) continue;
        const cloudData = await prepareCloudRecord(uid, store, rec);
        allRows.push({
          user_id: uid,
          store_name: store,
          record_key: key,
          data: cloudData,
          updated_at: recordTimestamp(rec) || new Date().toISOString()
        });
      }
    }

    for (let i = 0; i < allRows.length; i += 20) {
      const batch = allRows.slice(i, i + 20);
      const { error } = await sb
        .from('school_records')
        .upsert(batch, { onConflict: 'user_id,store_name,record_key' });
      if (error) throw error;
    }

    writeQueue(uid, {});
    cloudState.lastSyncedAt = new Date().toISOString();
    localStorage.setItem(LS_LAST_SYNC, cloudState.lastSyncedAt);
    setSyncStatus('synced');
  } catch (err) {
    console.error('[cloud] pushAll error:', err);
    setSyncStatus('error', err.message || 'Push failed');
    throw err;
  }
}

export async function syncNow({ fullPull = false } = {}) {
  const uid = cloudState.user?.id;
  if (!uid) return { pulled: 0, pushed: 0 };
  if (!navigator.onLine) {
    setSyncStatus('offline');
    return { pulled: 0, pushed: 0 };
  }
  const sb = getSupabase();
  if (!sb) return { pulled: 0, pushed: 0 };
  if (syncInFlight) return { pulled: 0, pushed: 0 };

  syncInFlight = true;
  setSyncStatus('syncing');

  try {
    // 1. Push any queued local changes first
    const { flushed } = await flushSyncQueue();

    // 2. Paginated pull of ALL cloud records belonging to this school
    const remoteRows = [];
    let from = 0;
    const pageSize = 1000;
    while (true) {
      const { data, error } = await sb
        .from('school_records')
        .select('store_name, record_key, data, updated_at')
        .eq('user_id', uid)
        .range(from, from + pageSize - 1);
      if (error) throw error;
      if (!data || data.length === 0) break;
      remoteRows.push(...data);
      if (data.length < pageSize) break;
      from += pageSize;
    }

    const remoteMap = new Map();
    for (const r of remoteRows) {
      remoteMap.set(`${r.store_name}::${r.record_key}`, r);
    }

    let pulled = 0;
    let pushedExtra = 0;
    const extraUpserts = [];

    for (const store of STORES) {
      const localList = await dbGetAll(store);
      const localMap = new Map(localList.map((rec) => [recordKey(store, rec), rec]));

      // Apply newer or missing remote records into local IndexedDB (silent)
      for (const r of remoteRows) {
        if (r.store_name !== store) continue;
        if (store === 'meta' && SKIP_META_KEYS.has(r.record_key)) continue;

        const localRec = localMap.get(r.record_key);
        const remoteTs = String(r.data?.updatedAt || r.data?.scannedAt || r.updated_at || '');
        const localTs = localRec ? recordTimestamp(localRec) : '';

        if (!localRec || fullPull || (remoteTs && (!localTs || remoteTs > localTs))) {
          const hydrated = await hydrateFromCloudRecord(store, r.data, localRec);
          await dbPut(store, hydrated, { silent: true });
          pulled++;
        }
      }

      // Push local records that don't exist in cloud yet
      if (!fullPull) {
        for (const [k, localRec] of localMap.entries()) {
          if (store === 'meta' && SKIP_META_KEYS.has(k)) continue;
          if (!remoteMap.has(`${store}::${k}`)) {
            const cloudData = await prepareCloudRecord(uid, store, localRec);
            extraUpserts.push({
              user_id: uid,
              store_name: store,
              record_key: k,
              data: cloudData,
              updated_at: recordTimestamp(localRec) || new Date().toISOString()
            });
          }
        }
      }
    }

    for (let i = 0; i < extraUpserts.length; i += 20) {
      const batch = extraUpserts.slice(i, i + 20);
      const { error } = await sb
        .from('school_records')
        .upsert(batch, { onConflict: 'user_id,store_name,record_key' });
      if (error) throw error;
      pushedExtra += batch.length;
    }

    cloudState.lastSyncedAt = new Date().toISOString();
    localStorage.setItem(LS_LAST_SYNC, cloudState.lastSyncedAt);
    setSyncStatus('synced');

    if (pulled > 0 && state.initialized) {
      await loadInitialState();
    }

    return { pulled, pushed: flushed + pushedExtra };
  } catch (err) {
    console.error('[cloud] syncNow error:', err);
    setSyncStatus('error', err.message || 'Sync failed');
    throw err;
  } finally {
    syncInFlight = false;
  }
}
