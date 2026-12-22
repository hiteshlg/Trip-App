/* Shala Pravas PWA — Independent Student Roster, Smart Import, Photo Pipeline & Trip Tracker */

import { dbPut, dbDelete, dbGetAll } from './db.js';
import {
  state,
  getActiveTrip,
  refreshStudents,
  refreshTrips,
  refreshTripParticipants,
  setActiveTrip,
  setRosterSubTab
} from './state.js';
import { t } from './i18n.js';
import { exportTicketCounterPdf } from './pdf-pack.js';
import {
  escapeHtml,
  uid,
  cleanMobile,
  isValidMobile,
  formatBytes,
  formatDateIN,
  formatINR,
  toGuDigits,
  calculateAgeYears,
  summarizeAgeBrackets,
  getInitials,
  normalizeStd,
  normalizeGender,
  normalizeBloodGroup,
  parseFlexibleDate,
  parseDelimitedText,
  readFileAsDataUrl,
  loadImageElement,
  renderSquareCropFromImage,
  compressStudentPhotoFile,
  downloadBlob,
  showToast,
  openModal,
  confirmDialog
} from './utils.js';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

// Transient UI filter states preserved across re-renders
const uiFilter = {
  search: '',
  std: '',
  div: '',
  gender: '',
  photo: '',
  tripSearch: '',
  tripStd: '',
  tripMode: 'all', // all | attending | pending_consent | pending_fee
  bulkPhotoStd: ''
};

let lastEnteredStd = '';
let lastEnteredDiv = '';

// Transient state for Copy-Paste Editable Grid
let pasteGridRows = [];

// Transient state for Bulk Photo Matcher
let bulkMatches = [];

export async function renderRosterView(container) {
  const sub = state.rosterSubTab || 'list';
  const activeTrip = getActiveTrip();
  const attendingCount = state.tripParticipants.filter((p) => p.attending).length;

  container.innerHTML = `
    <div class="subtabs" role="tablist">
      <button type="button" class="subtab-btn ${sub === 'list' ? 'active' : ''}" data-rsub="list">
        🎒 ${escapeHtml(t('rsub_list'))} (${state.students.length})
      </button>
      <button type="button" class="subtab-btn ${sub === 'import' ? 'active' : ''}" data-rsub="import">
        📥 ${escapeHtml(t('rsub_import'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'photos' ? 'active' : ''}" data-rsub="photos">
        📷 ${escapeHtml(t('rsub_photos'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'trip' ? 'active' : ''}" data-rsub="trip">
        ✅ ${escapeHtml(t('rsub_trip'))}${activeTrip ? ` (${attendingCount})` : ''}
      </button>
    </div>
    <div id="roster-panel"></div>
  `;

  container.querySelectorAll('[data-rsub]').forEach((btn) => {
    btn.addEventListener('click', () => setRosterSubTab(btn.dataset.rsub));
  });

  const panel = container.querySelector('#roster-panel');
  if (sub === 'list') renderStudentListTab(panel);
  else if (sub === 'import') renderImportTab(panel);
  else if (sub === 'photos') renderBulkPhotosTab(panel);
  else renderTripTrackerTab(panel);
}

