/* Shala Pravas PWA — Safety QR ID Cards (4-up Fold / 8-up Duplex), Offline Camera QR Scanner & Co-Teacher Sync */

import { dbPut, dbDelete } from './db.js';
import {
  state,
  getActiveTrip,
  refreshTripParticipants,
  refreshCheckpointsAndScans,
  setActiveTab,
  setIdqrSubTab
} from './state.js';
import { t } from './i18n.js';
import {
  APP_CREDIT,
  escapeHtml,
  uid,
  cleanMobile,
  formatDateIN,
  toGuDigits,
  getInitials,
  downloadBlob,
  showToast,
  openModal
} from './utils.js';
import { renderWhatsAppSubTab } from './whatsapp.js';

const PRESET_CHECKPOINTS = [
  'શાળાએથી ઉપડતાં',
  'નાસ્તાનો સ્ટોપ',
  'મુખ્ય પ્રવાસ સ્થળ',
  'બપોર ભોજન સ્ટોપ',
  'પરત શાળા તરફ ઉપડતાં',
  'શાળાએ સુરક્ષિત પહોંચ્યાં'
];

// Transient UI state
const uiQr = {
  idCategory: 'students', // 'students' | 'staff'
  idBusFilter: '',
  idLayoutOverride: '',     // '' uses meta.idCardMode
  hideParentOverride: null, // null uses !meta.showParentPhoneOnId
  scanBusId: '',
  checkpointId: '',
  scanViewMode: 'camera',   // 'camera' | 'missing' | 'manual'
  manualSearch: '',
  lastResult: null,         // { tone: 'valid'|'dup'|'wrong'|'old'|'unknown', title, detail, student, extraHtml, time }
  buildingPdf: false
};

// Camera stream lifecycle
let activeStream = null;
let scanRafId = null;
let cameraRunning = false;
let lastScanCode = '';
let lastScanTime = 0;
let audioCtx = null;

export function stopActiveCamera() {
  cameraRunning = false;
  if (scanRafId) {
    cancelAnimationFrame(scanRafId);
    scanRafId = null;
  }
  if (activeStream) {
    try {
      activeStream.getTracks().forEach((tr) => tr.stop());
    } catch {
      // ignore
    }
    activeStream = null;
  }
}

/* ==================== 1. COMPACT QR PAYLOAD & CHECKSUM ==================== */
function shortCode(id) {
  const s = String(id || 'NONE').replace(/[^A-Za-z0-9]/g, '');
  return (s.slice(-6) || 'NONE').toUpperCase();
}

function crc16Hex(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i);
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) ? ((crc >>> 1) ^ 0xA001) : (crc >>> 1);
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function encodeStudentQrPayload(tripId, busId, studentId) {
  const body = `SP1|${shortCode(tripId)}|${shortCode(busId || 'NONE')}|${studentId}`;
  return `${body}|${crc16Hex(body)}`;
}

export function decodeStudentQrPayload(rawText) {
  const clean = String(rawText || '').trim();
  const parts = clean.split('|');
  if (parts.length !== 5 || parts[0] !== 'SP1') return null;
  const body = parts.slice(0, 4).join('|');
  if (crc16Hex(body) !== parts[4].toUpperCase()) return null;
  return {
    tripShort: parts[1],
    busShort: parts[2],
    studentId: parts[3]
  };
}

function buildQrDataUrl(text) {
  if (typeof window.qrcode !== 'function') return '';
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const cell = 4;
    const margin = 8;
    const size = count * cell + margin * 2;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0F172A';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(margin + c * cell, margin + r * cell, cell, cell);
        }
      }
    }
    return canvas.toDataURL('image/png');
  } catch (err) {
    console.warn('QR render error:', err);
    return '';
  }
}

/* ==================== 2. AUDIO & HAPTIC FEEDBACK ==================== */
function playTone(toneType) {
  try {
    if (navigator.vibrate) {
      if (toneType === 'valid') navigator.vibrate(80);
      else if (toneType === 'dup') navigator.vibrate([60, 50, 60]);
      else navigator.vibrate([200, 90, 200]);
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const beep = (freq, startOffset, dur, type = 'sine') => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.16, audioCtx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startOffset + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + startOffset);
      osc.stop(audioCtx.currentTime + startOffset + dur);
    };

    if (toneType === 'valid') {
      beep(880, 0, 0.11);
      beep(1180, 0.11, 0.14);
    } else if (toneType === 'dup') {
      beep(520, 0, 0.13, 'triangle');
    } else {
      beep(300, 0, 0.22, 'sawtooth');
      beep(240, 0.24, 0.26, 'sawtooth');
    }
  } catch {
    // Ignore audio context block
  }
}

/* ==================== 3. MAIN TAB SHELL ==================== */
export async function renderIdQrView(container) {
  const trip = getActiveTrip();
  if (!trip) {
    stopActiveCamera();
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">🪪</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="iq-go-trips">${escapeHtml(t('tab_trips'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#iq-go-trips').addEventListener('click', () => setActiveTab('trips'));
    return;
  }

  const sub = state.idqrSubTab || 'idcards';
  if (sub !== 'scanner') {
    stopActiveCamera();
  }

  container.innerHTML = `
    <div class="subtabs" role="tablist">
      <button type="button" class="subtab-btn ${sub === 'idcards' ? 'active' : ''}" data-isub="idcards">
        🪪 ${escapeHtml(t('isub_idcards'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'scanner' ? 'active' : ''}" data-isub="scanner">
        📷 ${escapeHtml(t('isub_scanner'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'whatsapp' ? 'active' : ''}" data-isub="whatsapp">
        💬 ${escapeHtml(t('isub_whatsapp'))}
      </button>
    </div>
    <div id="idqr-panel"></div>
  `;

  container.querySelectorAll('[data-isub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.isub !== 'scanner') stopActiveCamera();
      setIdqrSubTab(btn.dataset.isub);
    });
  });

  const panel = container.querySelector('#idqr-panel');
  if (sub === 'idcards') renderIdCardsSubTab(panel, trip);
  else if (sub === 'scanner') await renderScannerSubTab(panel, trip);
  else renderWhatsAppSubTab(panel, trip);
}

/* ==================== 4. SAFETY ID CARDS SUB-TAB (GUJARATI A4 PDF) ==================== */
function getEmergencyNumbersForBus(trip, busId) {
  const sp = state.meta?.schoolProfile || {};
  const tchMap = new Map(state.teachers.map((x) => [x.id, x]));
  const duties = trip.duties || [];

  const busDuty = busId ? duties.find((d) => d.busId === busId) : null;
  const leadDuty = duties.find((d) => String(d.role || '').includes('કન્વીનર') || String(d.role || '').includes('મુખ્ય')) || duties[0];

  const list = [];
  const pushUnique = (label, name, mobile) => {
    if (!mobile) return;
    if (list.some((x) => x.mobile === mobile)) return;
    list.push({ label, name, mobile });
  };

  if (busDuty && tchMap.get(busDuty.teacherId)) {
    const tr = tchMap.get(busDuty.teacherId);
    pushUnique('બસ ઇન્ચાર્જ', tr.name, tr.mobile);
  }
  if (leadDuty && tchMap.get(leadDuty.teacherId)) {
    const tr = tchMap.get(leadDuty.teacherId);
    pushUnique('મુખ્ય શિક્ષક', tr.name, tr.mobile);
  }
  if (sp.phone) {
    pushUnique('શાળા / આચાર્ય', sp.principalName || sp.name || 'શાળા', sp.phone);
  }
  return list.slice(0, 3);
}

