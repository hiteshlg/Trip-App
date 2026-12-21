/* Shala Pravas PWA — Reactive App State & Event Bus */

import { getAllMeta, dbGetAll, dbGetAllByIndex, setMeta } from './db.js';

const listeners = new Map();

export const state = {
  initialized: false,
  activeTab: 'dashboard',
  settingsSubTab: 'school',
  rosterSubTab: 'list',
  tripsSubTab: 'details',
  pdfSubTab: 'builder',
  idqrSubTab: 'idcards',
  unlocked: true,
  online: navigator.onLine,
  swReady: false,
  meta: null,
  teachers: [],
  vehicles: [],
  students: [],
  trips: [],
  tripParticipants: [],
  attachments: [],
  checkpoints: [],
  scanLogs: [],
  ledger: []
};

export function on(eventName, handler) {
  if (!listeners.has(eventName)) listeners.set(eventName, new Set());
  listeners.get(eventName).add(handler);
  return () => listeners.get(eventName)?.delete(handler);
}

export function emit(eventName, detail) {
  const set = listeners.get(eventName);
  if (!set) return;
  for (const fn of set) {
    try {
      fn(detail);
    } catch (err) {
      console.error(`[state] handler error for "${eventName}":`, err);
    }
  }
}

export function sortStudents(list) {
  return [...list].sort((a, b) => {
    const stdA = String(a.std || '');
    const stdB = String(b.std || '');
    const stdCmp = stdA.localeCompare(stdB, 'en', { numeric: true, sensitivity: 'base' });
    if (stdCmp !== 0) return stdCmp;

    const divCmp = String(a.div || '').localeCompare(String(b.div || ''), 'en', { numeric: true, sensitivity: 'base' });
    if (divCmp !== 0) return divCmp;

    const rollCmp = String(a.rollOrGr || '').localeCompare(String(b.rollOrGr || ''), 'en', { numeric: true, sensitivity: 'base' });
    if (rollCmp !== 0) return rollCmp;

    return String(a.name || '').localeCompare(String(b.name || ''), 'gu');
  });
}

export function sortTrips(list) {
  return [...list].sort((a, b) => {
    const da = b.startDate || b.createdAt || '';
    const db = a.startDate || a.createdAt || '';
    return da.localeCompare(db);
  });
}

export function getActiveTrip() {
  const id = state.meta?.activeTripId;
  if (!id) return null;
  return state.trips.find((tr) => tr.id === id) || null;
}

async function loadActiveTripScopedStores(tripId) {
  if (!tripId) {
    state.tripParticipants = [];
    state.attachments = [];
    state.checkpoints = [];
    state.scanLogs = [];
    state.ledger = [];
    return;
  }
  const [parts, atts, cps, scans, ledg] = await Promise.all([
    dbGetAllByIndex('tripParticipants', 'tripId', tripId),
    dbGetAllByIndex('attachments', 'tripId', tripId),
    dbGetAllByIndex('checkpoints', 'tripId', tripId),
    dbGetAllByIndex('scanLogs', 'tripId', tripId),
    dbGetAllByIndex('ledger', 'tripId', tripId)
  ]);
  state.tripParticipants = parts;
  state.attachments = atts.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  state.checkpoints = cps.sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
  state.scanLogs = scans;
  state.ledger = ledg;
}

export async function loadInitialState() {
  const [meta, teachers, vehicles, students, trips] = await Promise.all([
    getAllMeta(),
    dbGetAll('teachers'),
    dbGetAll('vehicles'),
    dbGetAll('students'),
    dbGetAll('trips')
  ]);

  state.meta = meta;
  state.teachers = teachers.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'gu'));
  state.vehicles = vehicles.sort((a, b) => (a.label || '').localeCompare(b.label || '', 'gu'));
  state.students = sortStudents(students);
  state.trips = sortTrips(trips);

  if (state.meta.activeTripId && !state.trips.some((x) => x.id === state.meta.activeTripId)) {
    state.meta.activeTripId = state.trips[0]?.id || '';
    await setMeta('activeTripId', state.meta.activeTripId);
  } else if (!state.meta.activeTripId && state.trips.length > 0) {
    state.meta.activeTripId = state.trips[0].id;
    await setMeta('activeTripId', state.meta.activeTripId);
  }

  await loadActiveTripScopedStores(state.meta.activeTripId);

  state.unlocked = !meta.pinHash;
  state.initialized = true;

  emit('state:loaded', state);
  return state;
}