/* ==================== HELPERS ==================== */
function getUniqueStds() {
  const set = new Set(state.students.map((s) => s.std).filter(Boolean));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

function getUniqueDivs(stdFilter = '') {
  const set = new Set(
    state.students
      .filter((s) => !stdFilter || s.std === stdFilter)
      .map((s) => s.div)
      .filter(Boolean)
  );
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

function getFilteredStudents() {
  const q = uiFilter.search.trim().toLowerCase();
  return state.students.filter((st) => {
    if (uiFilter.std && st.std !== uiFilter.std) return false;
    if (uiFilter.div && st.div !== uiFilter.div) return false;
    if (uiFilter.gender && st.gender !== uiFilter.gender) return false;
    if (uiFilter.photo === 'yes' && !st.photoDataUrl) return false;
    if (uiFilter.photo === 'no' && st.photoDataUrl) return false;
    if (q) {
      const hay = `${st.name || ''} ${st.rollOrGr || ''} ${st.parentMobile || ''} ${st.std || ''} ${st.div || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderStudentAvatar(st, clickable = true) {
  const clickAttr = clickable ? `data-quick-photo="${escapeHtml(st.id)}" title="${escapeHtml(t('quickPhotoTitle'))}"` : '';
  if (st.photoDataUrl) {
    return `<button type="button" class="student-avatar has-photo" ${clickAttr}><img src="${st.photoDataUrl}" alt="" /></button>`;
  }
  const cls = st.gender === 'F' ? 'avatar-girl' : 'avatar-boy';
  return `<button type="button" class="student-avatar ${cls}" ${clickAttr}><span>${escapeHtml(getInitials(st.name))}</span><span class="avatar-cam-dot">📷</span></button>`;
}

/* ==================== 1. STUDENT DIRECTORY TAB ==================== */
function renderStudentListTab(panel) {
  const total = state.students.length;
  const boys = state.students.filter((s) => s.gender !== 'F').length;
  const girls = state.students.filter((s) => s.gender === 'F').length;
  const withPhotoCnt = state.students.filter((s) => Boolean(s.photoDataUrl)).length;
  const stds = getUniqueStds();
  const divs = getUniqueDivs(uiFilter.std);
  const filtered = getFilteredStudents();

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('rosterTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('rosterSub'))}</p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-student">+ ${escapeHtml(t('addStudent'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-go-import">📥 ${escapeHtml(t('rsub_import'))}</button>
          ${total > 0 ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-export-roster">📊 ${escapeHtml(t('exportRosterExcel'))}</button>` : ''}
        </div>
      </div>

      <div class="btn-row" style="margin-bottom:14px;">
        <span class="badge badge-primary">${escapeHtml(t('totalLabel'))}: ${total}</span>
        <span class="badge badge-neutral">${escapeHtml(t('boyShort'))}: ${boys}</span>
        <span class="badge badge-success">${escapeHtml(t('girlShort'))}: ${girls}</span>
        <span class="badge ${withPhotoCnt === total && total > 0 ? 'badge-success' : 'badge-warning'}">
          📷 ${escapeHtml(t('photosReady'))}: ${withPhotoCnt}/${total}
        </span>
      </div>

      ${total > 0 ? `
        <div class="filter-bar">
          <input type="search" class="input" id="rf-search" value="${escapeHtml(uiFilter.search)}" placeholder="${escapeHtml(t('searchStudentsPh'))}" />
          <select class="select" id="rf-std">
            <option value="">${escapeHtml(t('allStds'))}</option>
            ${stds.map((s) => `<option value="${escapeHtml(s)}" ${uiFilter.std === s ? 'selected' : ''}>${escapeHtml(t('stStd'))} ${escapeHtml(s)}</option>`).join('')}
          </select>
          <select class="select" id="rf-div">
            <option value="">${escapeHtml(t('allDivs'))}</option>
            ${divs.map((d) => `<option value="${escapeHtml(d)}" ${uiFilter.div === d ? 'selected' : ''}>${escapeHtml(t('stDiv'))} ${escapeHtml(d)}</option>`).join('')}
          </select>
          <select class="select" id="rf-gender">
            <option value="">${escapeHtml(t('allGenders'))}</option>
            <option value="M" ${uiFilter.gender === 'M' ? 'selected' : ''}>${escapeHtml(t('boyShort'))}</option>
            <option value="F" ${uiFilter.gender === 'F' ? 'selected' : ''}>${escapeHtml(t('girlShort'))}</option>
          </select>
          <select class="select" id="rf-photo">
            <option value="">${escapeHtml(t('allPhotos'))}</option>
            <option value="yes" ${uiFilter.photo === 'yes' ? 'selected' : ''}>${escapeHtml(t('withPhoto'))}</option>
            <option value="no" ${uiFilter.photo === 'no' ? 'selected' : ''}>${escapeHtml(t('withoutPhoto'))}</option>
          </select>
        </div>
      ` : ''}

      <div id="student-list-body"></div>
    </div>
  `;

  const renderRowsOnly = () => {
    const body = panel.querySelector('#student-list-body');
    const list = getFilteredStudents();
    if (total === 0) {
      body.innerHTML = `
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:36px; margin-bottom:8px;">🎒</div>
          <p class="empty-state-title">${escapeHtml(t('noStudentsTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noStudentsDesc'))}</p>
          <div class="btn-row" style="justify-content:center;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-empty-add">+ ${escapeHtml(t('addStudent'))}</button>
            <button type="button" class="btn btn-accent btn-sm" id="btn-empty-import">📥 ${escapeHtml(t('rsub_import'))}</button>
          </div>
        </div>
      `;
      body.querySelector('#btn-empty-add')?.addEventListener('click', () => openStudentModal());
      body.querySelector('#btn-empty-import')?.addEventListener('click', () => setRosterSubTab('import'));
      return;
    }

    if (list.length === 0) {
      body.innerHTML = `<div class="empty-state"><p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noMatchingStudents'))}</p></div>`;
      return;
    }

    body.innerHTML = `
      <div class="item-list">
        ${list.map((st) => `
          <div class="list-card student-card">
            <div class="student-card-left">
              ${renderStudentAvatar(st, true)}
              <div class="list-card-main">
                <div class="list-card-title">
                  <span>${escapeHtml(st.name)}</span>
                  <span class="badge badge-primary">${escapeHtml(t('stStd'))} ${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</span>
                  ${st.rollOrGr ? `<span class="badge badge-neutral">#${escapeHtml(st.rollOrGr)}</span>` : ''}
                  <span class="badge ${st.gender === 'F' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(st.gender === 'F' ? t('girlShort') : t('boyShort'))}</span>
                  ${st.bloodGroup ? `<span class="badge badge-danger">${escapeHtml(st.bloodGroup)}</span>` : ''}
                </div>
                <div class="list-card-meta">
                  ${st.parentMobile ? `<span>📞 <a href="tel:${escapeHtml(st.parentMobile)}" class="phone-link">${escapeHtml(st.parentMobile)}</a></span>` : ''}
                  ${st.dob ? (() => {
                    const ageNow = calculateAgeYears(st.dob);
                    return `<span>🎂 ${escapeHtml(formatDateIN(st.dob))}${ageNow !== null ? ` <strong>(${ageNow} ${escapeHtml(t('ageYearsShort'))})</strong>` : ''}</span>`;
                  })() : ''}
                  ${st.medicalNote ? `<span class="medical-pill">⚠️ ${escapeHtml(st.medicalNote)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-edit-st="${escapeHtml(st.id)}">${escapeHtml(t('edit'))}</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-st="${escapeHtml(st.id)}">${escapeHtml(t('delete'))}</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    body.querySelectorAll('[data-quick-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = state.students.find((x) => x.id === btn.dataset.quickPhoto);
        if (st) openQuickPhotoModal(st);
      });
    });

    body.querySelectorAll('[data-edit-st]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = state.students.find((x) => x.id === btn.dataset.editSt);
        if (st) openStudentModal(st);
      });
    });

    body.querySelectorAll('[data-del-st]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: t('delete'),
          message: t('confirmDelete'),
          confirmLabel: t('delete'),
          cancelLabel: t('cancel')
        });
        if (!ok) return;
        const stId = btn.dataset.delSt;
        await dbDelete('students', stId);
        // Clean up any participant links for this student
        const allP = await dbGetAll('tripParticipants');
        for (const p of allP) {
          if (p.studentId === stId) {
            await dbDelete('tripParticipants', [p.tripId, p.studentId]);
          }
        }
        await refreshStudents();
        await refreshTripParticipants();
        showToast(t('deletedOk'), 'info');
      });
    });
  };

  renderRowsOnly();

  panel.querySelector('#btn-add-student')?.addEventListener('click', () => openStudentModal());
  panel.querySelector('#btn-go-import')?.addEventListener('click', () => setRosterSubTab('import'));
  panel.querySelector('#btn-export-roster')?.addEventListener('click', () => exportStudentsExcel(filtered));

  panel.querySelector('#rf-search')?.addEventListener('input', (e) => {
    uiFilter.search = e.target.value;
    renderRowsOnly();
  });
  panel.querySelector('#rf-std')?.addEventListener('change', (e) => {
    uiFilter.std = e.target.value;
    uiFilter.div = '';
    renderStudentListTab(panel);
  });
  panel.querySelector('#rf-div')?.addEventListener('change', (e) => {
    uiFilter.div = e.target.value;
    renderRowsOnly();
  });
  panel.querySelector('#rf-gender')?.addEventListener('change', (e) => {
    uiFilter.gender = e.target.value;
    renderRowsOnly();
  });
  panel.querySelector('#rf-photo')?.addEventListener('change', (e) => {
    uiFilter.photo = e.target.value;
    renderRowsOnly();
  });
}

/* ==================== ADD / EDIT STUDENT MODAL (WITH LIVE SQUARE CROPPER) ==================== */
export function openStudentModal(existing = null) {
  const isEdit = Boolean(existing);
  const st = existing || {
    id: uid('stu'),
    name: '',
    std: lastEnteredStd || '9',
    div: lastEnteredDiv || 'A',
    rollOrGr: '',
    gender: 'M',
    dob: '',
    parentMobile: '',
    altMobile: '',
    bloodGroup: '',
    medicalNote: '',
    photoDataUrl: '',
    active: true
  };

  openModal({
    title: isEdit ? t('editStudent') : t('addStudent'),
    wide: true,
    bodyHtml: `
      <form id="student-modal-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="sm-name">${escapeHtml(t('stName'))} <span class="req">*</span></label>
          <input id="sm-name" class="input" type="text" value="${escapeHtml(st.name)}" placeholder="${escapeHtml(t('stNamePh'))}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-std">${escapeHtml(t('stStd'))} <span class="req">*</span></label>
          <input id="sm-std" class="input" type="text" value="${escapeHtml(st.std)}" placeholder="9 / 10" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-div">${escapeHtml(t('stDiv'))}</label>
          <input id="sm-div" class="input" type="text" value="${escapeHtml(st.div)}" placeholder="A / B" />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-roll">${escapeHtml(t('stRollOrGr'))} <span class="req">*</span></label>
          <input id="sm-roll" class="input" type="text" value="${escapeHtml(st.rollOrGr)}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-gender">${escapeHtml(t('stGender'))} <span class="req">*</span></label>
          <select id="sm-gender" class="select">
            <option value="M" ${st.gender !== 'F' ? 'selected' : ''}>${escapeHtml(t('boyShort'))}</option>
            <option value="F" ${st.gender === 'F' ? 'selected' : ''}>${escapeHtml(t('girlShort'))}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-dob">${escapeHtml(t('stDob'))} <span id="sm-age-live" class="badge badge-neutral" style="margin-left:4px;"></span></label>
          <input id="sm-dob" class="input" type="date" value="${escapeHtml(st.dob || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-mobile">${escapeHtml(t('stParentMobile'))} <span class="req">*</span></label>
          <input id="sm-mobile" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(st.parentMobile || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-alt">${escapeHtml(t('stAltMobile'))}</label>
          <input id="sm-alt" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(st.altMobile || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="sm-blood">${escapeHtml(t('stBloodGroup'))}</label>
          <select id="sm-blood" class="select">
            ${BLOOD_GROUPS.map((bg) => `<option value="${bg}" ${st.bloodGroup === bg ? 'selected' : ''}>${bg || '—'}</option>`).join('')}
          </select>
        </div>

        <div class="form-group full">
          <label class="form-label" for="sm-med">${escapeHtml(t('stMedicalNote'))}</label>
          <input id="sm-med" class="input" type="text" value="${escapeHtml(st.medicalNote || '')}" placeholder="${escapeHtml(t('stMedicalPh'))}" />
        </div>

        <div class="form-group full">
          <label class="form-label">${escapeHtml(t('stPhoto'))}</label>
          <div class="photo-crop-panel">
            <div class="photo-preview-box" id="sm-photo-preview">
              ${st.photoDataUrl ? `<img src="${st.photoDataUrl}" alt="Student" />` : `<span>📷</span>`}
            </div>
            <div style="flex:1; min-width:210px;">
              <div class="btn-row" style="margin-bottom:8px;">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  📷 ${escapeHtml(t('choosePhoto'))}
                  <input type="file" id="sm-photo-file" accept="image/*" class="hidden" />
                </label>
                <button type="button" class="btn btn-secondary btn-sm hidden" id="sm-photo-rot">↻ ${escapeHtml(t('rotatePhoto'))}</button>
                <button type="button" class="btn btn-danger btn-sm ${st.photoDataUrl ? '' : 'hidden'}" id="sm-photo-del">${escapeHtml(t('removePhoto'))}</button>
              </div>
              <div class="hidden" id="sm-zoom-wrap" style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                <span class="form-hint">${escapeHtml(t('zoomPhoto'))}:</span>
                <input type="range" id="sm-zoom" min="1" max="2.4" step="0.05" value="1" style="flex:1;" />
                <span class="badge badge-neutral" id="sm-size-badge"></span>
              </div>
              <div class="form-hint">${escapeHtml(t('photoAutoHint'))}</div>
            </div>
          </div>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="sm-cancel">${escapeHtml(t('cancel'))}</button>
      ${!isEdit ? `<button type="button" class="btn btn-accent" id="sm-save-next">${escapeHtml(t('saveAndAddNext'))}</button>` : ''}
      <button type="button" class="btn btn-primary" id="sm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      let currentPhotoDataUrl = st.photoDataUrl || '';
      let loadedImg = null;
      let rotateDeg = 0;
      let zoomVal = 1;

      const dobInput = host.querySelector('#sm-dob');
      const ageLive = host.querySelector('#sm-age-live');
      const syncAgeLive = () => {
        const a = calculateAgeYears(dobInput.value);
        if (a !== null) {
          ageLive.textContent = `${a} ${t('ageYearsShort')}`;
          ageLive.classList.remove('hidden');
        } else {
          ageLive.textContent = '';
          ageLive.classList.add('hidden');
        }
      };
      syncAgeLive();
      dobInput.addEventListener('change', syncAgeLive);
      dobInput.addEventListener('input', syncAgeLive);

      const previewBox = host.querySelector('#sm-photo-preview');
      const rotBtn = host.querySelector('#sm-photo-rot');
      const delBtn = host.querySelector('#sm-photo-del');
      const zoomWrap = host.querySelector('#sm-zoom-wrap');
      const zoomSlider = host.querySelector('#sm-zoom');
      const sizeBadge = host.querySelector('#sm-size-badge');

      const reRenderCrop = () => {
        if (!loadedImg) return;
        const { dataUrl, approxBytes } = renderSquareCropFromImage(loadedImg, {
          size: 240,
          quality: 0.78,
          rotateDeg,
          zoom: zoomVal
        });
        currentPhotoDataUrl = dataUrl;
        previewBox.innerHTML = `<img src="${dataUrl}" alt="Preview" />`;
        sizeBadge.textContent = formatBytes(approxBytes);
        rotBtn.classList.remove('hidden');
        delBtn.classList.remove('hidden');
        zoomWrap.classList.remove('hidden');
      };

      host.querySelector('#sm-photo-file').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const src = await readFileAsDataUrl(file);
          loadedImg = await loadImageElement(src);
          rotateDeg = 0;
          zoomVal = 1;
          zoomSlider.value = '1';
          reRenderCrop();
        } catch {
          showToast('Photo could not be decoded.', 'danger');
        }
      });

      rotBtn.addEventListener('click', () => {
        rotateDeg = (rotateDeg + 90) % 360;
        reRenderCrop();
      });

      zoomSlider.addEventListener('input', (e) => {
        zoomVal = Number(e.target.value) || 1;
        reRenderCrop();
      });

      delBtn.addEventListener('click', () => {
        loadedImg = null;
        currentPhotoDataUrl = '';
        previewBox.innerHTML = '<span>📷</span>';
        rotBtn.classList.add('hidden');
        delBtn.classList.add('hidden');
        zoomWrap.classList.add('hidden');
        host.querySelector('#sm-photo-file').value = '';
      });

      const doSave = async (addAnother = false) => {
        const name = host.querySelector('#sm-name').value.trim();
        const std = normalizeStd(host.querySelector('#sm-std').value);
        const div = host.querySelector('#sm-div').value.trim().toUpperCase();
        const rollOrGr = host.querySelector('#sm-roll').value.trim();
        const gender = host.querySelector('#sm-gender').value === 'F' ? 'F' : 'M';
        const dob = host.querySelector('#sm-dob').value;
        const parentMobile = cleanMobile(host.querySelector('#sm-mobile').value);
        const altMobile = cleanMobile(host.querySelector('#sm-alt').value);
        const bloodGroup = host.querySelector('#sm-blood').value;
        const medicalNote = host.querySelector('#sm-med').value.trim();

        if (!name || !std || !rollOrGr) {
          showToast(t('reqFieldsError'), 'warning');
          return;
        }
        if (!isValidMobile(parentMobile)) {
          showToast(t('mobileError'), 'warning');
          host.querySelector('#sm-mobile').focus();
          return;
        }
        if (altMobile && !isValidMobile(altMobile)) {
          showToast(t('mobileError'), 'warning');
          host.querySelector('#sm-alt').focus();
          return;
        }

        lastEnteredStd = std;
        lastEnteredDiv = div;

        await dbPut('students', {
          id: st.id,
          name,
          std,
          div,
          rollOrGr,
          gender,
          dob,
          parentMobile,
          altMobile,
          bloodGroup,
          medicalNote,
          photoDataUrl: currentPhotoDataUrl,
          active: true,
          updatedAt: new Date().toISOString()
        });

        await refreshStudents();
        showToast(t('savedOk'), 'success');
        close();
        if (addAnother) {
          setTimeout(() => openStudentModal(null), 40);
        }
      };

      host.querySelector('#sm-cancel').addEventListener('click', close);
      host.querySelector('#sm-save').addEventListener('click', () => doSave(false));
      host.querySelector('#sm-save-next')?.addEventListener('click', () => doSave(true));
      host.querySelector('#sm-name').focus();
    }
  });
}

/* ==================== QUICK SINGLE-STUDENT PHOTO MODAL ==================== */
function openQuickPhotoModal(st) {
  openModal({
    title: `${t('quickPhotoTitle')} — ${st.name}`,
    bodyHtml: `
      <div class="photo-crop-panel" style="flex-direction:column; align-items:center; text-align:center;">
        <div class="photo-preview-box" style="width:140px; height:140px;" id="qp-preview">
          ${st.photoDataUrl ? `<img src="${st.photoDataUrl}" alt="" />` : `<span style="font-size:32px;">📷</span>`}
        </div>
        <div class="btn-row" style="justify-content:center; margin-top:8px;">
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            📷 ${escapeHtml(t('choosePhoto'))}
            <input type="file" id="qp-file" accept="image/*" class="hidden" />
          </label>
          <button type="button" class="btn btn-secondary btn-sm hidden" id="qp-rot">↻ ${escapeHtml(t('rotatePhoto'))}</button>
          <button type="button" class="btn btn-danger btn-sm ${st.photoDataUrl ? '' : 'hidden'}" id="qp-del">${escapeHtml(t('removePhoto'))}</button>
        </div>
        <div class="hidden" id="qp-zoom-wrap" style="width:100%; max-width:260px; display:flex; align-items:center; gap:8px; margin-top:8px;">
          <span class="form-hint">${escapeHtml(t('zoomPhoto'))}:</span>
          <input type="range" id="qp-zoom" min="1" max="2.4" step="0.05" value="1" style="flex:1;" />
          <span class="badge badge-neutral" id="qp-size"></span>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="qp-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="qp-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      let currentUrl = st.photoDataUrl || '';
      let imgEl = null;
      let rot = 0;
      let zoom = 1;

      const update = () => {
        if (!imgEl) return;
        const { dataUrl, approxBytes } = renderSquareCropFromImage(imgEl, {
          size: 240,
          quality: 0.78,
          rotateDeg: rot,
          zoom
        });
        currentUrl = dataUrl;
        host.querySelector('#qp-preview').innerHTML = `<img src="${dataUrl}" alt="" />`;
        host.querySelector('#qp-size').textContent = formatBytes(approxBytes);
        host.querySelector('#qp-rot').classList.remove('hidden');
        host.querySelector('#qp-del').classList.remove('hidden');
        host.querySelector('#qp-zoom-wrap').classList.remove('hidden');
      };

      host.querySelector('#qp-file').addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try {
          const src = await readFileAsDataUrl(f);
          imgEl = await loadImageElement(src);
          rot = 0;
          zoom = 1;
          host.querySelector('#qp-zoom').value = '1';
          update();
        } catch {
          showToast('Image read failed.', 'danger');
        }
      });

      host.querySelector('#qp-rot').addEventListener('click', () => { rot = (rot + 90) % 360; update(); });
      host.querySelector('#qp-zoom').addEventListener('input', (e) => { zoom = Number(e.target.value) || 1; update(); });
      host.querySelector('#qp-del').addEventListener('click', () => {
        imgEl = null;
        currentUrl = '';
        host.querySelector('#qp-preview').innerHTML = '<span style="font-size:32px;">📷</span>';
        host.querySelector('#qp-rot').classList.add('hidden');
        host.querySelector('#qp-del').classList.add('hidden');
        host.querySelector('#qp-zoom-wrap').classList.add('hidden');
      });

      host.querySelector('#qp-cancel').addEventListener('click', close);
      host.querySelector('#qp-save').addEventListener('click', async () => {
        await dbPut('students', { ...st, photoDataUrl: currentUrl, updatedAt: new Date().toISOString() });
        close();
        await refreshStudents();
        showToast(t('savedOk'), 'success');
      });
    }
  });
}

/* ==================== 2. EXCEL SMART MAPPER & COPY-PASTE GRID TAB ==================== */
const TEMPLATE_HEADERS = [
  'વિદ્યાર્થીનું નામ / Name',
  'ધોરણ / Std',
  'વર્ગ / Div',
  'રોલ અથવા GR નં. / Roll or GR No',
  'જાતિ (કુમાર/કન્યા) / Gender',
  'જન્મ તારીખ (DD/MM/YYYY) / DOB',
  'વાલી મોબાઈલ / Parent Mobile',
  'વૈકલ્પિક મોબાઈલ / Alt Mobile',
  'બ્લડ ગ્રુપ / Blood Group',
  'આરોગ્ય નોંધ / Medical Note'
];

function downloadStudentTemplate() {
  if (window.XLSX) {
    const ws = window.XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS]);
    ws['!cols'] = [
      { wch: 28 }, { wch: 12 }, { wch: 10 }, { wch: 18 }, { wch: 18 },
      { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 24 }
    ];
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Students');
    window.XLSX.writeFile(wb, 'ShalaPravas_Students_Template.xlsx');
    return;
  }
  // Offline fallback without SheetJS cached yet: UTF-8 BOM CSV opens directly in Excel
  const csv = '\uFEFF' + TEMPLATE_HEADERS.map((h) => `"${h}"`).join(',') + '\n';
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'ShalaPravas_Students_Template.csv');
}

function exportStudentsExcel(list) {
  const rows = [
    TEMPLATE_HEADERS,
    ...list.map((s) => [
      s.name || '',
      s.std || '',
      s.div || '',
      s.rollOrGr || '',
      s.gender === 'F' ? 'કન્યા' : 'કુમાર',
      s.dob ? formatDateIN(s.dob) : '',
      s.parentMobile || '',
      s.altMobile || '',
      s.bloodGroup || '',
      s.medicalNote || ''
    ])
  ];

  const stamp = new Date().toISOString().slice(0, 10);
  if (window.XLSX) {
    const ws = window.XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
      { wch: 28 }, { wch: 10 }, { wch: 8 }, { wch: 14 }, { wch: 12 },
      { wch: 14 }, { wch: 15 }, { wch: 15 }, { wch: 10 }, { wch: 22 }
    ];
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, 'Students');
    window.XLSX.writeFile(wb, `ShalaPravas_Roster_${stamp}.xlsx`);
    return;
  }
  const csv = '\uFEFF' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `ShalaPravas_Roster_${stamp}.csv`);
}

function autoGuessColumnMap(headers) {
  const map = {
    name: -1, std: -1, div: -1, rollOrGr: -1, gender: -1,
    dob: -1, parentMobile: -1, altMobile: -1, bloodGroup: -1, medicalNote: -1
  };
  const norm = headers.map((h) => String(h || '').toLowerCase().trim());

  const findIdx = (patterns, exclude = []) =>
    norm.findIndex((h, idx) => !exclude.includes(idx) && patterns.some((p) => h.includes(p)));

  map.name = findIdx(['student name', 'full name', 'name', 'વિદ્યાર્થીનું નામ', 'વિદ્યાર્થી', 'નામ']);
  map.std = findIdx(['std', 'standard', 'class', 'ધોરણ', 'ધો.'], [map.name]);
  map.div = findIdx(['div', 'division', 'section', 'વર્ગ', 'ટુકડી'], [map.name, map.std]);
  map.rollOrGr = findIdx(['gr', 'roll', 'reg', 'register', 'રોલ', 'જી.આર', 'જીઆર', 'નંબર', 'ક્રમ'], [map.name, map.std, map.div]);
  map.gender = findIdx(['gender', 'sex', 'boy', 'girl', 'જાતિ', 'કુમાર', 'કન્યા', 'લિંગ']);
  map.dob = findIdx(['dob', 'birth', 'જન્મ', 'તારીખ']);
  map.parentMobile = findIdx(['parent mobile', 'mobile', 'phone', 'contact', 'વાલી', 'મોબાઈલ', 'ફોન']);
  map.altMobile = findIdx(['alt', 'secondary', 'other mobile', 'વૈકલ્પિક', 'બીજો'], [map.parentMobile]);
  map.bloodGroup = findIdx(['blood', 'બ્લડ', 'રક્ત']);
  map.medicalNote = findIdx(['medical', 'allergy', 'health', 'note', 'આરોગ્ય', 'એલર્જી', 'નોંધ', 'બીમારી']);

  return map;
}

async function saveBatchStudents(records, dupMode = 'update') {
  const existingMap = new Map();
  for (const s of state.students) {
    const key = `${String(s.std || '').toLowerCase()}::${String(s.rollOrGr || '').toLowerCase()}`;
    if (s.rollOrGr) existingMap.set(key, s);
  }

  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const rec of records) {
    const name = String(rec.name || '').trim();
    if (!name) { skipped++; continue; }

    const std = normalizeStd(rec.std || '');
    const div = String(rec.div || '').trim().toUpperCase();
    const rollOrGr = String(rec.rollOrGr || '').trim();
    const key = `${std.toLowerCase()}::${rollOrGr.toLowerCase()}`;
    const existing = rollOrGr ? existingMap.get(key) : null;

    if (existing && dupMode === 'skip') {
      skipped++;
      continue;
    }

    const payload = {
      id: existing ? existing.id : uid('stu'),
      name,
      std: std || existing?.std || '',
      div: div || existing?.div || '',
      rollOrGr: rollOrGr || existing?.rollOrGr || '',
      gender: normalizeGender(rec.gender),
      dob: parseFlexibleDate(rec.dob) || existing?.dob || '',
      parentMobile: cleanMobile(rec.parentMobile) || existing?.parentMobile || '',
      altMobile: cleanMobile(rec.altMobile) || existing?.altMobile || '',
      bloodGroup: normalizeBloodGroup(rec.bloodGroup) || existing?.bloodGroup || '',
      medicalNote: String(rec.medicalNote || '').trim() || existing?.medicalNote || '',
      photoDataUrl: existing?.photoDataUrl || '',
      active: true,
      updatedAt: new Date().toISOString()
    };

    await dbPut('students', payload);
    if (existing) updated++;
    else {
      added++;
      if (rollOrGr) existingMap.set(key, payload);
    }
  }

  await refreshStudents();
  return { added, updated, skipped };
}

function openSmartColumnMapperModal(headers, dataRows) {
  const map = autoGuessColumnMap(headers);
  const fields = [
    { key: 'name', label: `${t('stName')} *` },
    { key: 'std', label: t('stStd') },
    { key: 'div', label: t('stDiv') },
    { key: 'rollOrGr', label: t('stRollOrGr') },
    { key: 'gender', label: t('stGender') },
    { key: 'dob', label: t('stDob') },
    { key: 'parentMobile', label: t('stParentMobile') },
    { key: 'altMobile', label: t('stAltMobile') },
    { key: 'bloodGroup', label: t('stBloodGroup') },
    { key: 'medicalNote', label: t('stMedicalNote') }
  ];

  openModal({
    title: `${t('mapperTitle')} (${dataRows.length} ${t('gridRowsCount')})`,
    wide: true,
    bodyHtml: `
      <p class="card-subtitle" style="margin:0 0 14px;">${escapeHtml(t('mapperSub'))}</p>
      <div class="form-grid" style="margin-bottom:14px;">
        ${fields.map((f) => `
          <div class="form-group">
            <label class="form-label" for="cm-${f.key}">${escapeHtml(f.label)}</label>
            <select id="cm-${f.key}" class="select" data-map-field="${f.key}">
              <option value="-1">${escapeHtml(t('mapperIgnore'))}</option>
              ${headers.map((h, idx) => `<option value="${idx}" ${map[f.key] === idx ? 'selected' : ''}>${escapeHtml(h || `Col ${idx + 1}`)}</option>`).join('')}
            </select>
          </div>
        `).join('')}

        <div class="form-group">
          <label class="form-label" for="cm-def-std">${escapeHtml(t('mapperDefaultStd'))}</label>
          <input id="cm-def-std" class="input" type="text" value="${escapeHtml(lastEnteredStd || '9')}" placeholder="9 / 10" />
        </div>
        <div class="form-group">
          <label class="form-label" for="cm-dup">${escapeHtml(t('mapperDupMode'))}</label>
          <select id="cm-dup" class="select">
            <option value="update">${escapeHtml(t('dupUpdate'))}</option>
            <option value="skip">${escapeHtml(t('dupSkip'))}</option>
          </select>
        </div>
      </div>

      <div class="form-label" style="margin-bottom:6px;">${escapeHtml(t('mapperPreview'))}</div>
      <div class="table-scroll" id="cm-preview-wrap"></div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="cm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="cm-import">📥 ${escapeHtml(t('importNowBtn'))} (${dataRows.length})</button>
    `,
    onMount: (host, close) => {
      const getCurrentMap = () => {
        const res = {};
        host.querySelectorAll('[data-map-field]').forEach((sel) => {
          res[sel.dataset.mapField] = Number(sel.value);
        });
        return res;
      };

      const renderPreview = () => {
        const m = getCurrentMap();
        const defStd = normalizeStd(host.querySelector('#cm-def-std').value);
        const sample = dataRows.slice(0, 5);
        const cell = (row, idx) => (idx >= 0 ? (row[idx] ?? '') : '');

        host.querySelector('#cm-preview-wrap').innerHTML = `
          <table class="data-table">
            <thead>
              <tr>
                <th>${escapeHtml(t('stName'))}</th>
                <th>${escapeHtml(t('stStd'))}</th>
                <th>${escapeHtml(t('stRollOrGr'))}</th>
                <th>${escapeHtml(t('stGender'))}</th>
                <th>${escapeHtml(t('stDob'))}</th>
                <th>${escapeHtml(t('stParentMobile'))}</th>
              </tr>
            </thead>
            <tbody>
              ${sample.map((r) => `
                <tr>
                  <td>${escapeHtml(cell(r, m.name))}</td>
                  <td>${escapeHtml(normalizeStd(cell(r, m.std)) || defStd)}</td>
                  <td>${escapeHtml(cell(r, m.rollOrGr))}</td>
                  <td>${escapeHtml(normalizeGender(cell(r, m.gender)) === 'F' ? t('girlShort') : t('boyShort'))}</td>
                  <td>${escapeHtml(formatDateIN(parseFlexibleDate(cell(r, m.dob))))}</td>
                  <td>${escapeHtml(cleanMobile(cell(r, m.parentMobile)))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      };

      renderPreview();
      host.querySelectorAll('[data-map-field], #cm-def-std').forEach((el) => {
        el.addEventListener('change', renderPreview);
        el.addEventListener('input', renderPreview);
      });

      host.querySelector('#cm-cancel').addEventListener('click', close);
      host.querySelector('#cm-import').addEventListener('click', async () => {
        const m = getCurrentMap();
        if (m.name < 0) {
          showToast(t('importNameMapErr'), 'warning');
          return;
        }
        const defStd = normalizeStd(host.querySelector('#cm-def-std').value);
        const dupMode = host.querySelector('#cm-dup').value;
        const cell = (row, idx) => (idx >= 0 ? (row[idx] ?? '') : '');

        const records = dataRows.map((r) => ({
          name: cell(r, m.name),
          std: normalizeStd(cell(r, m.std)) || defStd,
          div: cell(r, m.div),
          rollOrGr: cell(r, m.rollOrGr),
          gender: cell(r, m.gender),
          dob: cell(r, m.dob),
          parentMobile: cell(r, m.parentMobile),
          altMobile: cell(r, m.altMobile),
          bloodGroup: cell(r, m.bloodGroup),
          medicalNote: cell(r, m.medicalNote)
        }));

        const { added, updated } = await saveBatchStudents(records, dupMode);
        close();
        showToast(`${added + updated} ${t('importDoneMsg')} (+${added}, ↻${updated})`, 'success', 3800);
        setRosterSubTab('list');
      });
    }
  });
}

function renderImportTab(panel) {
  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('importExcelTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('importExcelSub'))}</p>
        </div>
      </div>

      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-dl-template">📄 ${escapeHtml(t('downloadTemplateBtn'))}</button>
        <label class="btn btn-primary" style="cursor:pointer;">
          📤 ${escapeHtml(t('uploadExcelBtn'))}
          <input type="file" id="input-excel-file" accept=".xlsx,.xls,.csv" class="hidden" />
        </label>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('pasteGridTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('pasteGridSub'))}</p>
        </div>
      </div>

      <div class="alert alert-info" style="margin-bottom:12px;">
        <span>📋 ${escapeHtml(t('pasteHint'))}</span>
      </div>

      <textarea id="paste-raw-box" class="textarea" rows="5" placeholder="${escapeHtml(t('pastePlaceholder'))}"></textarea>

      <div class="btn-row" style="margin-top:10px; justify-content:space-between;">
        <label style="display:inline-flex; align-items:center; gap:8px; font-size:13.5px; cursor:pointer;">
          <input type="checkbox" id="paste-skip-hdr" checked style="width:18px; height:18px; accent-color:#1E3A5F;" />
          <span>${escapeHtml(t('skipFirstHeader'))}</span>
        </label>
        <div class="btn-row">
          <button type="button" class="btn btn-accent btn-sm" id="btn-parse-paste">⚡ ${escapeHtml(t('parsePasteBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-blank-rows">${escapeHtml(t('addBlankRowsBtn'))}</button>
        </div>
      </div>

      <div id="paste-grid-area" style="margin-top:16px;"></div>
    </div>
  `;

  panel.querySelector('#btn-dl-template').addEventListener('click', downloadStudentTemplate);

  panel.querySelector('#input-excel-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const isCsv = file.name.toLowerCase().endsWith('.csv');
      let aoa = [];
      if (isCsv || !window.XLSX) {
        if (!isCsv && !window.XLSX) {
          showToast('SheetJS offline — please save as .csv or reconnect once to cache Excel reader.', 'warning', 4500);
          return;
        }
        const text = await file.text();
        aoa = parseDelimitedText(text);
      } else {
        const buf = await file.arrayBuffer();
        const wb = window.XLSX.read(buf, { type: 'array', cellDates: true });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        aoa = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      }
      aoa = aoa.filter((row) => Array.isArray(row) && row.some((c) => String(c ?? '').trim() !== ''));
      if (aoa.length < 2) {
        showToast(t('importEmptyErr'), 'warning');
        return;
      }
      const headers = aoa[0].map((h) => String(h ?? '').trim());
      const dataRows = aoa.slice(1);
      openSmartColumnMapperModal(headers, dataRows);
    } catch (err) {
      console.error(err);
      showToast(t('importEmptyErr'), 'danger');
    } finally {
      e.target.value = '';
    }
  });

  const renderEditableGrid = () => {
    const area = panel.querySelector('#paste-grid-area');
    if (pasteGridRows.length === 0) {
      area.innerHTML = '';
      return;
    }

    area.innerHTML = `
      <div class="btn-row" style="justify-content:space-between; margin-bottom:10px;">
        <span class="badge badge-primary">${pasteGridRows.length} ${escapeHtml(t('gridRowsCount'))}</span>
        <div class="btn-row">
          <button type="button" class="btn btn-danger btn-sm" id="btn-clear-grid">${escapeHtml(t('clearGridBtn'))}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-save-grid">💾 ${escapeHtml(t('saveGridBtn'))}</button>
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table grid-edit-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${escapeHtml(t('stName'))}*</th>
              <th>${escapeHtml(t('stStd'))}*</th>
              <th>${escapeHtml(t('stDiv'))}</th>
              <th>${escapeHtml(t('stRollOrGr'))}</th>
              <th>${escapeHtml(t('stGender'))}</th>
              <th>${escapeHtml(t('stDob'))}</th>
              <th>${escapeHtml(t('stParentMobile'))}</th>
              <th>${escapeHtml(t('stBloodGroup'))}</th>
              <th>${escapeHtml(t('stMedicalNote'))}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${pasteGridRows.map((row, idx) => `
              <tr data-row-idx="${idx}">
                <td style="text-align:center; color:#76869B;">${idx + 1}</td>
                <td><input class="grid-input" data-field="name" value="${escapeHtml(row.name)}" style="min-width:165px;" /></td>
                <td><input class="grid-input" data-field="std" value="${escapeHtml(row.std)}" style="width:58px;" /></td>
                <td><input class="grid-input" data-field="div" value="${escapeHtml(row.div)}" style="width:52px;" /></td>
                <td><input class="grid-input" data-field="rollOrGr" value="${escapeHtml(row.rollOrGr)}" style="width:76px;" /></td>
                <td>
                  <select class="grid-input" data-field="gender" style="width:82px;">
                    <option value="M" ${row.gender !== 'F' ? 'selected' : ''}>${escapeHtml(t('boyShort'))}</option>
                    <option value="F" ${row.gender === 'F' ? 'selected' : ''}>${escapeHtml(t('girlShort'))}</option>
                  </select>
                </td>
                <td><input class="grid-input" type="date" data-field="dob" value="${escapeHtml(row.dob)}" style="width:132px;" /></td>
                <td><input class="grid-input" type="tel" maxlength="10" data-field="parentMobile" value="${escapeHtml(row.parentMobile)}" style="width:112px;" /></td>
                <td><input class="grid-input" data-field="bloodGroup" value="${escapeHtml(row.bloodGroup)}" style="width:58px;" /></td>
                <td><input class="grid-input" data-field="medicalNote" value="${escapeHtml(row.medicalNote)}" style="min-width:120px;" /></td>
                <td><button type="button" class="icon-btn" style="height:30px; min-width:30px;" data-rm-row="${idx}">✕</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    area.querySelectorAll('.grid-input').forEach((inp) => {
      const sync = () => {
        const idx = Number(inp.closest('tr').dataset.rowIdx);
        if (pasteGridRows[idx]) pasteGridRows[idx][inp.dataset.field] = inp.value;
      };
      inp.addEventListener('input', sync);
      inp.addEventListener('change', sync);
    });

    area.querySelectorAll('[data-rm-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pasteGridRows.splice(Number(btn.dataset.rmRow), 1);
        renderEditableGrid();
      });
    });

    area.querySelector('#btn-clear-grid').addEventListener('click', () => {
      pasteGridRows = [];
      renderEditableGrid();
    });

    area.querySelector('#btn-save-grid').addEventListener('click', async () => {
      const valid = pasteGridRows.filter((r) => String(r.name || '').trim() !== '');
      if (valid.length === 0) {
        showToast(t('importEmptyErr'), 'warning');
        return;
      }
      const { added, updated } = await saveBatchStudents(valid, 'update');
      pasteGridRows = [];
      panel.querySelector('#paste-raw-box').value = '';
      showToast(`${added + updated} ${t('importDoneMsg')} (+${added}, ↻${updated})`, 'success', 3800);
      setRosterSubTab('list');
    });
  };

  panel.querySelector('#btn-parse-paste').addEventListener('click', () => {
    const raw = panel.querySelector('#paste-raw-box').value;
    const rows = parseDelimitedText(raw);
    if (rows.length === 0) {
      showToast(t('importEmptyErr'), 'warning');
      return;
    }
    const skipHdr = panel.querySelector('#paste-skip-hdr').checked;
    let startIdx = 0;
    if (skipHdr && rows.length > 1) {
      const firstJoined = rows[0].join(' ').toLowerCase();
      if (firstJoined.includes('name') || firstJoined.includes('નામ') || firstJoined.includes('std') || firstJoined.includes('ધોરણ')) {
        startIdx = 1;
      }
    }
    const parsed = rows.slice(startIdx).map((r) => ({
      name: r[0] || '',
      std: normalizeStd(r[1] || lastEnteredStd || ''),
      div: (r[2] || '').toUpperCase(),
      rollOrGr: r[3] || '',
      gender: normalizeGender(r[4] || 'M'),
      dob: parseFlexibleDate(r[5] || ''),
      parentMobile: cleanMobile(r[6] || ''),
      bloodGroup: normalizeBloodGroup(r[7] || ''),
      medicalNote: r[8] || ''
    }));
    pasteGridRows = [...pasteGridRows, ...parsed];
    renderEditableGrid();
  });

  panel.querySelector('#btn-add-blank-rows').addEventListener('click', () => {
    for (let i = 0; i < 5; i++) {
      pasteGridRows.push({
        name: '',
        std: lastEnteredStd || '9',
        div: lastEnteredDiv || 'A',
        rollOrGr: '',
        gender: 'M',
        dob: '',
        parentMobile: '',
        bloodGroup: '',
        medicalNote: ''
      });
    }
    renderEditableGrid();
  });

  renderEditableGrid();
}