function buildIdCardFrontHtml(trip, student, participant, bus, qrUrl) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા પ્રવાસ';
  const accent = student.gender === 'F' ? '#0F766E' : '#1E3A5F';
  const softBg = student.gender === 'F' ? '#E6F4F1' : '#E9EFF7';

  return `
    <div class="id-card-face id-front">
      <div class="id-top-bar" style="background-color:${accent};">
        ${sp.logoDataUrl ? `<img src="${sp.logoDataUrl}" class="id-top-logo" alt="" />` : ''}
        <div class="id-top-text">
          <div class="id-school-name">${escapeHtml(schoolName)}</div>
          <div class="id-trip-meta">${escapeHtml(trip.title || '')} · ${escapeHtml(formatDateIN(trip.startDate))}</div>
        </div>
      </div>

      <div class="id-front-body">
        <div class="id-photo-col">
          ${student.photoDataUrl
            ? `<img src="${student.photoDataUrl}" class="id-stu-photo" alt="" />`
            : `<div class="id-stu-photo-blank">પાસપોર્ટ<br />ફોટો</div>`}
          ${student.bloodGroup ? `<div class="id-blood-pill">🩸 ${escapeHtml(student.bloodGroup)}</div>` : ''}
        </div>

        <div class="id-info-col">
          <div class="id-stu-name">${escapeHtml(student.name)}</div>
          <div class="id-stu-sub">
            ધોરણ: <strong>${escapeHtml(student.std || '—')}${student.div ? `-${escapeHtml(student.div)}` : ''}</strong>
            ${student.rollOrGr ? ` | નં.: <strong>${escapeHtml(student.rollOrGr)}</strong>` : ''}
          </div>

          <div class="id-bus-seat-row">
            <div class="id-pill-box" style="background:${softBg}; border-color:${accent}; color:${accent};">
              <span style="font-size:8.5px; display:block;">બસ નં.</span>
              <strong>${escapeHtml(bus?.regNo || '—')}</strong>
            </div>
            <div class="id-pill-box" style="background:${accent}; border-color:${accent}; color:#FFFFFF;">
              <span style="font-size:8.5px; display:block;">સીટ નં.</span>
              <strong style="font-size:13px;">${participant?.seatNo ? toGuDigits(participant.seatNo) : '—'}</strong>
            </div>
          </div>
        </div>

        <div class="id-qr-col">
          ${qrUrl ? `<img src="${qrUrl}" class="id-qr-img" alt="QR" />` : `<div class="id-qr-blank">QR</div>`}
          <div style="font-size:8px; color:#526277; margin-top:2px;">QR હાજરી</div>
        </div>
      </div>

      <div class="id-bottom-strip">
        <span>શૈક્ષણિક પ્રવાસ ઓળખપત્ર</span>
        <span>${escapeHtml(bus?.label || '')}</span>
      </div>
    </div>
  `;
}

function buildIdCardBackHtml(trip, student, participant, bus, hideParentPhone) {
  const contacts = getEmergencyNumbersForBus(trip, participant?.busId || bus?.id);
  const sp = state.meta?.schoolProfile || {};

  return `
    <div class="id-card-face id-back">
      <div class="id-back-alert-hdr">🆘 જો આ બાળક છૂટું પડી ગયું હોય તો</div>

      <div class="id-back-body">
        <div class="id-lost-note">
          "હું <strong>${escapeHtml(sp.name || 'શાળા')}</strong> ના શૈક્ષણિક પ્રવાસમાં છું. જો હું મારા શિક્ષક કે બસથી છૂટો/છૂટી પડી ગયો/ગઈ હોઉં, તો કૃપા કરીને નીચેના નંબર પર તરત જ ફોન કરવા વિનંતી છે."
        </div>

        <div class="id-contact-box">
          ${contacts.length > 0 ? contacts.map((c) => `
            <div class="id-contact-line">
              <span>${escapeHtml(c.label)}: ${escapeHtml(c.name)}</span>
              <strong>📞 ${escapeHtml(c.mobile)}</strong>
            </div>
          `).join('') : `<div class="id-contact-line"><span>શાળા સંપર્ક</span><strong>${escapeHtml(sp.phone || '—')}</strong></div>`}
          ${!hideParentPhone && student.parentMobile ? `
            <div class="id-contact-line" style="border-top:1px dashed #CBD5E1; padding-top:2px; margin-top:2px;">
              <span>વાલી સંપર્ક</span>
              <strong>📞 ${escapeHtml(student.parentMobile)}</strong>
            </div>
          ` : ''}
        </div>

        ${student.medicalNote ? `
          <div class="id-med-warn">⚠️ આરોગ્ય નોંધ: ${escapeHtml(student.medicalNote)}</div>
        ` : ''}
      </div>

      <div class="id-bottom-strip">
        <span>કટોકટી: ૧૧૨ / ૧૦૮</span>
        <span>આચાર્યશ્રીની સહી</span>
      </div>
    </div>
  `;
}


function buildStaffDriverPeopleList(trip, assignedBuses) {
  const tchMap = new Map(state.teachers.map((x) => [x.id, x]));
  const busMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const people = [];
  const seenTeachers = new Set();

  for (const d of (trip.duties || [])) {
    if (!d.teacherId || seenTeachers.has(d.teacherId)) continue;
    const tr = tchMap.get(d.teacherId);
    if (!tr) continue;
    seenTeachers.add(d.teacherId);
    const bus = d.busId ? busMap.get(d.busId) : null;
    people.push({
      kind: 'staff',
      accent: '#1E3A5F',
      softBg: '#E9EFF7',
      roleLabel: d.role || tr.designation || 'શિક્ષક',
      name: tr.name,
      subLine: tr.designation || 'શૈક્ષણિક સ્ટાફ',
      mobile: tr.mobile || '',
      busReg: bus ? bus.regNo : 'બધી બસ',
      busLabel: bus ? bus.label : 'પ્રવાસ સ્ટાફ',
      extraInfo: ''
    });
  }

  for (const b of assignedBuses) {
    if (b.driverName) {
      people.push({
        kind: 'driver',
        accent: '#0F766E',
        softBg: '#E6F4F1',
        roleLabel: 'બસ ડ્રાઇવર',
        name: b.driverName,
        subLine: b.operatorName || b.label || 'વાહન ચાલક',
        mobile: b.driverMobile || '',
        busReg: b.regNo || '—',
        busLabel: b.label || '',
        extraInfo: [
          b.driverLicenceNo ? `DL: ${b.driverLicenceNo}` : '',
          b.driverBadgeNo ? `Badge: ${b.driverBadgeNo}` : ''
        ].filter(Boolean).join(' | ')
      });
    }
    if (b.helperName) {
      people.push({
        kind: 'helper',
        accent: '#B45309',
        softBg: '#FEF4E2',
        roleLabel: 'બસ સહાયક / કંડક્ટર',
        name: b.helperName,
        subLine: b.operatorName || b.label || 'વાહન સહાયક',
        mobile: b.helperMobile || '',
        busReg: b.regNo || '—',
        busLabel: b.label || '',
        extraInfo: ''
      });
    }
  }

  return people;
}

function buildStaffIdFrontHtml(trip, person) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા પ્રવાસ';
  return `
    <div class="id-card-face id-front" style="border-color:${person.accent};">
      <div class="id-top-bar" style="background-color:${person.accent};">
        ${sp.logoDataUrl ? `<img src="${sp.logoDataUrl}" class="id-top-logo" alt="" />` : ''}
        <div class="id-top-text">
          <div class="id-school-name">${escapeHtml(schoolName)}</div>
          <div class="id-trip-meta">${escapeHtml(trip.title || '')} · ${escapeHtml(formatDateIN(trip.startDate))}</div>
        </div>
      </div>

      <div class="id-front-body" style="padding:10px 12px;">
        <div class="id-photo-col" style="width:70px;">
          <div class="id-stu-photo-blank" style="border-color:${person.accent}; background:${person.softBg}; color:${person.accent}; font-weight:700;">
            ${person.kind === 'driver' ? '☸️<br />ડ્રાઇવર' : person.kind === 'helper' ? '🚌<br />સહાયક' : '👩‍🏫<br />સ્ટાફ'}
          </div>
        </div>

        <div class="id-info-col" style="gap:5px;">
          <div style="display:inline-flex; align-items:center; justify-content:center; width:fit-content; background:${person.softBg}; color:${person.accent}; border:1px solid ${person.accent}; border-radius:99px; font-size:9.5px; font-weight:700; padding:1px 8px 4px; line-height:1.15;">
            ${escapeHtml(person.roleLabel)}
          </div>
          <div class="id-stu-name" style="font-size:14px;">${escapeHtml(person.name)}</div>
          <div class="id-stu-sub">${escapeHtml(person.subLine)}</div>
          ${person.mobile ? `<div style="font-size:11px; font-weight:700; color:#1E3A5F;">📞 ${escapeHtml(person.mobile)}</div>` : ''}
          ${person.extraInfo ? `<div style="font-size:9.2px; color:#475569;">${escapeHtml(person.extraInfo)}</div>` : ''}
        </div>
      </div>

      <div class="id-bottom-strip">
        <span>🚌 ${escapeHtml(person.busReg)}</span>
        <span>${escapeHtml(person.busLabel)}</span>
      </div>
    </div>
  `;
}

