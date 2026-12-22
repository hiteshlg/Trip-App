/* Shala Pravas PWA — Shared Utilities */

export const APP_CREDIT = 'Created by Hitesh L. Goswami';

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const GU_DIGITS = ['૦', '૧', '૨', '૩', '૪', '૫', '૬', '૭', '૮', '૯'];

export function toGuDigits(val) {
  return String(val ?? '').replace(/\d/g, (d) => GU_DIGITS[Number(d)]);
}

export function fromGuDigits(val) {
  return String(val ?? '').replace(/[૦-૯]/g, (ch) => String(GU_DIGITS.indexOf(ch)));
}

export function cleanMobile(val) {
  return fromGuDigits(val || '').replace(/\D/g, '').slice(-10);
}

export function isValidMobile(val) {
  return /^[6-9]\d{9}$/.test(cleanMobile(val));
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateIN(isoDate) {
  if (!isoDate) return '—';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function getInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = Array.from(parts[0])[0] || '';
  const second = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] || '') : '';
  return (first + second).toUpperCase();
}

export function normalizeStd(val) {
  const s = fromGuDigits(String(val ?? '').trim())
    .replace(/^(std\.?|standard|class|ધોરણ|ધો\.?)\s*/i, '')
    .trim();
  return s;
}

export function normalizeGender(val) {
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return 'M';
  if (
    s === 'f' || s === 'female' || s === 'girl' || s === 'girls' || s === 'g' ||
    s.includes('કન્યા') || s.includes('છોકરી') || s.includes('સ્ત્રી') || s.includes('બહેન')
  ) {
    return 'F';
  }
  return 'M';
}

export function normalizeBloodGroup(val) {
  const s = String(val ?? '').trim().toUpperCase().replace(/\s+/g, '');
  const allowed = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
  return allowed.includes(s) ? s : '';
}

export function parseFlexibleDate(val) {
  if (val === null || val === undefined || val === '') return '';

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof val === 'number' && val > 20000 && val < 60000) {
    const utcDays = Math.floor(val - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  const raw = fromGuDigits(String(val).trim());
  if (!raw) return '';

  if (/^\d{5}$/.test(raw)) {
    return parseFlexibleDate(Number(raw));
  }

  let m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  m = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
    if (y < 100) y += y >= 40 ? 1900 : 2000;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return '';
}

export function parseDelimitedText(text) {
  const clean = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!clean) return [];

  const firstLine = clean.split('\n')[0] || '';
  const delimiter = firstLine.includes('\t') ? '\t' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);

  return rows;
}

