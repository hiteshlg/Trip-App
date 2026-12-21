/* Shala Pravas PWA — Reactive App State & Event Bus */

import { getAllMeta, dbGetAll, setMeta } from './db.js';

const listeners = new Map();

export const state = {
  initialized: false,
  activeTab: 'dashboard',
  settingsSubTab: 'school',
  unlocked: true,
  online: navigator.onLine,
  swReady: false,
  meta: null,
  teachers: [],
  vehicles: [],
  students: [],
  trips: []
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
  state.students = students;
  state.trips = trips;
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

export function setActiveTab(tabId) {
  if (state.activeTab === tabId) return;
  state.activeTab = tabId;
  emit('nav:changed', tabId);
}

export function setSettingsSubTab(subId) {
  state.settingsSubTab = subId;
  emit('settings:subtab', subId);
}

export async function setUiLanguage(lang) {
  const clean = lang === 'en' ? 'en' : 'gu';
  state.meta.uiLang = clean;
  await setMeta('uiLang', clean);
  document.documentElement.lang = clean;
  emit('lang:changed', clean);
}