function buildStaffIdBackHtml(trip, person) {
  const sp = state.meta?.schoolProfile || {};
  return `
    <div class="id-card-face id-back" style="border-color:${person.accent};">
      <div class="id-back-alert-hdr" style="background-color:${person.accent};">શૈક્ષણિક પ્રવાસ સત્તાવાર ઓળખપત્ર (GR ૨૪/૧૦/૨૦૨૪)</div>
      <div class="id-back-body">
        <div class="id-lost-note">
          આ કાર્ડધારક <strong>${escapeHtml(sp.name || 'શાળા')}</strong> દ્વારા આયોજિત શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> (તા. ${escapeHtml(formatDateIN(trip.startDate))}) ના અધિકૃત <strong>${escapeHtml(person.roleLabel)}</strong> છે.
        </div>

        <div class="id-contact-box">
          <div class="id-contact-line">
            <span>શાળા / આચાર્યશ્રી</span>
            <strong>📞 ${escapeHtml(sp.phone || '—')}</strong>
          </div>
          <div class="id-contact-line">
            <span>DISE કોડ</span>
            <strong>${escapeHtml(sp.dise || '—')}</strong>
          </div>
          <div class="id-contact-line">
            <span>વાહન નંબર</span>
            <strong>${escapeHtml(person.busReg)}</strong>
          </div>
        </div>
      </div>
      <div class="id-bottom-strip">
        <span>કટોકટી: ૧૧૨ / ૧૦૮</span>
        <span>આચાર્યશ્રીની સહી અને સિક્કો</span>
      </div>
    </div>
  `;
}