export function getDocExpiryStatus(isoDate, referenceIso = null) {
  if (!isoDate) return { status: 'missing', daysLeft: null };
  const ref = referenceIso ? new Date(`${referenceIso}T00:00:00`) : new Date();
  ref.setHours(0, 0, 0, 0);
  const exp = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return { status: 'missing', daysLeft: null };
  const diffDays = Math.round((exp.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { status: 'expired', daysLeft: diffDays };
  if (diffDays <= 30) return { status: 'soon', daysLeft: diffDays };
  return { status: 'valid', daysLeft: diffDays };
}

export function summarizeVehicleDocs(docs = {}, referenceIso = null) {
  const keys = ['rcExpiry', 'insExpiry', 'fitnessExpiry', 'permitExpiry', 'pucExpiry'];
  let expired = 0, soon = 0, valid = 0, missing = 0;
  for (const k of keys) {
    const { status } = getDocExpiryStatus(docs[k], referenceIso);
    if (status === 'expired') expired++;
    else if (status === 'soon') soon++;
    else if (status === 'valid') valid++;
    else missing++;
  }
  return { expired, soon, valid, missing };
}

export async function sha256Hex(text) {
  const input = `sp_salt_v1::${text}`;
  if (window.crypto && window.crypto.subtle) {
    const buf = new TextEncoder().encode(input);
    const hashBuf = await window.crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fallbackSha256(input);
}

function fallbackSha256(ascii) {
  const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += String.fromCharCode(128);
  while ((ascii.length % 64) - 56) ascii += String.fromCharCode(0);
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
        (w[i] = i < 16 ? w[i] : (
          w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
          w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Image decode failed'));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export async function compressImageToDataUrl(file, { maxWidth = 300, maxHeight = 300, mimeType = 'image/png', quality = 0.85 } = {}) {
  const src = await readFileAsDataUrl(file);
  const img = await loadImageElement(src);
  let { width, height } = img;
  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
  width = Math.round(width * ratio);
  height = Math.round(height * ratio);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL(mimeType, quality);
}

export function renderSquareCropFromImage(img, { size = 240, quality = 0.78, rotateDeg = 0, zoom = 1 } = {}) {
  const rad = ((rotateDeg % 360) * Math.PI) / 180;
  const swap = Math.abs(rotateDeg % 180) === 90;
  const effW = swap ? img.height : img.width;
  const effH = swap ? img.width : img.height;

  const baseScale = Math.max(size / effW, size / effH);
  const finalScale = baseScale * Math.max(1, Number(zoom) || 1);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(rad);
  ctx.scale(finalScale, finalScale);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const approxBytes = Math.round((dataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
  return { dataUrl, approxBytes };
}

export async function compressStudentPhotoFile(file, opts = {}) {
  const src = await readFileAsDataUrl(file);
  const img = await loadImageElement(src);
  return renderSquareCropFromImage(img, opts);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 500);
}

export function showToast(message, type = 'info', duration = 3000) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, duration);
}

export function openModal({ title, bodyHtml, footerHtml = '', wide = false, onMount = null }) {
  const host = document.getElementById('modal-host');
  if (!host) return;
  host.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-dialog ${wide ? 'modal-wide' : ''}">
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(title)}</h3>
          <button type="button" class="icon-btn" id="modal-close-x" aria-label="Close">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    </div>
  `;

  const close = () => closeModal();
  host.querySelector('#modal-close-x')?.addEventListener('click', close);
  host.querySelector('#active-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'active-modal-backdrop') close();
  });

  if (typeof onMount === 'function') {
    onMount(host, close);
  }
}

export function closeModal() {
  const host = document.getElementById('modal-host');
  if (host) host.innerHTML = '';
}

export function confirmDialog({ title, message, confirmLabel, cancelLabel, danger = true }) {
  return new Promise((resolve) => {
    openModal({
      title,
      bodyHtml: `<p style="margin:0; font-size:14.5px; color:#334155;">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="cf-cancel">${escapeHtml(cancelLabel)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cf-ok">${escapeHtml(confirmLabel)}</button>
      `,
      onMount: (host, close) => {
        host.querySelector('#cf-cancel').addEventListener('click', () => { close(); resolve(false); });
        host.querySelector('#cf-ok').addEventListener('click', () => { close(); resolve(true); });
      }
    });
  });
}

export const GUJARAT_DISTRICTS = [
  'અમદાવાદ', 'અમરેલી', 'આણંદ', 'અરવલ્લી', 'બનાસકાંઠા', 'વાવ-થરાદ',
  'ભરૂચ', 'ભાવનગર', 'બોટાદ', 'છોટાઉદેપુર', 'દાહોદ', 'ડાંગ',
  'દેવભૂમિ દ્વારકા', 'ગાંધીનગર', 'ગીર સોમનાથ', 'જામનગર', 'જૂનાગઢ',
  'કચ્છ', 'ખેડા', 'મહીસાગર', 'મહેસાણા', 'મોરબી', 'નર્મદા', 'નવસારી',
  'પંચમહાલ', 'પાટણ', 'પોરબંદર', 'રાજકોટ', 'સાબરકાંઠા', 'સુરત',
  'સુરેન્દ્રનગર', 'તાપી', 'વડોદરા', 'વલસાડ'
];

export const SCHOOL_TYPES = [
  'સરકારી માધ્યમિક શાળા',
  'સરકારી ઉચ્ચતર માધ્યમિક શાળા',
  'સરકારી પ્રાથમિક શાળા',
  'ગ્રાન્ટેડ માધ્યમિક / ઉ.મા. શાળા',
  'ગ્રાન્ટેડ પ્રાથમિક શાળા',
  'નોન-ગ્રાન્ટેડ (ખાનગી) શાળા'
];

export function calculateAgeYears(dobIso, refIso = null) {
  if (!dobIso) return null;
  const parts = String(dobIso).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [by, bm, bd] = parts;

  let ry, rm, rd;
  if (refIso && /^\d{4}-\d{2}-\d{2}$/.test(String(refIso))) {
    [ry, rm, rd] = String(refIso).split('-').map(Number);
  } else {
    const now = new Date();
    ry = now.getFullYear();
    rm = now.getMonth() + 1;
    rd = now.getDate();
  }

  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age >= 0 && age <= 100 ? age : null;
}

export function calculateTripDays(startIso, endIso) {
  if (!startIso) return 1;
  const s = new Date(`${startIso}T00:00:00`);
  const e = endIso ? new Date(`${endIso}T00:00:00`) : s;
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff + 1);
}

export function getTripSubmissionCheck(startIso, tourScope = 'state') {
  const reqDays = tourScope === 'out-of-state' ? 25 : 15;
  if (!startIso) {
    return { reqDays, daysUntil: null, tooSoon: false, afterFeb: false };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(start.getTime())) {
    return { reqDays, daysUntil: null, tooSoon: false, afterFeb: false };
  }
  const daysUntil = Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const startMonth = start.getMonth() + 1;
  const afterFeb = startMonth >= 3 && startMonth <= 5;
  const tooSoon = daysUntil >= 0 && daysUntil < reqDays;
  return { reqDays, daysUntil, tooSoon, afterFeb };
}

export function summarizeAgeBrackets(students = [], refIso = null) {
  const exactMap = new Map();
  const slabs = {
    below5:   { boys: 0, girls: 0, total: 0 },
    age5to12: { boys: 0, girls: 0, total: 0 },
    age13to15:{ boys: 0, girls: 0, total: 0 },
    above15:  { boys: 0, girls: 0, total: 0 },
    unknown:  { boys: 0, girls: 0, total: 0 }
  };
  const missingDobStudents = [];
  const enriched = [];

  for (const st of students) {
    const age = calculateAgeYears(st.dob, refIso);
    const isGirl = st.gender === 'F';
    enriched.push({ student: st, age });

    if (age === null) {
      missingDobStudents.push(st);
      if (isGirl) slabs.unknown.girls++;
      else slabs.unknown.boys++;
      slabs.unknown.total++;
      continue;
    }

    if (!exactMap.has(age)) exactMap.set(age, { age, boys: 0, girls: 0, total: 0 });
    const row = exactMap.get(age);
    if (isGirl) row.girls++;
    else row.boys++;
    row.total++;

    const bucket = age < 5
      ? slabs.below5
      : age <= 12
        ? slabs.age5to12
        : age <= 15
          ? slabs.age13to15
          : slabs.above15;
    if (isGirl) bucket.girls++;
    else bucket.boys++;
    bucket.total++;
  }

  const byExactAge = Array.from(exactMap.values()).sort((a, b) => a.age - b.age);
  enriched.sort((a, b) => {
    const aVal = a.age === null ? 999 : a.age;
    const bVal = b.age === null ? 999 : b.age;
    if (aVal !== bVal) return aVal - bVal;
    const gCmp = (a.student.gender === 'F' ? 1 : 0) - (b.student.gender === 'F' ? 1 : 0);
    if (gCmp !== 0) return gCmp;
    return String(a.student.name || '').localeCompare(String(b.student.name || ''), 'gu');
  });

  return { byExactAge, slabs, missingDobStudents, enriched };
}