/* ==================== 3. BULK PHOTO UPLOAD & ROLL/GR MATCHER TAB ==================== */
function matchFileToStudent(filename, pool) {
  const base = filename.replace(/\.[^.]+$/, '').trim();
  const lower = base.toLowerCase();

  // 1. Exact rollOrGr match
  let found = pool.find((s) => String(s.rollOrGr || '').trim().toLowerCase() === lower);
  if (found) return found;

  // 2. Leading or embedded numeric token (e.g., GR_102.jpg, 102_raj.png, 005.jpeg)
  const nums = base.match(/\d+/g) || [];
  for (const num of nums) {
    const trimmedNum = String(Number(num));
    found = pool.find((s) => {
      const r = String(s.rollOrGr || '').trim();
      return r === num || r === trimmedNum || (r.match(/^\d+$/) && String(Number(r)) === trimmedNum);
    });
    if (found) return found;
  }

  // 3. Exact name match
  found = pool.find((s) => String(s.name || '').trim().toLowerCase() === lower);
  return found || null;
}

function renderBulkPhotosTab(panel) {
  const stds = getUniqueStds();
  const missingPhotos = state.students.filter((s) => !s.photoDataUrl);
  const matchedCnt = bulkMatches.filter((m) => Boolean(m.studentId)).length;
  const unmatchedCnt = bulkMatches.length - matchedCnt;

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('bulkPhotoTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('bulkPhotoSub'))}</p>
        </div>
      </div>

      <div class="form-grid" style="margin-bottom:14px;">
        <div class="form-group">
          <label class="form-label" for="bp-std">${escapeHtml(t('bulkFilterStd'))}</label>
          <select id="bp-std" class="select">
            <option value="">${escapeHtml(t('allStds'))}</option>
            ${stds.map((s) => `<option value="${escapeHtml(s)}" ${uiFilter.bulkPhotoStd === s ? 'selected' : ''}>${escapeHtml(t('stStd'))} ${escapeHtml(s)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group" style="justify-content:flex-end;">
          <label class="btn btn-primary" style="cursor:pointer;">
            📷 ${escapeHtml(t('selectBulkPhotosBtn'))}
            <input type="file" id="bp-files" accept="image/*" multiple class="hidden" />
          </label>
        </div>
      </div>

      ${bulkMatches.length > 0 ? `
        <div class="btn-row" style="justify-content:space-between; margin-bottom:12px;">
          <div class="btn-row">
            <span class="badge badge-success">${escapeHtml(t('matchedCountLabel'))}: ${matchedCnt}</span>
            <span class="badge ${unmatchedCnt > 0 ? 'badge-warning' : 'badge-neutral'}">${escapeHtml(t('unmatchedCountLabel'))}: ${unmatchedCnt}</span>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" id="bp-clear">${escapeHtml(t('clearGridBtn'))}</button>
            <button type="button" class="btn btn-primary btn-sm" id="bp-save-all" ${matchedCnt === 0 ? 'disabled' : ''}>💾 ${escapeHtml(t('saveMatchedPhotosBtn'))} (${matchedCnt})</button>
          </div>
        </div>

        <div class="hidden" id="bp-progress-wrap" style="margin-bottom:12px;">
          <div class="meter-track"><div class="meter-fill" id="bp-progress-fill" style="width:0%;"></div></div>
        </div>

        <div class="item-list">
          ${bulkMatches.map((m, idx) => `
            <div class="list-card" style="align-items:center;">
              <div class="student-card-left">
                <div class="photo-preview-box" style="width:48px; height:48px; border-radius:10px;">
                  <img src="${m.thumbUrl}" alt="" />
                </div>
                <div>
                  <div style="font-weight:700; font-size:14px;">${escapeHtml(m.file.name)}</div>
                  <div class="form-hint">${formatBytes(m.file.size)}</div>
                </div>
              </div>
              <div style="flex:1; min-width:210px; max-width:340px;">
                <select class="select" data-bm-idx="${idx}" style="min-height:38px;">
                  <option value="">${escapeHtml(t('selectStudentOpt'))}</option>
                  ${state.students.map((s) => `
                    <option value="${escapeHtml(s.id)}" ${m.studentId === s.id ? 'selected' : ''}>
                      ${escapeHtml(s.name)} (${escapeHtml(t('stStd'))} ${escapeHtml(s.std || '—')} · #${escapeHtml(s.rollOrGr || '—')})
                    </option>
                  `).join('')}
                </select>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHtml(t('missingPhotosListTitle'))} (${missingPhotos.length})</h3>
        </div>
      </div>
      ${state.students.length === 0 ? `
        <div class="empty-state"><p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noStudentsTitle'))}</p></div>
      ` : missingPhotos.length === 0 ? `
        <div class="alert alert-success" style="margin:0;">✅ ${escapeHtml(t('allPhotosDoneMsg'))}</div>
      ` : `
        <div class="item-list">
          ${missingPhotos.slice(0, 40).map((s) => `
            <div class="list-card" style="align-items:center; padding:11px 14px;">
              <div>
                <strong>${escapeHtml(s.name)}</strong>
                <span class="badge badge-primary" style="margin-left:6px;">${escapeHtml(t('stStd'))} ${escapeHtml(s.std || '—')}${s.div ? `-${escapeHtml(s.div)}` : ''}</span>
                ${s.rollOrGr ? `<span class="badge badge-neutral">#${escapeHtml(s.rollOrGr)}</span>` : ''}
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-one-photo="${escapeHtml(s.id)}">📷 ${escapeHtml(t('uploadOnePhoto'))}</button>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#bp-std').addEventListener('change', (e) => {
    uiFilter.bulkPhotoStd = e.target.value;
  });

  panel.querySelector('#bp-files').addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const pool = uiFilter.bulkPhotoStd
      ? state.students.filter((s) => s.std === uiFilter.bulkPhotoStd)
      : state.students;

    // Revoke previous previews
    bulkMatches.forEach((m) => m.thumbUrl && URL.revokeObjectURL(m.thumbUrl));
    bulkMatches = files.map((file) => {
      const matched = matchFileToStudent(file.name, pool);
      return {
        file,
        thumbUrl: URL.createObjectURL(file),
        studentId: matched ? matched.id : ''
      };
    });
    e.target.value = '';
    renderBulkPhotosTab(panel);
  });

  panel.querySelectorAll('[data-bm-idx]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const idx = Number(sel.dataset.bmIdx);
      if (bulkMatches[idx]) bulkMatches[idx].studentId = sel.value;
      renderBulkPhotosTab(panel);
    });
  });

  panel.querySelector('#bp-clear')?.addEventListener('click', () => {
    bulkMatches.forEach((m) => m.thumbUrl && URL.revokeObjectURL(m.thumbUrl));
    bulkMatches = [];
    renderBulkPhotosTab(panel);
  });

  panel.querySelector('#bp-save-all')?.addEventListener('click', async () => {
    const toSave = bulkMatches.filter((m) => Boolean(m.studentId));
    if (!toSave.length) return;

    const progWrap = panel.querySelector('#bp-progress-wrap');
    const progFill = panel.querySelector('#bp-progress-fill');
    progWrap.classList.remove('hidden');

    let done = 0;
    for (const item of toSave) {
      const st = state.students.find((x) => x.id === item.studentId);
      if (st) {
        try {
          const { dataUrl } = await compressStudentPhotoFile(item.file, { size: 240, quality: 0.78 });
          await dbPut('students', { ...st, photoDataUrl: dataUrl, updatedAt: new Date().toISOString() });
        } catch (err) {
          console.warn('Skipped photo:', item.file.name, err);
        }
      }
      done++;
      progFill.style.width = `${Math.round((done / toSave.length) * 100)}%`;
    }

    bulkMatches.forEach((m) => m.thumbUrl && URL.revokeObjectURL(m.thumbUrl));
    bulkMatches = [];
    await refreshStudents();
    showToast(`${done} ${t('bulkPhotosSaved')}`, 'success');
  });

  panel.querySelectorAll('[data-one-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = state.students.find((x) => x.id === btn.dataset.onePhoto);
      if (st) openQuickPhotoModal(st);
    });
  });
}