export async function refreshMasterLists() {
  const [meta, teachers, vehicles] = await Promise.all([
    getAllMeta(),
    dbGetAll('teachers'),
    dbGetAll('vehicles')
  ]);
  state.meta = meta;
  state.teachers = teachers.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'gu'));
  state.vehicles = vehicles.sort((a, b) => (a.label || '').localeCompare(b.label || '', 'gu'));
  emit('state:changed', { scope: 'master' });
}

export async function refreshStudents() {
  const students = await dbGetAll('students');
  state.students = sortStudents(students);
  emit('state:changed', { scope: 'students' });
}

export async function refreshTrips() {
  const trips = await dbGetAll('trips');
  state.trips = sortTrips(trips);
  if (state.meta.activeTripId && !state.trips.some((x) => x.id === state.meta.activeTripId)) {
    state.meta.activeTripId = state.trips[0]?.id || '';
    await setMeta('activeTripId', state.meta.activeTripId);
  } else if (!state.meta.activeTripId && state.trips.length > 0) {
    state.meta.activeTripId = state.trips[0].id;
    await setMeta('activeTripId', state.meta.activeTripId);
  }
  await loadActiveTripScopedStores(state.meta.activeTripId);
  emit('state:changed', { scope: 'trips' });
}

export async function refreshTripParticipants(tripId = state.meta?.activeTripId) {
  state.tripParticipants = tripId
    ? await dbGetAllByIndex('tripParticipants', 'tripId', tripId)
    : [];
  emit('participants:changed', state.tripParticipants);
}

export async function refreshAttachments(tripId = state.meta?.activeTripId) {
  const atts = tripId
    ? await dbGetAllByIndex('attachments', 'tripId', tripId)
    : [];
  state.attachments = atts.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  emit('state:changed', { scope: 'attachments' });
}

export async function refreshCheckpointsAndScans(tripId = state.meta?.activeTripId, silent = false) {
  if (!tripId) {
    state.checkpoints = [];
    state.scanLogs = [];
  } else {
    const [cps, scans] = await Promise.all([
      dbGetAllByIndex('checkpoints', 'tripId', tripId),
      dbGetAllByIndex('scanLogs', 'tripId', tripId)
    ]);
    state.checkpoints = cps.sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
    state.scanLogs = scans;
  }
  if (!silent) {
    emit('state:changed', { scope: 'scans' });
  }
}


export async function refreshLedger(tripId = state.meta?.activeTripId) {
  state.ledger = tripId
    ? await dbGetAllByIndex('ledger', 'tripId', tripId)
    : [];
  emit('state:changed', { scope: 'ledger' });
}

export async function setActiveTrip(tripId) {
  state.meta.activeTripId = tripId || '';
  await setMeta('activeTripId', state.meta.activeTripId);
  await loadActiveTripScopedStores(state.meta.activeTripId);
  emit('state:changed', { scope: 'activeTrip' });
}

export function setActiveTab(tabId) {
  if (state.activeTab === tabId) return;
  state.activeTab = tabId;
  emit('nav:changed', tabId);
}

export function setSettingsSubTab(subId) {
  state.settingsSubTab = subId;
  emit('settings:subtab', subId);
}

export function setRosterSubTab(subId) {
  state.rosterSubTab = subId;
  emit('roster:subtab', subId);
}

export function setTripsSubTab(subId) {
  state.tripsSubTab = subId;
  emit('trips:subtab', subId);
}

export function setPdfSubTab(subId) {
  state.pdfSubTab = subId;
  emit('pdf:subtab', subId);
}

export function setIdqrSubTab(subId) {
  state.idqrSubTab = subId;
  emit('idqr:subtab', subId);
}

export async function setUiLanguage(lang) {
  const clean = lang === 'en' ? 'en' : 'gu';
  state.meta.uiLang = clean;
  await setMeta('uiLang', clean);
  document.documentElement.lang = clean;
  emit('lang:changed', clean);
}