async function exportStaffIdCardsPdf(trip, people, layoutMode, panel) {
  if (!window.html2canvas || !window.PDFLib?.PDFDocument) {
    showToast(t('pdfLibMissingErr'), 'warning', 4500);
    return;
  }
  if (uiQr.buildingPdf || people.length === 0) return;
  uiQr.buildingPdf = true;

  const progBox = panel.querySelector('#id-pdf-progress');
  const progLabel = panel.querySelector('#id-prog-label');
  const progPct = panel.querySelector('#id-prog-pct');
  const progBar = panel.querySelector('#id-prog-bar');
  const setProg = (txt, pct) => {
    progBox?.classList.remove('hidden');
    if (progLabel) progLabel.textContent = txt;
    if (progPct) progPct.textContent = `${pct}%`;
    if (progBar) progBar.style.width = `${pct}%`;
  };

  try {
    setProg(t('generatingPdfMsg'), 5);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const credit = APP_CREDIT;
    const cardData = people.map((p) => ({
      front: buildStaffIdFrontHtml(trip, p),
      back: buildStaffIdBackHtml(trip, p)
    }));

    const a4Pages = [];
    if (layoutMode === 'duplex-8') {
      for (let start = 0; start < cardData.length; start += 8) {
        const chunk = cardData.slice(start, start + 8);
        const frontSlots = Array.from({ length: 8 }, (_, i) => chunk[i]?.front || '<div class="id-card-empty-slot"></div>');
        const backSlots = [];
        for (let r = 0; r < 4; r++) {
          backSlots.push(chunk[r * 2 + 1]?.back || '<div class="id-card-empty-slot"></div>');
          backSlots.push(chunk[r * 2]?.back || '<div class="id-card-empty-slot"></div>');
        }
        a4Pages.push(`
          <div class="a4-page" style="padding:22px 24px;">
            <div style="font-size:11.5px; font-weight:700; color:#1E3A5F; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 સ્ટાફ, ડ્રાઇવર અને સહાયક ઓળખપત્ર — આગળનો ભાગ (Front)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-duplex-grid">${frontSlots.join('')}</div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>Front Sheet</span></div>
          </div>
        `);
        a4Pages.push(`
          <div class="a4-page" style="padding:22px 24px;">
            <div style="font-size:11.5px; font-weight:700; color:#0F766E; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 સ્ટાફ, ડ્રાઇવર અને સહાયક ઓળખપત્ર — પાછળનો ભાગ (Back)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-duplex-grid">${backSlots.join('')}</div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>Back Sheet</span></div>
          </div>
        `);
      }
    } else {
      for (let start = 0; start < cardData.length; start += 4) {
        const chunk = cardData.slice(start, start + 4);
        a4Pages.push(`
          <div class="a4-page" style="padding:20px 22px;">
            <div style="font-size:11.5px; font-weight:700; color:#1E3A5F; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 સ્ટાફ, ડ્રાઇવર અને સહાયક ઓળખપત્ર (ફોલ્ડ-એન્ડ-લેમિનેટ — 4-up)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-fold-sheet">
              ${chunk.map((item) => `
                <div class="id-fold-pair">
                  ${item.front}
                  <div class="id-fold-divider"><span>✂</span></div>
                  ${item.back}
                </div>
              `).join('')}
            </div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>પૃષ્ઠ ${toGuDigits(a4Pages.length + 1)}</span></div>
          </div>
        `);
      }
    }

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const scale = window.innerWidth <= 768 ? 2 : 2.3;
    const stage = document.getElementById('pdf-stage');
    stage.style.width = '794px';

    for (let i = 0; i < a4Pages.length; i++) {
      setProg(`${t('pdfProgressBuild')} ${i + 1} / ${a4Pages.length}`, Math.round(((i + 1) / a4Pages.length) * 92) + 5);
      stage.innerHTML = a4Pages[i];
      stage.style.opacity = '1';
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const canvas = await window.html2canvas(stage.firstElementChild, {
        scale,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        width: 794,
        height: 1123
      });
      const res = await fetch(canvas.toDataURL('image/jpeg', 0.92));
      const jpgBytes = new Uint8Array(await res.arrayBuffer());
      const jpgImg = await pdfDoc.embedJpg(jpgBytes);
      const pg = pdfDoc.addPage([595.28, 841.89]);
      pg.drawImage(jpgImg, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const outBytes = await pdfDoc.save();
    const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 26) || 'ShalaPravas';
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeTitle}_StaffDriver_IDs.pdf`);
    showToast(`${t('pdfReadyMsg')} (${toGuDigits(a4Pages.length)} પાનાં)`, 'success');
  } catch (err) {
    console.error('Staff ID Cards PDF error:', err);
    showToast('Staff ID Cards PDF failed.', 'danger');
  } finally {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    stage.style.opacity = '0';
    uiQr.buildingPdf = false;
    setTimeout(() => progBox?.classList.add('hidden'), 1500);
  }
}

function renderIdCardsSubTab(panel, trip) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const busMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const assignedBuses = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));
  const allAttending = state.students.filter((s) => pMap.get(s.id)?.attending);
  const staffPeople = buildStaffDriverPeopleList(trip, assignedBuses);

  const layoutMode = uiQr.idLayoutOverride || state.meta?.idCardMode || 'fold-4';
  const hideParent = uiQr.hideParentOverride !== null
    ? uiQr.hideParentOverride
    : !state.meta?.showParentPhoneOnId;

  if (uiQr.idCategory === 'staff') {
    const sampleP = staffPeople[0] || null;
    const staffPreview = sampleP ? `
      <div class="id-fold-pair" style="max-width:730px; margin:0 auto;">
        ${buildStaffIdFrontHtml(trip, sampleP)}
        <div class="id-fold-divider"><span>✂</span></div>
        ${buildStaffIdBackHtml(trip, sampleP)}
      </div>
    ` : '';

    panel.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">🪪 ${escapeHtml(t('idCardsTitle'))}</h2>
            <p class="card-subtitle">${escapeHtml(t('idCardsSub'))}</p>
          </div>
          <span class="badge badge-primary">${staffPeople.length} IDs</span>
        </div>

        <div class="preset-switch-row" style="margin-bottom:14px;">
          <button type="button" class="preset-card-btn" data-idcat="students">🎒 ${escapeHtml(t('idCatStudents'))} (${allAttending.length})</button>
          <button type="button" class="preset-card-btn active" data-idcat="staff">👩‍🏫 ${escapeHtml(t('idCatStaffDriver'))} (${staffPeople.length})</button>
        </div>

        ${staffPeople.length === 0 ? `
          <div class="empty-state">
            <p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noStaffForIdDesc'))}</p>
          </div>
        ` : `
          <div class="form-grid" style="margin-bottom:14px;">
            <div class="form-group full">
              <label class="form-label" for="id-layout-sel-s">${escapeHtml(t('idLayoutSelectLabel'))}</label>
              <select id="id-layout-sel-s" class="select">
                <option value="fold-4" ${layoutMode !== 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeFold'))}</option>
                <option value="duplex-8" ${layoutMode === 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeDuplex'))}</option>
              </select>
            </div>
          </div>

          <div class="btn-row" style="margin-bottom:12px;">
            ${staffPeople.map((p) => `<span class="badge badge-neutral">${escapeHtml(p.name)} (${escapeHtml(p.roleLabel)})</span>`).join('')}
          </div>

          <div class="btn-row" style="margin-bottom:16px;">
            <button type="button" class="btn btn-primary" id="btn-dl-staff-ids">📥 ${escapeHtml(t('downloadStaffIdPdfBtn'))} (${staffPeople.length})</button>
          </div>

          <div class="hidden" id="id-pdf-progress" style="margin-bottom:14px;">
            <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:600; color:#1E3A5F; margin-bottom:5px;">
              <span id="id-prog-label">${escapeHtml(t('generatingPdfMsg'))}</span>
              <span id="id-prog-pct">0%</span>
            </div>
            <div class="meter-track"><div class="meter-fill" id="id-prog-bar" style="width:0%;"></div></div>
          </div>

          ${staffPreview ? `
            <div class="card-title" style="font-size:14px; margin-bottom:8px;">${escapeHtml(t('idLivePreviewTitle'))}</div>
            <div class="table-scroll" style="padding:14px; background:#E2E8F0;">${staffPreview}</div>
          ` : ''}
        `}
      </div>
    `;

    panel.querySelectorAll('[data-idcat]').forEach((b) => {
      b.addEventListener('click', () => {
        uiQr.idCategory = b.dataset.idcat;
        renderIdCardsSubTab(panel, trip);
      });
    });
    panel.querySelector('#id-layout-sel-s')?.addEventListener('change', (e) => {
      uiQr.idLayoutOverride = e.target.value;
      renderIdCardsSubTab(panel, trip);
    });
    panel.querySelector('#btn-dl-staff-ids')?.addEventListener('click', () => {
      exportStaffIdCardsPdf(trip, staffPeople, layoutMode, panel);
    });
    return;
  }

  const filtered = allAttending.filter((s) => {
    if (!uiQr.idBusFilter) return true;
    return pMap.get(s.id)?.busId === uiQr.idBusFilter;
  });

  const sampleSt = filtered[0] || allAttending[0] || null;
  let previewHtml = '';
  if (sampleSt) {
    const sp = pMap.get(sampleSt.id);
    const bus = sp?.busId ? busMap.get(sp.busId) : assignedBuses[0] || null;
    const payload = encodeStudentQrPayload(trip.id, sp?.busId || bus?.id || '', sampleSt.id);
    const qrUrl = buildQrDataUrl(payload);
    previewHtml = `
      <div class="id-fold-pair" style="max-width:730px; margin:0 auto;">
        ${buildIdCardFrontHtml(trip, sampleSt, sp, bus, qrUrl)}
        <div class="id-fold-divider"><span>✂</span></div>
        ${buildIdCardBackHtml(trip, sampleSt, sp, bus, hideParent)}
      </div>
    `;
  }

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">🪪 ${escapeHtml(t('idCardsTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('idCardsSub'))}</p>
        </div>
        <span class="badge badge-primary">${filtered.length} IDs</span>
      </div>

      <div class="preset-switch-row" style="margin-bottom:14px;">
        <button type="button" class="preset-card-btn active" data-idcat="students">🎒 ${escapeHtml(t('idCatStudents'))} (${allAttending.length})</button>
        <button type="button" class="preset-card-btn" data-idcat="staff">👩‍🏫 ${escapeHtml(t('idCatStaffDriver'))} (${staffPeople.length})</button>
      </div>

      ${allAttending.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noAttendingForIdTitle'))}</p>
          <p class="empty-state-desc" style="margin-bottom:0;">${escapeHtml(t('noAttendingForIdDesc'))}</p>
        </div>
      ` : `
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-group">
            <label class="form-label" for="id-bus-sel">${escapeHtml(t('idFilterBusLabel'))}</label>
            <select id="id-bus-sel" class="select">
              <option value="">${escapeHtml(t('allAttendingBuses'))} (${allAttending.length})</option>
              ${assignedBuses.map((b) => {
                const cnt = allAttending.filter((s) => pMap.get(s.id)?.busId === b.id).length;
                return `<option value="${escapeHtml(b.id)}" ${uiQr.idBusFilter === b.id ? 'selected' : ''}>🚌 ${escapeHtml(b.label)} (${escapeHtml(b.regNo)}) — ${cnt}</option>`;
              }).join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="id-layout-sel">${escapeHtml(t('idLayoutSelectLabel'))}</label>
            <select id="id-layout-sel" class="select">
              <option value="fold-4" ${layoutMode !== 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeFold'))}</option>
              <option value="duplex-8" ${layoutMode === 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeDuplex'))}</option>
            </select>
          </div>

          <div class="form-group full">
            <label class="switch-row">
              <div>
                <div class="form-label">${escapeHtml(t('idParentPrivacyToggle'))}</div>
                <div class="form-hint">${escapeHtml(t('hideParentPhoneHint'))}</div>
              </div>
              <input type="checkbox" id="id-hide-parent" ${hideParent ? 'checked' : ''} />
            </label>
          </div>
        </div>

        <div class="btn-row" style="margin-bottom:16px;">
          <button type="button" class="btn btn-primary" id="btn-dl-ids-pdf" ${filtered.length === 0 ? 'disabled' : ''}>
            📥 ${escapeHtml(t('downloadIdPdfBtn'))} (${filtered.length})
          </button>
          <button type="button" class="btn btn-secondary" id="btn-mark-ids-printed" ${filtered.length === 0 ? 'disabled' : ''}>
            ✅ ${escapeHtml(t('markAllIdPrintedBtn'))}
          </button>
        </div>

        <div class="hidden" id="id-pdf-progress" style="margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:600; color:#1E3A5F; margin-bottom:5px;">
            <span id="id-prog-label">${escapeHtml(t('generatingPdfMsg'))}</span>
            <span id="id-prog-pct">0%</span>
          </div>
          <div class="meter-track"><div class="meter-fill" id="id-prog-bar" style="width:0%;"></div></div>
        </div>

        ${previewHtml ? `
          <div class="card-title" style="font-size:14px; margin-bottom:8px;">${escapeHtml(t('idLivePreviewTitle'))}</div>
          <div class="table-scroll" style="padding:14px; background:#E2E8F0;">
            ${previewHtml}
          </div>
        ` : ''}
      `}
    </div>
  `;

  panel.querySelectorAll('[data-idcat]').forEach((b) => {
    b.addEventListener('click', () => {
      uiQr.idCategory = b.dataset.idcat;
      renderIdCardsSubTab(panel, trip);
    });
  });

  if (allAttending.length === 0) return;

  panel.querySelector('#id-bus-sel').addEventListener('change', (e) => {
    uiQr.idBusFilter = e.target.value;
    renderIdCardsSubTab(panel, trip);
  });
  panel.querySelector('#id-layout-sel').addEventListener('change', (e) => {
    uiQr.idLayoutOverride = e.target.value;
    renderIdCardsSubTab(panel, trip);
  });
  panel.querySelector('#id-hide-parent').addEventListener('change', (e) => {
    uiQr.hideParentOverride = e.target.checked;
    renderIdCardsSubTab(panel, trip);
  });

  panel.querySelector('#btn-mark-ids-printed').addEventListener('click', async () => {
    for (const st of filtered) {
      const p = pMap.get(st.id);
      if (p && !p.idPrinted) {
        await dbPut('tripParticipants', { ...p, idPrinted: true, updatedAt: new Date().toISOString() });
      }
    }
    await refreshTripParticipants(trip.id);
    showToast(`${filtered.length} ${t('idMarkedPrintedOk')}`, 'success');
  });

  panel.querySelector('#btn-dl-ids-pdf').addEventListener('click', async () => {
    await exportIdCardsPdf(trip, filtered, pMap, busMap, assignedBuses, layoutMode, hideParent, panel);
  });
}

async function exportIdCardsPdf(trip, studentsList, pMap, busMap, assignedBuses, layoutMode, hideParent, panel) {
  if (!window.html2canvas || !window.PDFLib?.PDFDocument) {
    showToast(t('pdfLibMissingErr'), 'warning', 4500);
    return;
  }
  if (typeof window.qrcode !== 'function') {
    showToast(t('qrLibMissingErr'), 'warning', 4500);
    return;
  }
  if (uiQr.buildingPdf || studentsList.length === 0) return;
  uiQr.buildingPdf = true;

  const progBox = panel.querySelector('#id-pdf-progress');
  const progLabel = panel.querySelector('#id-prog-label');
  const progPct = panel.querySelector('#id-prog-pct');
  const progBar = panel.querySelector('#id-prog-bar');
  const setProg = (txt, pct) => {
    progBox?.classList.remove('hidden');
    if (progLabel) progLabel.textContent = txt;
    if (progPct) progPct.textContent = `${pct}%`;
    if (progBar) progBar.style.width = `${pct}%`;
  };

  try {
    setProg(t('generatingPdfMsg'), 5);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const credit = APP_CREDIT;
    const cardData = studentsList.map((st) => {
      const p = pMap.get(st.id);
      const bus = p?.busId ? busMap.get(p.busId) : assignedBuses[0] || null;
      const qrPayload = encodeStudentQrPayload(trip.id, p?.busId || bus?.id || '', st.id);
      const qrUrl = buildQrDataUrl(qrPayload);
      return {
        front: buildIdCardFrontHtml(trip, st, p, bus, qrUrl),
        back: buildIdCardBackHtml(trip, st, p, bus, hideParent)
      };
    });

    const a4Pages = [];
    if (layoutMode === 'duplex-8') {
      // 8 cards per A4: Front sheet followed by mirrored Back sheet (columns swapped per row for duplex alignment)
      for (let start = 0; start < cardData.length; start += 8) {
        const chunk = cardData.slice(start, start + 8);
        const frontSlots = Array.from({ length: 8 }, (_, i) => chunk[i]?.front || '<div class="id-card-empty-slot"></div>');
        const backSlots = [];
        for (let r = 0; r < 4; r++) {
          // Mirror left <-> right so printing back-to-back aligns
          const leftIdx = r * 2;
          const rightIdx = r * 2 + 1;
          backSlots.push(chunk[rightIdx]?.back || '<div class="id-card-empty-slot"></div>');
          backSlots.push(chunk[leftIdx]?.back || '<div class="id-card-empty-slot"></div>');
        }

        a4Pages.push(`
          <div class="a4-page" style="padding:22px 24px;">
            <div style="font-size:11.5px; font-weight:700; color:#1E3A5F; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 પ્રવાસ ઓળખપત્ર — આગળનો ભાગ (Front)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-duplex-grid">${frontSlots.join('')}</div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>Front Sheet</span></div>
          </div>
        `);
        a4Pages.push(`
          <div class="a4-page" style="padding:22px 24px;">
            <div style="font-size:11.5px; font-weight:700; color:#0F766E; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 પ્રવાસ ઓળખપત્ર — પાછળનો ભાગ (Back — Duplex Mirrored)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-duplex-grid">${backSlots.join('')}</div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>Back Sheet</span></div>
          </div>
        `);
      }
    } else {
      // Fold-and-Laminate: 4 horizontal Front+Back pairs per A4 page
      for (let start = 0; start < cardData.length; start += 4) {
        const chunk = cardData.slice(start, start + 4);
        a4Pages.push(`
          <div class="a4-page" style="padding:20px 22px;">
            <div style="font-size:11.5px; font-weight:700; color:#1E3A5F; display:flex; align-items:center; justify-content:space-between; line-height:1.2; margin-bottom:8px;">
              <span>🪪 પ્રવાસ સલામતી ઓળખપત્ર (વચ્ચેથી વાળીને લેમિનેટ કરો — 4-up)</span>
              <span>${escapeHtml(trip.title || '')}</span>
            </div>
            <div class="id-fold-sheet">
              ${chunk.map((item) => `
                <div class="id-fold-pair">
                  ${item.front}
                  <div class="id-fold-divider"><span>✂</span></div>
                  ${item.back}
                </div>
              `).join('')}
            </div>
            <div class="pdf-footer"><span>${escapeHtml(credit)}</span><span>પૃષ્ઠ ${toGuDigits(a4Pages.length + 1)}</span></div>
          </div>
        `);
      }
    }

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const scale = window.innerWidth <= 768 ? 2 : 2.3;
    const stage = document.getElementById('pdf-stage');
    stage.style.width = '794px';

    for (let i = 0; i < a4Pages.length; i++) {
      setProg(`${t('pdfProgressBuild')} ${i + 1} / ${a4Pages.length}`, Math.round(((i + 1) / a4Pages.length) * 92) + 5);
      stage.innerHTML = a4Pages[i];
      stage.style.opacity = '1';
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const canvas = await window.html2canvas(stage.firstElementChild, {
        scale,
        useCORS: true,
        backgroundColor: '#FFFFFF',
        logging: false,
        width: 794,
        height: 1123
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const res = await fetch(dataUrl);
      const jpgBytes = new Uint8Array(await res.arrayBuffer());
      const jpgImg = await pdfDoc.embedJpg(jpgBytes);
      const pg = pdfDoc.addPage([595.28, 841.89]);
      pg.drawImage(jpgImg, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const outBytes = await pdfDoc.save();
    const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 26) || 'ShalaPravas';
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeTitle}_IDCards_${layoutMode}.pdf`);
    showToast(`${t('pdfReadyMsg')} (${toGuDigits(a4Pages.length)} પાનાં)`, 'success');
  } catch (err) {
    console.error('ID Cards PDF error:', err);
    showToast('ID Cards PDF failed.', 'danger');
  } finally {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    stage.style.opacity = '0';
    uiQr.buildingPdf = false;
    setTimeout(() => progBox?.classList.add('hidden'), 1500);
  }
}

/* ==================== 5. LIVE OFFLINE QR HEADCOUNT SCANNER SUB-TAB ==================== */
async function ensureDefaultCheckpoint(tripId, busId) {
  const existing = state.checkpoints.filter((c) => c.busId === busId);
  if (existing.length > 0) return existing;
  const cp = {
    id: uid('chk'),
    tripId,
    busId,
    label: PRESET_CHECKPOINTS[0],
    seq: 1,
    createdAt: new Date().toISOString()
  };
  await dbPut('checkpoints', cp);
  await refreshCheckpointsAndScans(tripId, true);
  return state.checkpoints.filter((c) => c.busId === busId);
}

function openAddCheckpointModal(trip, busId, onAdded) {
  openModal({
    title: t('addCheckpointTitle'),
    bodyHtml: `
      <div class="form-group" style="margin-bottom:12px;">
        <label class="form-label" for="cp-name-inp">${escapeHtml(t('checkpointNameLabel'))} <span class="req">*</span></label>
        <input id="cp-name-inp" class="input" type="text" placeholder="${escapeHtml(t('checkpointNamePh'))}" />
      </div>
      <div class="btn-row">
        ${PRESET_CHECKPOINTS.map((lbl) => `
          <button type="button" class="pill-toggle" data-cp-quick="${escapeHtml(lbl)}">${escapeHtml(lbl)}</button>
        `).join('')}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="cp-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="cp-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      const inp = host.querySelector('#cp-name-inp');
      host.querySelectorAll('[data-cp-quick]').forEach((b) => {
        b.addEventListener('click', () => { inp.value = b.dataset.cpQuick; });
      });
      host.querySelector('#cp-cancel').addEventListener('click', close);
      host.querySelector('#cp-save').addEventListener('click', async () => {
        const label = inp.value.trim();
        if (!label) {
          showToast(t('reqFieldsError'), 'warning');
          inp.focus();
          return;
        }
        const existingForBus = state.checkpoints.filter((c) => c.busId === busId);
        const cp = {
          id: uid('chk'),
          tripId: trip.id,
          busId,
          label,
          seq: existingForBus.length + 1,
          createdAt: new Date().toISOString()
        };
        await dbPut('checkpoints', cp);
        await refreshCheckpointsAndScans(trip.id, true);
        uiQr.checkpointId = cp.id;
        close();
        showToast(t('checkpointAddedOk'), 'success');
        onAdded();
      });
      inp.focus();
    }
  });
}

function openScanSyncModal(trip, busId, checkpoint, onMerged) {
  const cpScans = state.scanLogs
    .filter((s) => s.checkpointId === checkpoint.id)
    .map((s) => ({ sid: s.studentId, t: s.scannedAt, m: s.status || 'qr' }));

  const snapshotObj = {
    v: 1,
    tripId: trip.id,
    busId,
    cpId: checkpoint.id,
    cpLabel: checkpoint.label,
    cpSeq: checkpoint.seq,
    scans: cpScans
  };
  const snapshotStr = JSON.stringify(snapshotObj);

  openModal({
    title: t('syncSnapshotTitle'),
    wide: true,
    bodyHtml: `
      <p class="card-subtitle" style="margin:0 0 12px;">${escapeHtml(t('syncSnapshotDesc'))}</p>
      <div class="btn-row" style="margin-bottom:14px;">
        <button type="button" class="btn btn-primary btn-sm" id="sync-copy">📋 ${escapeHtml(t('copySnapshotBtn'))} (${cpScans.length})</button>
        <button type="button" class="btn btn-accent btn-sm" id="sync-wa">💬 ${escapeHtml(t('shareSnapshotWaBtn'))}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="sync-dl">⬇ ${escapeHtml(t('downloadSnapshotBtn'))}</button>
      </div>

      <div class="form-group">
        <label class="form-label" for="sync-paste">${escapeHtml(t('pasteSnapshotLabel'))}</label>
        <textarea id="sync-paste" class="textarea" rows="4" placeholder='{"v":1,"tripId":...}'></textarea>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="sync-close">${escapeHtml(t('close'))}</button>
      <button type="button" class="btn btn-primary" id="sync-merge">🔄 ${escapeHtml(t('mergeSnapshotBtn'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#sync-close').addEventListener('click', close);

      host.querySelector('#sync-copy').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(snapshotStr);
          showToast(t('snapshotCopiedOk'), 'success');
        } catch {
          showToast(t('snapshotCopiedOk'), 'info');
        }
      });

      host.querySelector('#sync-wa').addEventListener('click', () => {
        const msg = `SHALA_PRAVAS_SYNC:\n${snapshotStr}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      });

      host.querySelector('#sync-dl').addEventListener('click', () => {
        downloadBlob(new Blob([snapshotStr], { type: 'application/json' }), `ScanSnapshot_${checkpoint.seq}.json`);
      });

      host.querySelector('#sync-merge').addEventListener('click', async () => {
        const raw = host.querySelector('#sync-paste').value.trim().replace(/^SHALA_PRAVAS_SYNC:\s*/i, '');
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.scans) || parsed.tripId !== trip.id) {
            throw new Error('bad');
          }
          // Ensure target checkpoint exists
          let targetCp = state.checkpoints.find((c) => c.id === parsed.cpId);
          if (!targetCp) {
            targetCp = {
              id: parsed.cpId,
              tripId: trip.id,
              busId: parsed.busId || busId,
              label: parsed.cpLabel || 'Synced Stop',
              seq: parsed.cpSeq || (state.checkpoints.length + 1),
              createdAt: new Date().toISOString()
            };
            await dbPut('checkpoints', targetCp);
          }

          let merged = 0;
          for (const sc of parsed.scans) {
            if (!sc.sid) continue;
            const cur = state.scanLogs.find((x) => x.checkpointId === targetCp.id && x.studentId === sc.sid);
            if (!cur || (sc.t && (!cur.scannedAt || sc.t > cur.scannedAt))) {
              await dbPut('scanLogs', {
                checkpointId: targetCp.id,
                tripId: trip.id,
                busId: targetCp.busId,
                studentId: sc.sid,
                status: sc.m || 'qr',
                scannedAt: sc.t || new Date().toISOString(),
                scannedBy: 'sync',
                note: ''
              });
              merged++;
            }
          }
          await refreshCheckpointsAndScans(trip.id, true);
          uiQr.checkpointId = targetCp.id;
          close();
          showToast(`${merged} ${t('snapshotMergedOk')}`, 'success');
          onMerged();
        } catch {
          showToast(t('snapshotInvalidErr'), 'danger');
        }
      });
    }
  });
}

function formatTimeShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function renderScannerSubTab(panel, trip) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const stuMap = new Map(state.students.map((s) => [s.id, s]));
  const busMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const tchMap = new Map(state.teachers.map((tr) => [tr.id, tr]));

  const assignedBuses = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));
  const allAttending = state.students.filter((s) => pMap.get(s.id)?.attending);

  if (allAttending.length === 0) {
    stopActiveCamera();
    panel.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noAttendingForIdTitle'))}</p>
          <p class="empty-state-desc" style="margin-bottom:0;">${escapeHtml(t('noAttendingForIdDesc'))}</p>
        </div>
      </div>
    `;
    return;
  }

  // Resolve active bus for scanning ('ALL' if no buses assigned yet)
  const busChoices = assignedBuses.length > 0
    ? assignedBuses.map((b) => ({ id: b.id, label: `${b.label} (${b.regNo})` }))
    : [{ id: 'ALL', label: t('allAttendingBuses') }];

  if (!uiQr.scanBusId || !busChoices.some((b) => b.id === uiQr.scanBusId)) {
    uiQr.scanBusId = busChoices[0].id;
  }

  const busCheckpoints = await ensureDefaultCheckpoint(trip.id, uiQr.scanBusId);
  if (!uiQr.checkpointId || !busCheckpoints.some((c) => c.id === uiQr.checkpointId)) {
    uiQr.checkpointId = busCheckpoints[busCheckpoints.length - 1].id;
  }
  const activeCp = busCheckpoints.find((c) => c.id === uiQr.checkpointId) || busCheckpoints[0];

  // Expected students on this bus: if bus is assigned and students have busIds set, filter to that bus; else all attending
  const hasAnySeatBus = allAttending.some((s) => Boolean(pMap.get(s.id)?.busId));
  const expectedStudents = (uiQr.scanBusId !== 'ALL' && hasAnySeatBus)
    ? allAttending.filter((s) => pMap.get(s.id)?.busId === uiQr.scanBusId)
    : allAttending;

  const cpScanMap = new Map();
  for (const sc of state.scanLogs) {
    if (sc.checkpointId === activeCp.id) {
      cpScanMap.set(sc.studentId, sc);
    }
  }

  const presentList = expectedStudents.filter((s) => cpScanMap.has(s.id));
  const missingList = expectedStudents.filter((s) => !cpScanMap.has(s.id));
  const totalExpected = expectedStudents.length;
  const pct = totalExpected > 0 ? Math.round((presentList.length / totalExpected) * 100) : 0;

  // Lookup last seen checkpoint for any student across all checkpoints
  const cpLabelMap = new Map(state.checkpoints.map((c) => [c.id, c.label]));
  const getLastSeenText = (studentId) => {
    const logs = state.scanLogs
      .filter((l) => l.studentId === studentId)
      .sort((a, b) => String(b.scannedAt || '').localeCompare(String(a.scannedAt || '')));
    if (logs.length === 0) return t('neverScannedLabel');
    const latest = logs[0];
    return `${cpLabelMap.get(latest.checkpointId) || 'Stop'} (${formatTimeShort(latest.scannedAt)})`;
  };

  const renderFeedbackCard = () => {
    const res = uiQr.lastResult;
    if (!res) return '';
    const toneCls = res.tone === 'valid'
      ? 'qr-fb-valid'
      : res.tone === 'dup' || res.tone === 'old'
        ? 'qr-fb-warn'
        : 'qr-fb-danger';
    return `
      <div class="qr-feedback-card ${toneCls}">
        <div class="qr-fb-title">${escapeHtml(res.title)}</div>
        ${res.detail ? `<div class="qr-fb-detail">${escapeHtml(res.detail)}</div>` : ''}
        ${res.extraHtml || ''}
      </div>
    `;
  };

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">📷 ${escapeHtml(t('qrScannerTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('qrScannerSub'))}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-qr-sync">🔄 ${escapeHtml(t('syncSnapshotBtn'))}</button>
      </div>

      <div class="form-grid" style="margin-bottom:14px;">
        <div class="form-group">
          <label class="form-label" for="qr-bus-sel">${escapeHtml(t('qrBusLabel'))}</label>
          <select id="qr-bus-sel" class="select">
            ${busChoices.map((b) => `<option value="${escapeHtml(b.id)}" ${uiQr.scanBusId === b.id ? 'selected' : ''}>🚌 ${escapeHtml(b.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="qr-cp-sel">${escapeHtml(t('qrCheckpointLabel'))}</label>
          <div style="display:flex; gap:8px;">
            <select id="qr-cp-sel" class="select" style="flex:1;">
              ${busCheckpoints.map((cp) => `<option value="${escapeHtml(cp.id)}" ${cp.id === activeCp.id ? 'selected' : ''}>${cp.seq}. ${escapeHtml(cp.label)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-add-cp" style="white-space:nowrap;">${escapeHtml(t('addCheckpointBtn'))}</button>
          </div>
        </div>
      </div>

      <!-- Big Live Headcount Counter Banner -->
      <div class="headcount-banner ${missingList.length === 0 && totalExpected > 0 ? 'all-ok' : ''}">
        <div class="headcount-numbers">
          <div>
            <div class="hc-label">${escapeHtml(activeCp.label)}</div>
            <div class="hc-big">${toGuDigits(presentList.length)} <span>/ ${toGuDigits(totalExpected)}</span></div>
          </div>
          <div class="btn-row">
            <span class="badge badge-success">✓ ${escapeHtml(t('qrPresentLabel'))}: ${presentList.length}</span>
            <span class="badge ${missingList.length > 0 ? 'badge-danger' : 'badge-success'}">
              ${missingList.length > 0 ? '🚨' : '✅'} ${escapeHtml(t('qrMissingLabel'))}: ${missingList.length}
            </span>
          </div>
        </div>
        <div class="meter-track" style="height:12px; margin-top:10px;">
          <div class="meter-fill" style="width:${pct}%; background-color:${missingList.length === 0 && totalExpected > 0 ? '#15803D' : '#0F766E'};"></div>
        </div>
      </div>

      ${missingList.length === 0 && totalExpected > 0 ? `
        <div class="alert alert-success" style="margin-top:12px; margin-bottom:12px;">
          <span>🎉 <strong>${escapeHtml(t('allBoardedBanner'))}</strong></span>
        </div>
      ` : ''}

      <!-- Mode Switcher: Camera | Missing | Manual -->
      <div class="subtabs" style="margin-top:14px; margin-bottom:14px; background:#F0F4F8;">
        <button type="button" class="subtab-btn ${uiQr.scanViewMode === 'camera' ? 'active' : ''}" data-qmode="camera">
          📷 ${escapeHtml(t('qrModeCamera'))}
        </button>
        <button type="button" class="subtab-btn ${uiQr.scanViewMode === 'missing' ? 'active' : ''}" data-qmode="missing">
          🚨 ${escapeHtml(t('qrModeMissing'))} (${missingList.length})
        </button>
        <button type="button" class="subtab-btn ${uiQr.scanViewMode === 'manual' ? 'active' : ''}" data-qmode="manual">
          📋 ${escapeHtml(t('qrModeManual'))} (${totalExpected})
        </button>
      </div>

      <div id="qr-feedback-host">${renderFeedbackCard()}</div>
      <div id="qr-mode-body"></div>
    </div>
  `;

  // Wire top selectors
  panel.querySelector('#qr-bus-sel').addEventListener('change', (e) => {
    stopActiveCamera();
    uiQr.scanBusId = e.target.value;
    uiQr.checkpointId = '';
    uiQr.lastResult = null;
    renderScannerSubTab(panel, trip);
  });

  panel.querySelector('#qr-cp-sel').addEventListener('change', (e) => {
    uiQr.checkpointId = e.target.value;
    uiQr.lastResult = null;
    renderScannerSubTab(panel, trip);
  });

  panel.querySelector('#btn-add-cp').addEventListener('click', () => {
    openAddCheckpointModal(trip, uiQr.scanBusId, () => renderScannerSubTab(panel, trip));
  });

  panel.querySelector('#btn-qr-sync').addEventListener('click', () => {
    openScanSyncModal(trip, uiQr.scanBusId, activeCp, () => renderScannerSubTab(panel, trip));
  });

  panel.querySelectorAll('[data-qmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.qmode !== 'camera') stopActiveCamera();
      uiQr.scanViewMode = btn.dataset.qmode;
      renderScannerSubTab(panel, trip);
    });
  });

  const modeBody = panel.querySelector('#qr-mode-body');

  // Helper to mark present/absent
  const markStudent = async (studentId, present, method = 'manual') => {
    if (present) {
      await dbPut('scanLogs', {
        checkpointId: activeCp.id,
        tripId: trip.id,
        busId: uiQr.scanBusId,
        studentId,
        status: method,
        scannedAt: new Date().toISOString(),
        scannedBy: 'device',
        note: ''
      });
    } else {
      await dbDelete('scanLogs', [activeCp.id, studentId]);
    }
    await refreshCheckpointsAndScans(trip.id, true);
  };

  // Core QR Decode Handler
  const handleDecodedQr = async (rawValue) => {
    const now = Date.now();
    if (rawValue === lastScanCode && now - lastScanTime < 2200) return;
    lastScanCode = rawValue;
    lastScanTime = now;

    const decoded = decodeStudentQrPayload(rawValue);
    if (!decoded) {
      playTone('danger');
      uiQr.lastResult = { tone: 'unknown', title: `❌ ${t('qrStatusUnknown')}`, detail: rawValue.slice(0, 40) };
      renderScannerSubTab(panel, trip);
      return;
    }

    // 1. Wrong trip check
    if (decoded.tripShort !== shortCode(trip.id)) {
      playTone('dup');
      uiQr.lastResult = {
        tone: 'old',
        title: `⚠️ ${t('qrStatusOldTrip')}`,
        detail: `${trip.title}`
      };
      renderScannerSubTab(panel, trip);
      return;
    }

    const student = stuMap.get(decoded.studentId);
    const p = pMap.get(decoded.studentId);
    if (!student || !p?.attending) {
      playTone('danger');
      uiQr.lastResult = { tone: 'unknown', title: `❌ ${t('qrStatusUnknown')}`, detail: '' };
      renderScannerSubTab(panel, trip);
      return;
    }

    // 2. Wrong Bus Check!
    if (uiQr.scanBusId !== 'ALL' && p.busId && p.busId !== uiQr.scanBusId) {
      playTone('danger');
      const actualBus = busMap.get(p.busId);
      const busDuty = (trip.duties || []).find((d) => d.busId === p.busId);
      const busTeacher = busDuty ? tchMap.get(busDuty.teacherId) : null;
      uiQr.lastResult = {
        tone: 'wrong',
        title: `🚨 ${t('qrStatusWrongBus')} — ${student.name}`,
        detail: `${t('assignedBusTag')}: ${actualBus ? `${actualBus.label} (${actualBus.regNo})` : p.busId}${p.seatNo ? ` · ${t('seatNoShort')} ${toGuDigits(p.seatNo)}` : ''}`,
        extraHtml: busTeacher?.mobile ? `
          <div style="margin-top:8px;">
            <a href="tel:${escapeHtml(busTeacher.mobile)}" class="btn btn-danger btn-sm">
              📞 ${escapeHtml(t('busTeacherCallBtn'))}: ${escapeHtml(busTeacher.name)} (${escapeHtml(busTeacher.mobile)})
            </a>
          </div>
        ` : ''
      };
      renderScannerSubTab(panel, trip);
      return;
    }

    // 3. Already Scanned Check
    const existingLog = cpScanMap.get(student.id);
    if (existingLog) {
      playTone('dup');
      uiQr.lastResult = {
        tone: 'dup',
        title: `⚠️ ${t('qrStatusDuplicate')} — ${student.name}`,
        detail: `${t('seatNoShort')}: ${p.seatNo ? toGuDigits(p.seatNo) : '—'} · ${formatTimeShort(existingLog.scannedAt)}`
      };
      renderScannerSubTab(panel, trip);
      return;
    }

    // 4. Valid Scan!
    await markStudent(student.id, true, 'qr');
    playTone('valid');
    const buddy = p.buddyId ? stuMap.get(p.buddyId) : null;
    uiQr.lastResult = {
      tone: 'valid',
      title: `✅ ${t('qrStatusValid')} — ${student.name}`,
      detail: `${t('stStd')} ${student.std || '—'}${student.div ? `-${student.div}` : ''} · ${t('seatNoShort')}: ${p.seatNo ? toGuDigits(p.seatNo) : '—'}${buddy ? ` · 🤝 ${buddy.name}` : ''}`,
      extraHtml: student.photoDataUrl ? `<img src="${student.photoDataUrl}" style="width:48px; height:48px; border-radius:10px; object-fit:cover; margin-top:6px; border:1.5px solid #15803D;" />` : ''
    };
    renderScannerSubTab(panel, trip);
  };

  /* ----- MODE A: LIVE CAMERA SCANNER ----- */
  if (uiQr.scanViewMode === 'camera') {
    modeBody.innerHTML = `
      <div class="qr-camera-box">
        <div class="qr-viewport-wrap ${cameraRunning ? '' : 'idle'}" id="qr-vp-wrap">
          <video id="qr-video" autoplay playsinline muted class="qr-video-el"></video>
          <div class="qr-reticle" aria-hidden="true"></div>
        </div>
        <p class="form-hint" style="text-align:center; margin:8px 0 12px;">${escapeHtml(t('cameraHintText'))}</p>
        <div class="btn-row" style="justify-content:center;">
          <button type="button" class="btn btn-primary" id="btn-cam-start">📷 ${escapeHtml(t('startCameraBtn'))}</button>
          <button type="button" class="btn btn-danger hidden" id="btn-cam-stop">⏹ ${escapeHtml(t('stopCameraBtn'))}</button>
        </div>
      </div>
    `;

    const videoEl = modeBody.querySelector('#qr-video');
    const startBtn = modeBody.querySelector('#btn-cam-start');
    const stopBtn = modeBody.querySelector('#btn-cam-stop');
    const vpWrap = modeBody.querySelector('#qr-vp-wrap');

    const startCameraLoop = async () => {
      stopActiveCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast(t('cameraPermissionErr'), 'danger', 4500);
        return;
      }
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        videoEl.srcObject = activeStream;
        await videoEl.play();
        cameraRunning = true;
        vpWrap.classList.remove('idle');
        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');

        // Prefer native BarcodeDetector if available, else jsQR canvas decode
        let detector = null;
        if ('BarcodeDetector' in window) {
          try {
            detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          } catch {
            detector = null;
          }
        }
        const scanCanvas = document.createElement('canvas');
        const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

        let lastFrameTick = 0;
        const tick = async (ts) => {
          if (!cameraRunning) return;
          if (ts - lastFrameTick >= 220 && videoEl.readyState >= 2) {
            lastFrameTick = ts;
            try {
              if (detector) {
                const codes = await detector.detect(videoEl);
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  await handleDecodedQr(codes[0].rawValue);
                  return; // re-render will re-attach if still running
                }
              } else if (typeof window.jsQR === 'function') {
                const vw = videoEl.videoWidth;
                const vh = videoEl.videoHeight;
                if (vw > 0 && vh > 0) {
                  const targetW = Math.min(640, vw);
                  const targetH = Math.round((vh / vw) * targetW);
                  scanCanvas.width = targetW;
                  scanCanvas.height = targetH;
                  scanCtx.drawImage(videoEl, 0, 0, targetW, targetH);
                  const imgData = scanCtx.getImageData(0, 0, targetW, targetH);
                  const found = window.jsQR(imgData.data, targetW, targetH, { inversionAttempts: 'dontInvert' });
                  if (found && found.data) {
                    await handleDecodedQr(found.data);
                    return;
                  }
                }
              }
            } catch {
              // ignore single frame error
            }
          }
          scanRafId = requestAnimationFrame(tick);
        };
        scanRafId = requestAnimationFrame(tick);
      } catch (err) {
        console.warn('Camera start failed:', err);
        stopActiveCamera();
        showToast(t('cameraPermissionErr'), 'danger', 4800);
      }
    };

    startBtn.addEventListener('click', startCameraLoop);
    stopBtn.addEventListener('click', () => {
      stopActiveCamera();
      vpWrap.classList.add('idle');
      startBtn.classList.remove('hidden');
      stopBtn.classList.add('hidden');
    });

    // If camera was actively running before a scan re-rendered UI, keep it running seamlessly!
    if (cameraRunning) {
      startCameraLoop();
    }
  }

  /* ----- MODE B: MISSING STUDENTS PANEL ----- */
  else if (uiQr.scanViewMode === 'missing') {
    if (missingList.length === 0) {
      modeBody.innerHTML = `<div class="alert alert-success" style="margin:0;">✅ ${escapeHtml(t('allBoardedBanner'))}</div>`;
    } else {
      modeBody.innerHTML = `
        <div class="item-list">
          ${missingList.map((st) => {
            const p = pMap.get(st.id);
            const buddy = p?.buddyId ? stuMap.get(p.buddyId) : null;
            const buddyAboard = buddy ? cpScanMap.has(buddy.id) : false;
            const lastSeen = getLastSeenText(st.id);
            const mob = cleanMobile(st.parentMobile);

            return `
              <div class="list-card missing-stu-card">
                <div class="student-card-left">
                  <div class="student-avatar ${st.gender === 'F' ? 'avatar-girl' : 'avatar-boy'}" style="cursor:default;">
                    ${st.photoDataUrl ? `<img src="${st.photoDataUrl}" alt="" />` : escapeHtml(getInitials(st.name))}
                  </div>
                  <div class="list-card-main">
                    <div class="list-card-title">
                      <span>${escapeHtml(st.name)}</span>
                      <span class="badge badge-danger">💺 ${escapeHtml(t('seatNoShort'))} ${p?.seatNo ? toGuDigits(p.seatNo) : '—'}</span>
                      <span class="badge badge-primary">${escapeHtml(t('stStd'))} ${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</span>
                    </div>
                    <div class="list-card-meta">
                      <span>🕒 ${escapeHtml(t('lastSeenLabel'))}: <strong>${escapeHtml(lastSeen)}</strong></span>
                      ${buddy ? `
                        <span>🤝 ${escapeHtml(t('buddyPrefix'))}: <strong>${escapeHtml(buddy.name)}</strong>
                          <span class="badge ${buddyAboard ? 'badge-success' : 'badge-warning'}" style="font-size:10.5px; padding:1px 7px;">
                            ${escapeHtml(buddyAboard ? t('buddyOnBoard') : t('buddyAlsoMissing'))}
                          </span>
                        </span>
                      ` : ''}
                    </div>
                  </div>
                </div>
                <div class="btn-row">
                  ${mob.length === 10 ? `<a href="tel:${mob}" class="btn btn-danger btn-sm">📞 ${escapeHtml(t('callParentBtn'))}</a>` : ''}
                  <button type="button" class="btn btn-accent btn-sm" data-man-mark="${escapeHtml(st.id)}">✓ ${escapeHtml(t('markPresentManualBtn'))}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      modeBody.querySelectorAll('[data-man-mark]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await markStudent(btn.dataset.manMark, true, 'manual');
          playTone('valid');
          renderScannerSubTab(panel, trip);
        });
      });
    }
  }

  /* ----- MODE C: MANUAL TAP-TO-MARK FALLBACK CHECKLIST ----- */
  else {
    modeBody.innerHTML = `
      <div class="alert alert-info" style="margin-bottom:12px;">
        <span>👆 ${escapeHtml(t('manualFallbackHint'))}</span>
      </div>
      <div style="margin-bottom:12px;">
        <input type="search" class="input" id="qr-manual-search" value="${escapeHtml(uiQr.manualSearch)}" placeholder="${escapeHtml(t('searchStudentsPh'))}" />
      </div>
      <div id="qr-manual-list"></div>
    `;

    const renderManualRows = () => {
      const q = uiQr.manualSearch.trim().toLowerCase();
      const filtered = expectedStudents.filter((st) => {
        if (!q) return true;
        const p = pMap.get(st.id);
        return `${st.name || ''} ${st.rollOrGr || ''} ${p?.seatNo || ''}`.toLowerCase().includes(q);
      });

      const listHost = modeBody.querySelector('#qr-manual-list');
      listHost.innerHTML = `
        <div class="item-list">
          ${filtered.map((st) => {
            const p = pMap.get(st.id);
            const log = cpScanMap.get(st.id);
            const isPres = Boolean(log);
            return `
              <div class="list-card ${isPres ? 'tracker-card is-attending' : ''}" style="align-items:center; padding:11px 14px;">
                <div class="list-card-main">
                  <div class="list-card-title" style="font-size:14.5px;">
                    <span>${escapeHtml(st.name)}</span>
                    ${p?.seatNo ? `<span class="badge badge-primary">💺 ${toGuDigits(p.seatNo)}</span>` : ''}
                    <span class="badge badge-neutral">${escapeHtml(t('stStd'))} ${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</span>
                    ${isPres ? `<span class="badge badge-success">✓ ${formatTimeShort(log.scannedAt)}</span>` : ''}
                  </div>
                </div>
                <button type="button" class="pill-toggle ${isPres ? 'on-success' : 'on-warn'}" data-man-toggle="${escapeHtml(st.id)}">
                  ${isPres ? `✓ ${escapeHtml(t('markAbsentManualBtn'))}` : `+ ${escapeHtml(t('markPresentManualBtn'))}`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;

      listHost.querySelectorAll('[data-man-toggle]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const sid = btn.dataset.manToggle;
          const currentlyPresent = cpScanMap.has(sid);
          await markStudent(sid, !currentlyPresent, 'manual');
          if (!currentlyPresent) playTone('valid');
          renderScannerSubTab(panel, trip);
        });
      });
    };

    renderManualRows();
    modeBody.querySelector('#qr-manual-search').addEventListener('input', (e) => {
      uiQr.manualSearch = e.target.value;
      renderManualRows();
    });
  }
}