/* ==================== 4. PER-TRIP SELECTION, CONSENT & FEE TRACKER TAB ==================== */
function openQuickTripCreateModal() {
  const now = new Date();
  const y = now.getFullYear();
  const acYear = now.getMonth() >= 5 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`;
  const todayIso = now.toISOString().slice(0, 10);

  openModal({
    title: t('quickCreateTripBtn'),
    bodyHtml: `
      <form id="qt-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="qt-title">${escapeHtml(t('tripNameLabel'))} <span class="req">*</span></label>
          <input id="qt-title" class="input" type="text" placeholder="${escapeHtml(t('tripNamePh'))}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="qt-year">${escapeHtml(t('tripYearLabel'))}</label>
          <input id="qt-year" class="input" type="text" value="${escapeHtml(acYear)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="qt-fee">${escapeHtml(t('tripDefaultFeeLabel'))}</label>
          <input id="qt-fee" class="input" type="number" min="0" step="10" value="0" />
        </div>
        <div class="form-group">
          <label class="form-label" for="qt-start">${escapeHtml(t('tripStartLabel'))}</label>
          <input id="qt-start" class="input" type="date" value="${todayIso}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="qt-end">${escapeHtml(t('tripEndLabel'))}</label>
          <input id="qt-end" class="input" type="date" value="${todayIso}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="qt-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="qt-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#qt-cancel').addEventListener('click', close);
      host.querySelector('#qt-save').addEventListener('click', async () => {
        const title = host.querySelector('#qt-title').value.trim();
        if (!title) {
          showToast(t('reqFieldsError'), 'warning');
          host.querySelector('#qt-title').focus();
          return;
        }
        const startDate = host.querySelector('#qt-start').value;
        const endDate = host.querySelector('#qt-end').value || startDate;
        const defaultFee = Math.max(0, Number(host.querySelector('#qt-fee').value) || 0);
        const id = uid('trp');

        await dbPut('trips', {
          id,
          title,
          academicYear: host.querySelector('#qt-year').value.trim() || acYear,
          type: endDate > startDate ? 'overnight' : 'one-day',
          startDate,
          endDate,
          gatherTime: '06:00',
          departTime: '06:30',
          returnTime: '20:00',
          defaultFee,
          venues: [],
          itemsToCarry: [
            'શાળાનો ગણવેશ અને બૂટ',
            'પાણીની બોટલ અને નાસ્તાનો ડબ્બો',
            'શાળા પ્રવાસ ઓળખપત્ર (ID Card)',
            'જરૂરી વ્યક્તિગત દવા (જો હોય તો)'
          ],
          status: 'planning',
          routeStops: [],
          duties: [],
          busIds: [],
          seatAssignments: {},
          seatingLocked: false,
          packetConfig: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

        await refreshTrips();
        await setActiveTrip(id);
        close();
        showToast(t('tripCreatedOk'), 'success');
      });
      host.querySelector('#qt-title').focus();
    }
  });
}

function getParticipantMap() {
  const map = new Map();
  for (const p of state.tripParticipants) {
    map.set(p.studentId, p);
  }
  return map;
}

async function upsertParticipant(trip, studentId, patch) {
  const existing = state.tripParticipants.find((p) => p.studentId === studentId);
  const record = {
    tripId: trip.id,
    studentId,
    attending: false,
    consentReceived: false,
    consentDate: '',
    parentIdReceived: false,
    feeRequired: Number(trip.defaultFee) || 0,
    feePaid: 0,
    feeMode: 'cash',
    feeDate: '',
    idPrinted: false,
    busId: '',
    seatNo: '',
    buddyId: '',
    ...(existing || {}),
    ...patch,
    updatedAt: new Date().toISOString()
  };
  await dbPut('tripParticipants', record);
  const idx = state.tripParticipants.findIndex((p) => p.studentId === studentId);
  if (idx >= 0) state.tripParticipants[idx] = record;
  else state.tripParticipants.push(record);
  return record;
}

function openFeeRecordModal(trip, st, p, onSaved) {
  const defaultReq = p?.feeRequired ?? (Number(trip.defaultFee) || 0);
  const currentPaid = Number(p?.feePaid) || 0;
  const todayIso = new Date().toISOString().slice(0, 10);

  openModal({
    title: `${t('feeModalTitle')} — ${st.name}`,
    bodyHtml: `
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label" for="fm-req">${escapeHtml(t('feeRequiredLabel'))}</label>
          <input id="fm-req" class="input" type="number" min="0" step="10" value="${defaultReq}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="fm-paid">${escapeHtml(t('feePaidAmountLabel'))}</label>
          <input id="fm-paid" class="input" type="number" min="0" step="10" value="${currentPaid || defaultReq}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="fm-mode">${escapeHtml(t('feeModeLabel'))}</label>
          <select id="fm-mode" class="select">
            <option value="cash" ${(p?.feeMode || 'cash') === 'cash' ? 'selected' : ''}>${escapeHtml(t('feeModeCash'))}</option>
            <option value="upi" ${p?.feeMode === 'upi' ? 'selected' : ''}>${escapeHtml(t('feeModeUpi'))}</option>
            <option value="other" ${p?.feeMode === 'other' ? 'selected' : ''}>${escapeHtml(t('feeModeOther'))}</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="fm-date">${escapeHtml(t('feeDateLabel'))}</label>
          <input id="fm-date" class="input" type="date" value="${escapeHtml(p?.feeDate || todayIso)}" />
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="fm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="fm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#fm-cancel').addEventListener('click', close);
      host.querySelector('#fm-save').addEventListener('click', async () => {
        const feeRequired = Math.max(0, Number(host.querySelector('#fm-req').value) || 0);
        const feePaid = Math.max(0, Number(host.querySelector('#fm-paid').value) || 0);
        const feeMode = host.querySelector('#fm-mode').value;
        const feeDate = host.querySelector('#fm-date').value;
        await upsertParticipant(trip, st.id, {
          attending: true,
          feeRequired,
          feePaid,
          feeMode,
          feeDate: feePaid > 0 ? feeDate : ''
        });
        close();
        showToast(t('savedOk'), 'success');
        onSaved();
      });
    }
  });
}

function renderTripTrackerTab(panel) {
  const trip = getActiveTrip();
  const stds = getUniqueStds();

  if (!trip) {
    panel.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:36px; margin-bottom:8px;">🗺️</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary" id="btn-first-trip">${escapeHtml(t('quickCreateTripBtn'))}</button>
        </div>
      </div>
    `;
    panel.querySelector('#btn-first-trip').addEventListener('click', openQuickTripCreateModal);
    return;
  }

  const pMap = getParticipantMap();
  const attendingStudents = state.students.filter((s) => pMap.get(s.id)?.attending);
  const subTripBtn = document.querySelector('[data-rsub="trip"]');
  if (subTripBtn) subTripBtn.textContent = `✅ ${t('rsub_trip')} (${attendingStudents.length})`;
  const attBoys = attendingStudents.filter((s) => s.gender !== 'F').length;
  const attGirls = attendingStudents.filter((s) => s.gender === 'F').length;
  const consentCnt = attendingStudents.filter((s) => pMap.get(s.id)?.consentReceived).length;
  const pendingConsentCnt = attendingStudents.length - consentCnt;
  const idPrintedCnt = attendingStudents.filter((s) => pMap.get(s.id)?.idPrinted).length;
  const totalFeeCollected = attendingStudents.reduce((acc, s) => acc + (Number(pMap.get(s.id)?.feePaid) || 0), 0);

  const getTripFilteredList = () => {
    const q = uiFilter.tripSearch.trim().toLowerCase();
    return state.students.filter((st) => {
      if (uiFilter.tripStd && st.std !== uiFilter.tripStd) return false;
      const p = pMap.get(st.id);
      if (uiFilter.tripMode === 'attending' && !p?.attending) return false;
      if (uiFilter.tripMode === 'pending_consent' && !(p?.attending && !p?.consentReceived)) return false;
      if (uiFilter.tripMode === 'pending_fee') {
        const req = p?.feeRequired ?? (Number(trip.defaultFee) || 0);
        if (!(p?.attending && (Number(p?.feePaid) || 0) < Math.max(1, req))) return false;
      }
      if (q) {
        const hay = `${st.name || ''} ${st.rollOrGr || ''} ${st.parentMobile || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('tripBarTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(formatDateIN(trip.startDate))}${trip.defaultFee ? ` · ${escapeHtml(t('toggleFee'))}: ${formatINR(trip.defaultFee)}` : ''}</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-qt-new">${escapeHtml(t('quickCreateTripBtn'))}</button>
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label" for="tt-trip-sel">${escapeHtml(t('tripSelectLabel'))}</label>
        <select id="tt-trip-sel" class="select">
          ${state.trips.map((tr) => `
            <option value="${escapeHtml(tr.id)}" ${tr.id === trip.id ? 'selected' : ''}>
              ${escapeHtml(tr.title)} (${escapeHtml(formatDateIN(tr.startDate))})
            </option>
          `).join('')}
        </select>
      </div>

      <div class="grid-4" style="margin-bottom:14px;">
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('attendingLabel'))}</div>
          <div class="stat-value" style="font-size:21px;">${attendingStudents.length}</div>
          <div class="stat-meta">${escapeHtml(t('boyShort'))}: ${attBoys} · ${escapeHtml(t('girlShort'))}: ${attGirls}</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('consentLabel'))}</div>
          <div class="stat-value" style="font-size:21px; color:${pendingConsentCnt > 0 ? '#B45309' : '#15803D'};">${consentCnt}/${attendingStudents.length}</div>
          <div class="stat-meta">${attendingStudents.length ? Math.round((consentCnt / attendingStudents.length) * 100) : 0}%</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('feeCollectedLabel'))}</div>
          <div class="stat-value" style="font-size:21px;">${escapeHtml(formatINR(totalFeeCollected))}</div>
          <div class="stat-meta">${escapeHtml(t('toggleFee'))}</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('idPrintedLabel'))}</div>
          <div class="stat-value" style="font-size:21px;">${idPrintedCnt}/${attendingStudents.length}</div>
          <div class="stat-meta">ID Cards</div>
        </div>
      </div>

      ${pendingConsentCnt > 0 ? `
        <div class="alert alert-warning">
          <span>⚠️ <strong>${escapeHtml(t('consentWarnTitle'))}:</strong> ${pendingConsentCnt} — ${escapeHtml(t('consentWarnMsg'))}</span>
        </div>
      ` : ''}

      ${attendingStudents.length > 0 ? (() => {
        const ageInfo = summarizeAgeBrackets(attendingStudents, trip.startDate);
        const staffCnt = new Set((trip.duties || []).map((d) => d.teacherId).filter(Boolean)).size;
        return `
          <div style="border:1.5px solid #B4C8E0; background:#F4F8FD; border-radius:12px; padding:14px; margin-bottom:14px;">
            <div class="card-header" style="margin-bottom:8px;">
              <div>
                <h3 class="card-title" style="font-size:15px;">🎫 ${escapeHtml(t('ticketCounterTitle'))}</h3>
                <p class="card-subtitle" style="font-size:12.5px;">${escapeHtml(t('ticketCounterSub'))} (${escapeHtml(formatDateIN(trip.startDate))})</p>
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-primary btn-sm" id="btn-ticket-pdf">📄 ${escapeHtml(t('downloadTicketPdfBtn'))}</button>
                <button type="button" class="btn btn-secondary btn-sm" id="btn-ticket-xlsx">📊 ${escapeHtml(t('downloadTicketExcelBtn'))}</button>
              </div>
            </div>

            <div class="btn-row" style="margin-bottom:8px;">
              ${ageInfo.slabs.below5.total > 0 ? `<span class="badge badge-accent">${escapeHtml(t('slabBelow5'))}: <strong>${ageInfo.slabs.below5.total}</strong></span>` : ''}
              <span class="badge badge-primary">${escapeHtml(t('slab5to12'))}: <strong>${ageInfo.slabs.age5to12.total}</strong> (${escapeHtml(t('boyShort'))} ${ageInfo.slabs.age5to12.boys}, ${escapeHtml(t('girlShort'))} ${ageInfo.slabs.age5to12.girls})</span>
              <span class="badge badge-primary">${escapeHtml(t('slab13to15'))}: <strong>${ageInfo.slabs.age13to15.total}</strong> (${escapeHtml(t('boyShort'))} ${ageInfo.slabs.age13to15.boys}, ${escapeHtml(t('girlShort'))} ${ageInfo.slabs.age13to15.girls})</span>
              <span class="badge badge-primary">${escapeHtml(t('slabAbove15'))}: <strong>${ageInfo.slabs.above15.total}</strong> (${escapeHtml(t('boyShort'))} ${ageInfo.slabs.above15.boys}, ${escapeHtml(t('girlShort'))} ${ageInfo.slabs.above15.girls})</span>
              <span class="badge badge-success">${escapeHtml(t('slabStaff'))}: <strong>${staffCnt}</strong></span>
            </div>

            ${ageInfo.byExactAge.length > 0 ? `
              <div class="btn-row" style="margin-bottom:${ageInfo.missingDobStudents.length > 0 ? '8px' : '0'};">
                ${ageInfo.byExactAge.map((row) => `
                  <span class="badge badge-neutral">${row.age} ${escapeHtml(t('ageYearsShort'))}: <strong>${row.total}</strong> (${escapeHtml(t('boyShort'))} ${row.boys}, ${escapeHtml(t('girlShort'))} ${row.girls})</span>
                `).join('')}
              </div>
            ` : ''}

            ${ageInfo.missingDobStudents.length > 0 ? `
              <div style="font-size:12px; color:#B45309; font-weight:600;">
                ⚠️ ${ageInfo.missingDobStudents.length} ${escapeHtml(t('missingDobWarn'))}
              </div>
            ` : ''}
          </div>
        `;
      })() : ''}

      ${state.students.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noStudentsTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noStudentsDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-tt-add-st">+ ${escapeHtml(t('addStudent'))}</button>
        </div>
      ` : `
        <div class="filter-bar" style="margin-bottom:10px;">
          <input type="search" class="input" id="tt-search" value="${escapeHtml(uiFilter.tripSearch)}" placeholder="${escapeHtml(t('searchStudentsPh'))}" />
          <select class="select" id="tt-std">
            <option value="">${escapeHtml(t('allStds'))}</option>
            ${stds.map((s) => `<option value="${escapeHtml(s)}" ${uiFilter.tripStd === s ? 'selected' : ''}>${escapeHtml(t('stStd'))} ${escapeHtml(s)}</option>`).join('')}
          </select>
          <select class="select" id="tt-mode">
            <option value="all" ${uiFilter.tripMode === 'all' ? 'selected' : ''}>${escapeHtml(t('filterAll'))}</option>
            <option value="attending" ${uiFilter.tripMode === 'attending' ? 'selected' : ''}>${escapeHtml(t('filterAttending'))}</option>
            <option value="pending_consent" ${uiFilter.tripMode === 'pending_consent' ? 'selected' : ''}>${escapeHtml(t('filterPendingConsent'))}</option>
            <option value="pending_fee" ${uiFilter.tripMode === 'pending_fee' ? 'selected' : ''}>${escapeHtml(t('filterPendingFee'))}</option>
          </select>
        </div>

        <div class="btn-row" style="margin-bottom:14px;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-tick-all">☑ ${escapeHtml(t('tickAllFiltered'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-untick-all">☐ ${escapeHtml(t('untickAllFiltered'))}</button>
        </div>

        <div id="tt-list-body"></div>
      `}
    </div>
  `;

  panel.querySelector('#btn-qt-new').addEventListener('click', openQuickTripCreateModal);
  panel.querySelector('#tt-trip-sel').addEventListener('change', (e) => setActiveTrip(e.target.value));
  panel.querySelector('#btn-tt-add-st')?.addEventListener('click', () => {
    setRosterSubTab('list');
    setTimeout(() => openStudentModal(), 40);
  });

  if (state.students.length === 0) return;

  const renderTrackerRows = () => {
    const list = getTripFilteredList();
    const box = panel.querySelector('#tt-list-body');
    if (list.length === 0) {
      box.innerHTML = `<div class="empty-state"><p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noMatchingStudents'))}</p></div>`;
      return;
    }

    box.innerHTML = `
      <div class="item-list">
        ${list.map((st) => {
          const p = pMap.get(st.id);
          const att = Boolean(p?.attending);
          const cons = Boolean(p?.consentReceived);
          const pidOk = Boolean(p?.parentIdReceived);
          const idp = Boolean(p?.idPrinted);
          const ageTrip = calculateAgeYears(st.dob, trip.startDate);
          const paid = Number(p?.feePaid) || 0;
          const req = p?.feeRequired ?? (Number(trip.defaultFee) || 0);
          const feeDone = paid > 0 && paid >= req;

          return `
            <div class="list-card tracker-card ${att ? 'is-attending' : ''}">
              <div class="student-card-left">
                ${renderStudentAvatar(st, false)}
                <div class="list-card-main">
                  <div class="list-card-title">
                    <span>${escapeHtml(st.name)}</span>
                    <span class="badge badge-primary">${escapeHtml(t('stStd'))} ${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</span>
                    ${st.rollOrGr ? `<span class="badge badge-neutral">#${escapeHtml(st.rollOrGr)}</span>` : ''}
                    <span class="badge ${st.gender === 'F' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(st.gender === 'F' ? t('girlShort') : t('boyShort'))}</span>
                  </div>
                  <div class="list-card-meta">
                    ${st.parentMobile ? `<span>📞 ${escapeHtml(st.parentMobile)}</span>` : ''}
                    ${ageTrip !== null ? `<span>🎂 ${ageTrip} ${escapeHtml(t('ageYearsShort'))}</span>` : ''}
                    ${st.medicalNote ? `<span class="medical-pill">⚠️ ${escapeHtml(st.medicalNote)}</span>` : ''}
                  </div>
                </div>
              </div>

              <div class="tracker-pills">
                <button type="button" class="pill-toggle ${att ? 'on-primary' : ''}" data-act="att" data-sid="${escapeHtml(st.id)}">
                  ${att ? '✓' : '+'} ${escapeHtml(t('toggleAttending'))}
                </button>
                ${att ? `
                  <button type="button" class="pill-toggle ${cons ? 'on-success' : 'on-warn'}" data-act="cons" data-sid="${escapeHtml(st.id)}">
                    ${cons ? '✓' : '!'} ${escapeHtml(t('toggleConsent'))}
                  </button>
                  <button type="button" class="pill-toggle ${pidOk ? 'on-success' : ''}" data-act="pid" data-sid="${escapeHtml(st.id)}">
                    ${pidOk ? '✓' : '○'} ${escapeHtml(t('toggleParentId'))}
                  </button>
                  <button type="button" class="pill-toggle ${feeDone ? 'on-success' : ''}" data-act="fee" data-sid="${escapeHtml(st.id)}">
                    ₹ ${paid > 0 ? formatINR(paid).replace('₹', '') : escapeHtml(t('feePendingTag'))}
                  </button>
                  <button type="button" class="pill-toggle ${idp ? 'on-accent' : ''}" data-act="idp" data-sid="${escapeHtml(st.id)}">
                    ${idp ? '✓' : '○'} ${escapeHtml(t('toggleId'))}
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    box.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.sid;
        const act = btn.dataset.act;
        const p = pMap.get(sid);
        const st = state.students.find((x) => x.id === sid);
        if (!st) return;

        if (act === 'att') {
          const nextAtt = !p?.attending;
          await upsertParticipant(trip, sid, { attending: nextAtt });
          if (nextAtt && st.medicalNote) {
            showToast(t('medicalTickCaution'), 'warning', 4500);
          }
          renderTripTrackerTab(panel);
        } else if (act === 'pid') {
          await upsertParticipant(trip, sid, { attending: true, parentIdReceived: !p?.parentIdReceived });
          renderTripTrackerTab(panel);
        } else if (act === 'cons') {
          const next = !p?.consentReceived;
          await upsertParticipant(trip, sid, {
            attending: true,
            consentReceived: next,
            consentDate: next ? new Date().toISOString().slice(0, 10) : ''
          });
          renderTripTrackerTab(panel);
        } else if (act === 'idp') {
          await upsertParticipant(trip, sid, { attending: true, idPrinted: !p?.idPrinted });
          renderTripTrackerTab(panel);
        } else if (act === 'fee') {
          openFeeRecordModal(trip, st, p, () => renderTripTrackerTab(panel));
        }
      });
    });
  };

  renderTrackerRows();

  panel.querySelector('#tt-search').addEventListener('input', (e) => {
    uiFilter.tripSearch = e.target.value;
    renderTrackerRows();
  });
  panel.querySelector('#tt-std').addEventListener('change', (e) => {
    uiFilter.tripStd = e.target.value;
    renderTrackerRows();
  });
  panel.querySelector('#tt-mode').addEventListener('change', (e) => {
    uiFilter.tripMode = e.target.value;
    renderTrackerRows();
  });

  panel.querySelector('#btn-ticket-pdf')?.addEventListener('click', () => {
    exportTicketCounterPdf(trip);
  });

  panel.querySelector('#btn-ticket-xlsx')?.addEventListener('click', () => {
    exportTicketCounterExcel(trip, attendingStudents);
  });

  panel.querySelector('#btn-tick-all').addEventListener('click', async () => {
    const list = getTripFilteredList();
    for (const st of list) {
      await upsertParticipant(trip, st.id, { attending: true });
    }
    showToast(`${list.length} ${t('attendingLabel')}`, 'success');
    renderTripTrackerTab(panel);
  });

  panel.querySelector('#btn-untick-all').addEventListener('click', async () => {
    const list = getTripFilteredList();
    for (const st of list) {
      await upsertParticipant(trip, st.id, { attending: false });
    }
    renderTripTrackerTab(panel);
  });
}

function exportTicketCounterExcel(trip, attendingStudents) {
  const ageInfo = summarizeAgeBrackets(attendingStudents, trip.startDate);
  const staffCnt = new Set((trip.duties || []).map((d) => d.teacherId).filter(Boolean)).size;

  const summaryRows = [
    ['ટિકિટ કાઉન્ટર — ઉંમર મુજબ વિદ્યાર્થી સારાંશ'],
    ['પ્રવાસ', trip.title || ''],
    ['પ્રવાસ તારીખ (ઉંમર ગણતરી તારીખ)', formatDateIN(trip.startDate)],
    [''],
    ['વય જૂથ (Ticket Slab)', 'કુમાર', 'કન્યા', 'કુલ'],
    ['૫ વર્ષથી નાના (< 5)', ageInfo.slabs.below5.boys, ageInfo.slabs.below5.girls, ageInfo.slabs.below5.total],
    ['૫ થી ૧૨ વર્ષ (5–12)', ageInfo.slabs.age5to12.boys, ageInfo.slabs.age5to12.girls, ageInfo.slabs.age5to12.total],
    ['૧૩ થી ૧૫ વર્ષ (13–15)', ageInfo.slabs.age13to15.boys, ageInfo.slabs.age13to15.girls, ageInfo.slabs.age13to15.total],
    ['૧૫ વર્ષથી મોટા (> 15)', ageInfo.slabs.above15.boys, ageInfo.slabs.above15.girls, ageInfo.slabs.above15.total],
    ['જન્મ તારીખ બાકી (DOB Missing)', ageInfo.slabs.unknown.boys, ageInfo.slabs.unknown.girls, ageInfo.slabs.unknown.total],
    ['કુલ વિદ્યાર્થીઓ', attendingStudents.filter((s) => s.gender !== 'F').length, attendingStudents.filter((s) => s.gender === 'F').length, attendingStudents.length],
    ['સાથે જનાર સ્ટાફ / પુખ્ત', '', '', staffCnt],
    [''],
    ['ચોક્કસ ઉંમર (વર્ષ)', 'કુમાર', 'કન્યા', 'કુલ'],
    ...ageInfo.byExactAge.map((r) => [`${r.age} વર્ષ`, r.boys, r.girls, r.total])
  ];

  const listRows = [
    ['ક્રમ', 'વિદ્યાર્થીનું નામ', 'કુમાર/કન્યા', 'ધોરણ', 'જી.આર. નંબર', 'જન્મ તારીખ', 'પ્રવાસ તારીખે ઉંમર (વર્ષ)'],
    ...ageInfo.enriched.map((item, idx) => [
      idx + 1,
      item.student.name || '',
      item.student.gender === 'F' ? 'કન્યા' : 'કુમાર',
      `${item.student.std || ''}${item.student.div ? `-${item.student.div}` : ''}`,
      item.student.rollOrGr || '',
      item.student.dob ? formatDateIN(item.student.dob) : '',
      item.age !== null ? item.age : ''
    ])
  ];

  const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 26) || 'ShalaPravas';
  if (window.XLSX) {
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(summaryRows), 'AgeSummary');
    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(listRows), 'TicketList');
    window.XLSX.writeFile(wb, `${safeTitle}_TicketAgeList.xlsx`);
    showToast(t('savedOk'), 'success');
    return;
  }

  const csv = '\uFEFF' + listRows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeTitle}_TicketAgeList.csv`);
  showToast(t('savedOk'), 'success');
}
