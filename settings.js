/* Shala Pravas PWA — Master Setup & Preferences Module */

import {
  setMeta,
  dbPut,
  dbDelete,
  dbGetAll,
  getStorageInfo,
  getStorageBreakdown,
  exportDatabaseJSON,
  analyzeBackupSmartMerge,
  importDatabaseJSON
} from './db.js';
import { state, loadInitialState, refreshMasterLists, setSettingsSubTab, emit } from './state.js';
import { cloudState, syncNow, pushAllLocalToCloud, logoutSchool, changeSchoolPassword } from './cloud.js';
import { t } from './i18n.js';
import {
  GUJARAT_DISTRICTS,
  SCHOOL_TYPES,
  escapeHtml,
  uid,
  cleanMobile,
  isValidMobile,
  formatBytes,
  formatDateIN,
  getDocExpiryStatus,
  summarizeVehicleDocs,
  compressImageToDataUrl,
  sha256Hex,
  downloadBlob,
  showToast,
  openModal,
  confirmDialog
} from './utils.js';

export const VEHICLE_PRESETS = [
  { id: 'cruiser-15', labelGu: 'ક્રૂઝર / ટેમ્પો ટ્રાવેલર (૧૨–૧૭ સીટ)', labelEn: 'Cruiser / Tempo Traveller (12–17)', defaultCap: 15 },
  { id: 'minibus-28', labelGu: 'મિની-બસ (૨૨–૩૨ સીટ)', labelEn: 'Mini-Bus (22–32)', defaultCap: 28 },
  { id: 'bus-2x2-40', labelGu: 'સ્ટાન્ડર્ડ 2x2 બસ (૩૬–૪૫ સીટ)', labelEn: 'Standard 2x2 Bus (36–45)', defaultCap: 40 },
  { id: 'bus-2x3-52', labelGu: 'સ્ટાન્ડર્ડ 2x3 બસ (૫૦–૫૬ સીટ)', labelEn: 'Standard 2x3 Bus (50–56)', defaultCap: 52 },
  { id: 'custom', labelGu: 'કસ્ટમ હરોળ (Custom Rows)', labelEn: 'Custom Rows Builder', defaultCap: 30 }
];

const DESIGNATION_SUGGESTIONS = [
  'આચાર્ય',
  'ઇન્ચાર્જ આચાર્ય',
  'મદદનીશ શિક્ષક',
  'શિક્ષણ સહાયક',
  'જ્ઞાન સહાયક',
  'મહિલા શિક્ષક',
  'કારકુન / સ્ટાફ'
];

export async function renderSettingsView(container) {
  const sub = state.settingsSubTab || 'school';

  container.innerHTML = `
    <div class="subtabs" role="tablist">
      <button type="button" class="subtab-btn ${sub === 'school' ? 'active' : ''}" data-sub="school">${escapeHtml(t('sub_school'))}</button>
      <button type="button" class="subtab-btn ${sub === 'teachers' ? 'active' : ''}" data-sub="teachers">${escapeHtml(t('sub_teachers'))} (${state.teachers.length})</button>
      <button type="button" class="subtab-btn ${sub === 'vehicles' ? 'active' : ''}" data-sub="vehicles">${escapeHtml(t('sub_vehicles'))} (${state.vehicles.length})</button>
      <button type="button" class="subtab-btn ${sub === 'prefs' ? 'active' : ''}" data-sub="prefs">${escapeHtml(t('sub_prefs'))}</button>
    </div>
    <div id="settings-panel"></div>
  `;

  container.querySelectorAll('.subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSettingsSubTab(btn.dataset.sub);
    });
  });

  const panel = container.querySelector('#settings-panel');
  if (sub === 'school') renderSchoolTab(panel);
  else if (sub === 'teachers') renderTeachersTab(panel);
  else if (sub === 'vehicles') renderVehiclesTab(panel);
  else await renderPrefsTab(panel);
}

/* ==================== 1. SCHOOL LETTERHEAD TAB ==================== */
function renderSchoolTab(panel) {
  const sp = state.meta.schoolProfile;
  const formalSerif = state.meta.formalFont === 'Noto Serif Gujarati';

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('schoolCardTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('schoolCardSub'))}</p>
        </div>
      </div>

      <form id="school-form" novalidate>
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="sp-name">${escapeHtml(t('schoolName'))} <span class="req">*</span></label>
            <input id="sp-name" class="input" type="text" value="${escapeHtml(sp.name)}" placeholder="${escapeHtml(t('schoolNamePh'))}" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-dise">${escapeHtml(t('diseCode'))}</label>
            <input id="sp-dise" class="input" type="text" inputmode="numeric" maxlength="11" value="${escapeHtml(sp.dise)}" placeholder="${escapeHtml(t('disePh'))}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-type">${escapeHtml(t('schoolTypeLabel'))}</label>
            <input id="sp-type" class="input" list="school-type-list" type="text" value="${escapeHtml(sp.schoolType || 'સરકારી માધ્યમિક શાળા')}" placeholder="${escapeHtml(t('schoolTypePh'))}" />
            <datalist id="school-type-list">
              ${SCHOOL_TYPES.map((st) => `<option value="${escapeHtml(st)}"></option>`).join('')}
            </datalist>
          </div>

          <div class="form-group full">
            <label class="form-label" for="sp-principal">${escapeHtml(t('principalName'))}</label>
            <input id="sp-principal" class="input" type="text" value="${escapeHtml(sp.principalName)}" />
          </div>

          <div class="form-group full">
            <label class="form-label" for="sp-address">${escapeHtml(t('schoolAddress'))}</label>
            <input id="sp-address" class="input" type="text" value="${escapeHtml(sp.address)}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-taluka">${escapeHtml(t('schoolTaluka'))}</label>
            <input id="sp-taluka" class="input" type="text" value="${escapeHtml(sp.taluka)}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-district">${escapeHtml(t('schoolDistrict'))}</label>
            <input id="sp-district" class="input" list="guj-districts-list" type="text" value="${escapeHtml(sp.district)}" />
            <datalist id="guj-districts-list">
              ${GUJARAT_DISTRICTS.map((d) => `<option value="${escapeHtml(d)}"></option>`).join('')}
            </datalist>
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-phone">${escapeHtml(t('schoolPhone'))}</label>
            <input id="sp-phone" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(sp.phone)}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="sp-email">${escapeHtml(t('schoolEmail'))}</label>
            <input id="sp-email" class="input" type="email" value="${escapeHtml(sp.email)}" />
          </div>

          <div class="form-group full">
            <label class="form-label">${escapeHtml(t('schoolLogo'))}</label>
            <div class="logo-uploader">
              <div class="logo-thumb" id="sp-logo-thumb">
                ${sp.logoDataUrl ? `<img src="${sp.logoDataUrl}" alt="School Logo" />` : `<span>${escapeHtml(t('noLogo'))}</span>`}
              </div>
              <div class="btn-row">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  ${escapeHtml(t('uploadLogo'))}
                  <input type="file" id="sp-logo-input" accept="image/png,image/jpeg,image/webp" class="hidden" />
                </label>
                <button type="button" class="btn btn-danger btn-sm ${sp.logoDataUrl ? '' : 'hidden'}" id="sp-logo-remove">${escapeHtml(t('removeLogo'))}</button>
              </div>
            </div>
          </div>

          <div class="form-group full">
            <label class="switch-row">
              <div>
                <div class="form-label">${escapeHtml(t('preprintedLabel'))}</div>
                <div class="form-hint">${escapeHtml(t('preprintedHint'))}</div>
              </div>
              <input type="checkbox" id="sp-preprinted" ${sp.usePreprintedLetterhead ? 'checked' : ''} />
            </label>
          </div>

          <div class="form-group ${sp.usePreprintedLetterhead ? '' : 'hidden'}" id="sp-margin-wrap">
            <label class="form-label" for="sp-margin">${escapeHtml(t('topMarginMm'))}</label>
            <input id="sp-margin" class="input" type="number" min="10" max="80" value="${Number(sp.topMarginMm) || 35}" />
          </div>
        </div>

        <div class="btn-row" style="margin-top:18px;">
          <button type="submit" class="btn btn-primary">${escapeHtml(t('saveSchool'))}</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header" style="margin-bottom:8px;">
        <div>
          <h3 class="card-title">${escapeHtml(t('lhPreviewTitle'))}</h3>
        </div>
        <span class="badge badge-primary">${escapeHtml(state.meta.formalFont)}</span>
      </div>
      <div class="letterhead-preview ${formalSerif ? 'formal-serif' : ''}" id="lh-live-preview"></div>
    </div>
  `;

  let currentLogo = sp.logoDataUrl || '';

  const readFormDraft = () => ({
    name: panel.querySelector('#sp-name').value.trim(),
    dise: panel.querySelector('#sp-dise').value.replace(/\D/g, '').slice(0, 11),
    schoolType: panel.querySelector('#sp-type').value.trim() || 'સરકારી માધ્યમિક શાળા',
    principalName: panel.querySelector('#sp-principal').value.trim(),
    address: panel.querySelector('#sp-address').value.trim(),
    taluka: panel.querySelector('#sp-taluka').value.trim(),
    district: panel.querySelector('#sp-district').value.trim(),
    phone: cleanMobile(panel.querySelector('#sp-phone').value),
    email: panel.querySelector('#sp-email').value.trim(),
    logoDataUrl: currentLogo,
    usePreprintedLetterhead: panel.querySelector('#sp-preprinted').checked,
    topMarginMm: Math.min(80, Math.max(10, Number(panel.querySelector('#sp-margin').value) || 35))
  });

  const updatePreview = () => {
    const d = readFormDraft();
    const box = panel.querySelector('#lh-live-preview');
    const addrParts = [d.address, d.taluka ? `તા. ${d.taluka}` : '', d.district ? `જિ. ${d.district}` : ''].filter(Boolean);
    const metaParts = [d.dise ? `DISE: ${d.dise}` : '', d.phone ? `ફોન: ${d.phone}` : '', d.email || ''].filter(Boolean);

    if (d.usePreprintedLetterhead) {
      const pxHeight = Math.round(d.topMarginMm * 2.2);
      box.innerHTML = `
        <div class="lh-preprinted-space" style="height:${pxHeight}px;">
          ${escapeHtml(t('lhPreprintedNote'))} — ${d.topMarginMm} mm
        </div>
        <div style="font-size:13px; color:#526277; display:flex; justify-content:space-between;">
          <span>જા.નં. : ______</span>
          <span>તારીખ : __/__/____</span>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div class="lh-header-box">
          ${d.logoDataUrl ? `<img class="lh-logo" src="${d.logoDataUrl}" alt="Logo" />` : ''}
          <div class="lh-text">
            <div class="lh-school-name">${escapeHtml(d.name || t('lhSampleSchool'))}</div>
            ${addrParts.length ? `<div class="lh-meta">${escapeHtml(addrParts.join(', '))}</div>` : ''}
            ${metaParts.length ? `<div class="lh-meta">${escapeHtml(metaParts.join(' | '))}</div>` : ''}
          </div>
        </div>
        <div style="font-size:12.5px; color:#526277; display:flex; justify-content:space-between; margin-top:8px;">
          <span>જા.નં. : ______</span>
          <span>તારીખ : __/__/____</span>
        </div>
      `;
    }
  };

  updatePreview();

  panel.querySelector('#school-form').addEventListener('input', updatePreview);
  panel.querySelector('#sp-preprinted').addEventListener('change', (e) => {
    panel.querySelector('#sp-margin-wrap').classList.toggle('hidden', !e.target.checked);
    updatePreview();
  });

  panel.querySelector('#sp-logo-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      currentLogo = await compressImageToDataUrl(file, { maxWidth: 260, maxHeight: 260, mimeType: 'image/png' });
      panel.querySelector('#sp-logo-thumb').innerHTML = `<img src="${currentLogo}" alt="School Logo" />`;
      panel.querySelector('#sp-logo-remove').classList.remove('hidden');
      updatePreview();
    } catch {
      showToast('Logo image could not be processed.', 'danger');
    }
  });

  panel.querySelector('#sp-logo-remove').addEventListener('click', () => {
    currentLogo = '';
    panel.querySelector('#sp-logo-thumb').innerHTML = `<span>${escapeHtml(t('noLogo'))}</span>`;
    panel.querySelector('#sp-logo-remove').classList.add('hidden');
    panel.querySelector('#sp-logo-input').value = '';
    updatePreview();
  });

  panel.querySelector('#school-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const draft = readFormDraft();
    if (!draft.name) {
      showToast(t('reqFieldsError'), 'warning');
      panel.querySelector('#sp-name').focus();
      return;
    }
    if (draft.phone && !isValidMobile(draft.phone)) {
      showToast(t('mobileError'), 'warning');
      panel.querySelector('#sp-phone').focus();
      return;
    }
    await setMeta('schoolProfile', draft);
    await refreshMasterLists();
    showToast(t('savedOk'), 'success');
  });
}

/* ==================== 2. TEACHER MASTER LIST TAB ==================== */
function renderTeachersTab(panel) {
  const activeTeachers = state.teachers.filter((x) => x.active !== false);
  const maleCount = activeTeachers.filter((x) => x.gender === 'M').length;
  const femaleCount = activeTeachers.filter((x) => x.gender === 'F').length;

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('teachersTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('teachersSub'))}</p>
        </div>
        <button type="button" class="btn btn-primary" id="btn-add-teacher">+ ${escapeHtml(t('addTeacher'))}</button>
      </div>

      <div class="btn-row" style="margin-bottom:14px;">
        <span class="badge badge-primary">${escapeHtml(t('dashTeachers'))}: ${activeTeachers.length}</span>
        <span class="badge badge-neutral">${escapeHtml(t('maleShort'))}: ${maleCount}</span>
        <span class="badge badge-success">${escapeHtml(t('femaleShort'))}: ${femaleCount}</span>
      </div>

      ${state.teachers.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noTeachersTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTeachersDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-teacher-empty">+ ${escapeHtml(t('addTeacher'))}</button>
        </div>
      ` : `
        <div class="item-list">
          ${state.teachers.map((tr) => `
            <div class="list-card">
              <div class="list-card-main">
                <div class="list-card-title">
                  <span>${escapeHtml(tr.name)}</span>
                  <span class="badge ${tr.gender === 'F' ? 'badge-success' : 'badge-neutral'}">${escapeHtml(tr.gender === 'F' ? t('genderFemale') : t('genderMale'))}</span>
                  ${tr.active === false ? `<span class="badge badge-warning">${escapeHtml(t('inactiveBadge'))}</span>` : ''}
                </div>
                <div class="list-card-meta">
                  ${tr.designation ? `<span>${escapeHtml(tr.designation)}</span>` : ''}
                  ${tr.mobile ? `<span>📞 ${escapeHtml(tr.mobile)}</span>` : ''}
                </div>
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-teacher="${escapeHtml(tr.id)}">${escapeHtml(t('edit'))}</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-teacher="${escapeHtml(tr.id)}">${escapeHtml(t('delete'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#btn-add-teacher')?.addEventListener('click', () => openTeacherModal());
  panel.querySelector('#btn-add-teacher-empty')?.addEventListener('click', () => openTeacherModal());

  panel.querySelectorAll('[data-edit-teacher]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.teachers.find((x) => x.id === btn.dataset.editTeacher);
      if (item) openTeacherModal(item);
    });
  });

  panel.querySelectorAll('[data-del-teacher]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: t('delete'),
        message: t('confirmDelete'),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel')
      });
      if (!ok) return;
      await dbDelete('teachers', btn.dataset.delTeacher);
      await refreshMasterLists();
      showToast(t('deletedOk'), 'info');
    });
  });
}

export function openTeacherModal(existing = null) {
  const isEdit = Boolean(existing);
  const tr = existing || {
    id: uid('tch'),
    name: '',
    designation: 'મદદનીશ શિક્ષક',
    mobile: '',
    gender: 'M',
    active: true
  };

  openModal({
    title: isEdit ? t('editTeacher') : t('addTeacher'),
    bodyHtml: `
      <form id="teacher-modal-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="tm-name">${escapeHtml(t('teacherName'))} <span class="req">*</span></label>
          <input id="tm-name" class="input" type="text" value="${escapeHtml(tr.name)}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="tm-desig">${escapeHtml(t('teacherDesig'))}</label>
          <input id="tm-desig" class="input" list="desig-list" type="text" value="${escapeHtml(tr.designation)}" />
          <datalist id="desig-list">
            ${DESIGNATION_SUGGESTIONS.map((d) => `<option value="${escapeHtml(d)}"></option>`).join('')}
          </datalist>
        </div>
        <div class="form-group">
          <label class="form-label" for="tm-mobile">${escapeHtml(t('teacherMobile'))} <span class="req">*</span></label>
          <input id="tm-mobile" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(tr.mobile)}" required />
        </div>
        <div class="form-group full">
          <label class="form-label" for="tm-gender">${escapeHtml(t('teacherGender'))}</label>
          <select id="tm-gender" class="select">
            <option value="M" ${tr.gender === 'M' ? 'selected' : ''}>${escapeHtml(t('genderMale'))}</option>
            <option value="F" ${tr.gender === 'F' ? 'selected' : ''}>${escapeHtml(t('genderFemale'))}</option>
          </select>
        </div>
        <div class="form-group full">
          <label class="switch-row">
            <span class="form-label">${escapeHtml(t('teacherActive'))}</span>
            <input type="checkbox" id="tm-active" ${tr.active !== false ? 'checked' : ''} />
          </label>
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="tm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="tm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#tm-cancel').addEventListener('click', close);
      host.querySelector('#tm-save').addEventListener('click', async () => {
        const name = host.querySelector('#tm-name').value.trim();
        const designation = host.querySelector('#tm-desig').value.trim();
        const mobile = cleanMobile(host.querySelector('#tm-mobile').value);
        const gender = host.querySelector('#tm-gender').value === 'F' ? 'F' : 'M';
        const active = host.querySelector('#tm-active').checked;

        if (!name) {
          showToast(t('reqFieldsError'), 'warning');
          host.querySelector('#tm-name').focus();
          return;
        }
        if (!isValidMobile(mobile)) {
          showToast(t('mobileError'), 'warning');
          host.querySelector('#tm-mobile').focus();
          return;
        }

        await dbPut('teachers', {
          id: tr.id,
          name,
          designation,
          mobile,
          gender,
          active,
          updatedAt: new Date().toISOString()
        });
        close();
        await refreshMasterLists();
        showToast(t('savedOk'), 'success');
      });
    }
  });
}

/* ==================== 3. VEHICLES & DRIVER PROFILES TAB ==================== */
function renderDocPill(label, isoDate) {
  const { status } = getDocExpiryStatus(isoDate);
  const cls = status === 'expired'
    ? 'badge-danger'
    : status === 'soon'
      ? 'badge-warning'
      : status === 'valid'
        ? 'badge-success'
        : 'badge-neutral';
  const statusText = status === 'expired'
    ? t('docExpired')
    : status === 'soon'
      ? t('docSoon')
      : status === 'valid'
        ? formatDateIN(isoDate)
        : t('docMissing');

  return `<span class="badge ${cls}">${escapeHtml(label)}: ${escapeHtml(statusText)}</span>`;
}

function renderVehiclesTab(panel) {
  const lang = state.meta.uiLang || 'gu';

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('vehiclesTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('vehiclesSub'))}</p>
        </div>
        <button type="button" class="btn btn-primary" id="btn-add-vehicle">+ ${escapeHtml(t('addVehicle'))}</button>
      </div>

      ${state.vehicles.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noVehiclesTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noVehiclesDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-vehicle-empty">+ ${escapeHtml(t('addVehicle'))}</button>
        </div>
      ` : `
        <div class="item-list">
          ${state.vehicles.map((v) => {
            const preset = VEHICLE_PRESETS.find((p) => p.id === v.layoutPreset);
            const presetLabel = preset ? (lang === 'en' ? preset.labelEn : preset.labelGu) : v.layoutPreset;
            const summary = summarizeVehicleDocs(v.docs || {});
            const overallBadge = summary.expired > 0
              ? `<span class="badge badge-danger">${escapeHtml(t('docExpired'))}: ${summary.expired}</span>`
              : summary.soon > 0
                ? `<span class="badge badge-warning">${escapeHtml(t('docSoon'))}: ${summary.soon}</span>`
                : summary.valid > 0
                  ? `<span class="badge badge-success">${escapeHtml(t('docValid'))}</span>`
                  : '';

            return `
              <div class="list-card">
                <div class="list-card-main">
                  <div class="list-card-title">
                    <span>${escapeHtml(v.label)}</span>
                    <span class="badge badge-primary">${escapeHtml(v.regNo)}</span>
                    <span class="badge badge-neutral">${Number(v.capacity) || 0} Seats</span>
                    <span class="badge badge-neutral">${escapeHtml(
                      v.transportMode === 'govt-bus' ? t('modeGovtBus') :
                      v.transportMode === 'rail' ? t('modeRail') :
                      v.transportMode === 'air' ? t('modeAir') :
                      v.transportMode === 'water' ? t('modeWater') : t('modePrivateBus')
                    )}</span>
                    <span class="badge ${v.hasGps !== false ? 'badge-success' : 'badge-warning'}">${escapeHtml(v.hasGps !== false ? t('gpsBadgeOk') : t('gpsBadgeNo'))}</span>
                    <span class="badge ${v.hasFireSafety !== false ? 'badge-success' : 'badge-danger'}">${escapeHtml(v.hasFireSafety !== false ? t('fireBadgeOk') : t('fireBadgeNo'))}</span>
                    ${overallBadge}
                  </div>
                  <div class="list-card-meta">
                    ${v.operatorName ? `<span>${escapeHtml(v.operatorName)}</span>` : ''}
                    <span>${escapeHtml(presetLabel)}</span>
                    ${v.driverName ? `<span>Driver: ${escapeHtml(v.driverName)}${v.driverMobile ? ` (${escapeHtml(v.driverMobile)})` : ''}${v.driverBadgeNo ? ` · Badge: ${escapeHtml(v.driverBadgeNo)}` : ''}</span>` : ''}
                    ${v.helperName ? `<span>Helper: ${escapeHtml(v.helperName)}${v.helperMobile ? ` (${escapeHtml(v.helperMobile)})` : ''}</span>` : ''}
                  </div>
                  <div class="doc-pill-row">
                    ${renderDocPill(t('docRC'), v.docs?.rcExpiry)}
                    ${renderDocPill(t('docIns'), v.docs?.insExpiry)}
                    ${renderDocPill(t('docFit'), v.docs?.fitnessExpiry)}
                    ${renderDocPill(t('docPermit'), v.docs?.permitExpiry)}
                    ${renderDocPill(t('docPuc'), v.docs?.pucExpiry)}
                  </div>
                </div>
                <div class="btn-row">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-veh="${escapeHtml(v.id)}">${escapeHtml(t('edit'))}</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-veh="${escapeHtml(v.id)}">${escapeHtml(t('delete'))}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#btn-add-vehicle')?.addEventListener('click', () => openVehicleModal());
  panel.querySelector('#btn-add-vehicle-empty')?.addEventListener('click', () => openVehicleModal());

  panel.querySelectorAll('[data-edit-veh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.vehicles.find((x) => x.id === btn.dataset.editVeh);
      if (item) openVehicleModal(item);
    });
  });

  panel.querySelectorAll('[data-del-veh]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: t('delete'),
        message: t('confirmDelete'),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel')
      });
      if (!ok) return;
      await dbDelete('vehicles', btn.dataset.delVeh);
      await refreshMasterLists();
      showToast(t('deletedOk'), 'info');
    });
  });
}

export function openVehicleModal(existing = null) {
  const isEdit = Boolean(existing);
  const lang = state.meta.uiLang || 'gu';
  const v = existing || {
    id: uid('veh'),
    label: '',
    operatorName: '',
    regNo: '',
    layoutPreset: 'bus-2x3-52',
    customLayout: { leftCols: 2, rightCols: 2, rows: 8, rearBench: true },
    capacity: 52,
    transportMode: 'private-bus',
    driverName: '',
    driverMobile: '',
    driverLicenceNo: '',
    driverBadgeNo: '',
    helperName: '',
    helperMobile: '',
    hasGps: true,
    hasFireSafety: true,
    docs: { rcExpiry: '', insExpiry: '', fitnessExpiry: '', permitExpiry: '', pucExpiry: '' }
  };

  const cl = v.customLayout || { leftCols: 2, rightCols: 2, rows: 8, rearBench: true };

  openModal({
    title: isEdit ? t('editVehicle') : t('addVehicle'),
    bodyHtml: `
      <form id="veh-modal-form" class="form-grid" novalidate>
        <div class="form-group">
          <label class="form-label" for="vm-label">${escapeHtml(t('vehicleLabel'))} <span class="req">*</span></label>
          <input id="vm-label" class="input" type="text" value="${escapeHtml(v.label)}" placeholder="${escapeHtml(t('vehicleLabelPh'))}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-reg">${escapeHtml(t('regNo'))} <span class="req">*</span></label>
          <input id="vm-reg" class="input" type="text" style="text-transform:uppercase;" value="${escapeHtml(v.regNo)}" placeholder="${escapeHtml(t('regNoPh'))}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-operator">${escapeHtml(t('operatorName'))}</label>
          <input id="vm-operator" class="input" type="text" value="${escapeHtml(v.operatorName)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-mode">${escapeHtml(t('vehTransportModeLabel'))}</label>
          <select id="vm-mode" class="select">
            <option value="private-bus" ${(v.transportMode || 'private-bus') === 'private-bus' ? 'selected' : ''}>${escapeHtml(t('modePrivateBus'))}</option>
            <option value="govt-bus" ${v.transportMode === 'govt-bus' ? 'selected' : ''}>${escapeHtml(t('modeGovtBus'))}</option>
            <option value="rail" ${v.transportMode === 'rail' ? 'selected' : ''}>${escapeHtml(t('modeRail'))}</option>
            <option value="air" ${v.transportMode === 'air' ? 'selected' : ''}>${escapeHtml(t('modeAir'))}</option>
            <option value="water" ${v.transportMode === 'water' ? 'selected' : ''}>${escapeHtml(t('modeWater'))}</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-preset">${escapeHtml(t('layoutPreset'))}</label>
          <select id="vm-preset" class="select">
            ${VEHICLE_PRESETS.map((p) => `
              <option value="${p.id}" ${v.layoutPreset === p.id ? 'selected' : ''}>
                ${escapeHtml(lang === 'en' ? p.labelEn : p.labelGu)}
              </option>
            `).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-cap">${escapeHtml(t('capacity'))} <span class="req">*</span></label>
          <input id="vm-cap" class="input" type="number" min="4" max="80" value="${Number(v.capacity) || 52}" />
        </div>

        <div class="form-group full ${v.layoutPreset === 'custom' ? '' : 'hidden'}" id="vm-custom-box">
          <div class="form-grid" style="padding:12px; background:#F0F4F8; border-radius:10px;">
            <div class="form-group">
              <label class="form-label" for="vm-left">${escapeHtml(t('customLeft'))}</label>
              <input id="vm-left" class="input" type="number" min="1" max="3" value="${cl.leftCols || 2}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="vm-right">${escapeHtml(t('customRight'))}</label>
              <input id="vm-right" class="input" type="number" min="1" max="3" value="${cl.rightCols || 2}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="vm-rows">${escapeHtml(t('customRows'))}</label>
              <input id="vm-rows" class="input" type="number" min="2" max="16" value="${cl.rows || 8}" />
            </div>
            <div class="form-group" style="justify-content:center;">
              <label class="switch-row" style="background:#FFFFFF;">
                <span class="form-label">${escapeHtml(t('customRear'))}</span>
                <input type="checkbox" id="vm-rear" ${cl.rearBench ? 'checked' : ''} />
              </label>
            </div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="vm-dname">${escapeHtml(t('driverName'))}</label>
          <input id="vm-dname" class="input" type="text" value="${escapeHtml(v.driverName)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-dmobile">${escapeHtml(t('driverMobile'))}</label>
          <input id="vm-dmobile" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(v.driverMobile)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-dlic">${escapeHtml(t('driverLicence'))}</label>
          <input id="vm-dlic" class="input" type="text" style="text-transform:uppercase;" value="${escapeHtml(v.driverLicenceNo || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-dbadge">${escapeHtml(t('driverBadgeLabel'))}</label>
          <input id="vm-dbadge" class="input" type="text" style="text-transform:uppercase;" value="${escapeHtml(v.driverBadgeNo || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-hname">${escapeHtml(t('helperNameLabel'))}</label>
          <input id="vm-hname" class="input" type="text" value="${escapeHtml(v.helperName || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-hmobile">${escapeHtml(t('helperMobileLabel'))}</label>
          <input id="vm-hmobile" class="input" type="tel" inputmode="numeric" maxlength="10" value="${escapeHtml(v.helperMobile || '')}" />
        </div>
        <div class="form-group full">
          <label class="switch-row">
            <span class="form-label">${escapeHtml(t('vehHasGpsLabel'))}</span>
            <input type="checkbox" id="vm-gps" ${v.hasGps !== false ? 'checked' : ''} />
          </label>
        </div>
        <div class="form-group full">
          <label class="switch-row">
            <span class="form-label">${escapeHtml(t('vehHasFireLabel'))}</span>
            <input type="checkbox" id="vm-fire" ${v.hasFireSafety !== false ? 'checked' : ''} />
          </label>
        </div>

        <div class="form-group full" style="margin-top:4px;">
          <div class="form-label" style="color:#1E3A5F;">${escapeHtml(t('docsHeading'))}</div>
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-rc">${escapeHtml(t('docRC'))}</label>
          <input id="vm-rc" class="input" type="date" value="${escapeHtml(v.docs?.rcExpiry || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-ins">${escapeHtml(t('docIns'))}</label>
          <input id="vm-ins" class="input" type="date" value="${escapeHtml(v.docs?.insExpiry || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-fit">${escapeHtml(t('docFit'))}</label>
          <input id="vm-fit" class="input" type="date" value="${escapeHtml(v.docs?.fitnessExpiry || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-perm">${escapeHtml(t('docPermit'))}</label>
          <input id="vm-perm" class="input" type="date" value="${escapeHtml(v.docs?.permitExpiry || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="vm-puc">${escapeHtml(t('docPuc'))}</label>
          <input id="vm-puc" class="input" type="date" value="${escapeHtml(v.docs?.pucExpiry || '')}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="vm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="vm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      const presetSel = host.querySelector('#vm-preset');
      const capInput = host.querySelector('#vm-cap');
      const customBox = host.querySelector('#vm-custom-box');

      const recalcCustomCap = () => {
        const l = Number(host.querySelector('#vm-left').value) || 2;
        const r = Number(host.querySelector('#vm-right').value) || 2;
        const rows = Number(host.querySelector('#vm-rows').value) || 8;
        const rear = host.querySelector('#vm-rear').checked ? 5 : 0;
        capInput.value = (l + r) * rows + rear;
      };

      presetSel.addEventListener('change', () => {
        const chosen = VEHICLE_PRESETS.find((p) => p.id === presetSel.value);
        customBox.classList.toggle('hidden', presetSel.value !== 'custom');
        if (presetSel.value === 'custom') recalcCustomCap();
        else if (chosen) capInput.value = chosen.defaultCap;
      });

      ['#vm-left', '#vm-right', '#vm-rows', '#vm-rear'].forEach((sel) => {
        host.querySelector(sel)?.addEventListener('input', recalcCustomCap);
        host.querySelector(sel)?.addEventListener('change', recalcCustomCap);
      });

      host.querySelector('#vm-cancel').addEventListener('click', close);
      host.querySelector('#vm-save').addEventListener('click', async () => {
        const label = host.querySelector('#vm-label').value.trim();
        const regNo = host.querySelector('#vm-reg').value.trim().toUpperCase();
        const driverMobile = cleanMobile(host.querySelector('#vm-dmobile').value);
        const helperMobile = cleanMobile(host.querySelector('#vm-hmobile').value);

        if (!label || !regNo) {
          showToast(t('reqFieldsError'), 'warning');
          return;
        }
        if ((driverMobile && !isValidMobile(driverMobile)) || (helperMobile && !isValidMobile(helperMobile))) {
          showToast(t('mobileError'), 'warning');
          return;
        }

        const layoutPreset = presetSel.value;
        const record = {
          id: v.id,
          label,
          operatorName: host.querySelector('#vm-operator').value.trim(),
          transportMode: host.querySelector('#vm-mode').value || 'private-bus',
          regNo,
          layoutPreset,
          customLayout: {
            leftCols: Number(host.querySelector('#vm-left').value) || 2,
            rightCols: Number(host.querySelector('#vm-right').value) || 2,
            rows: Number(host.querySelector('#vm-rows').value) || 8,
            rearBench: host.querySelector('#vm-rear').checked
          },
          capacity: Math.max(4, Number(capInput.value) || 40),
          driverName: host.querySelector('#vm-dname').value.trim(),
          driverMobile,
          driverLicenceNo: host.querySelector('#vm-dlic').value.trim().toUpperCase(),
          driverBadgeNo: host.querySelector('#vm-dbadge').value.trim().toUpperCase(),
          helperName: host.querySelector('#vm-hname').value.trim(),
          helperMobile,
          hasGps: host.querySelector('#vm-gps').checked,
          hasFireSafety: host.querySelector('#vm-fire').checked,
          docs: {
            rcExpiry: host.querySelector('#vm-rc').value,
            insExpiry: host.querySelector('#vm-ins').value,
            fitnessExpiry: host.querySelector('#vm-fit').value,
            permitExpiry: host.querySelector('#vm-perm').value,
            pucExpiry: host.querySelector('#vm-puc').value
          },
          updatedAt: new Date().toISOString()
        };

        await dbPut('vehicles', record);
        close();
        await refreshMasterLists();
        showToast(t('savedOk'), 'success');
      });
    }
  });
}

/* ==================== 4. PREFERENCES, PIN & STORAGE TAB ==================== */
async function renderPrefsTab(panel) {
  const m = state.meta;
  const [storage, breakdown] = await Promise.all([getStorageInfo(), getStorageBreakdown()]);
  const hasPin = Boolean(m.pinHash);
  const pct = storage.quota > 0 ? Math.min(100, Math.round((storage.usage / storage.quota) * 100)) : 0;

  const cu = cloudState.user;
  const syncBadgeClass = cloudState.syncStatus === 'synced'
    ? 'badge-success'
    : cloudState.syncStatus === 'error'
      ? 'badge-danger'
      : 'badge-warning';
  const syncBadgeText = cloudState.syncStatus === 'syncing'
    ? t('cloudSyncing')
    : cloudState.pendingCount > 0
      ? `${t('cloudPending')} (${cloudState.pendingCount})`
      : cloudState.syncStatus === 'offline'
        ? t('offline')
        : t('cloudSynced');
  const lastSyncStr = cloudState.lastSyncedAt
    ? new Date(cloudState.lastSyncedAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
    : '—';

  panel.innerHTML = `
    <div class="card" style="border-left:4px solid #1E3A5F;">
      <div class="card-header">
        <div>
          <h2 class="card-title">☁️ ${escapeHtml(t('cloudAccountTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('cloudAccountSub'))}</p>
        </div>
        ${cu ? `<span class="badge ${syncBadgeClass}">☁️ ${escapeHtml(syncBadgeText)}</span>` : `<span class="badge badge-warning">${escapeHtml(t('cloudGuestStatus'))}</span>`}
      </div>

      ${cu ? `
        <div class="btn-row" style="margin-bottom:14px;">
          <span class="badge badge-primary">🏫 ${escapeHtml(t('cloudLoggedInAs'))}: ${escapeHtml(cu.diseCode)}</span>
          ${cu.mobile ? `<span class="badge badge-neutral">📞 ${escapeHtml(t('cloudRegMobile'))}: ${escapeHtml(cu.mobile)}</span>` : ''}
          <span class="badge badge-neutral">🕒 ${escapeHtml(t('cloudLastSyncLabel'))}: ${escapeHtml(lastSyncStr)}</span>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="btn-cloud-sync">🔄 ${escapeHtml(t('cloudSyncNowBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-cloud-chpass">🔑 ${escapeHtml(t('cloudChangePassBtn'))}</button>
          <button type="button" class="btn btn-danger btn-sm" id="btn-cloud-logout">🚪 ${escapeHtml(t('cloudLogoutBtn'))}</button>
        </div>
      ` : `
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="btn-cloud-open-auth">🏫 ${escapeHtml(t('cloudSignInPromptBtn'))}</button>
        </div>
      `}
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('prefsTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('prefsSub'))}</p>
        </div>
      </div>

      <form id="prefs-form" class="form-grid" novalidate>
        <div class="form-group">
          <label class="form-label" for="pf-font">${escapeHtml(t('formalFontLabel'))}</label>
          <select id="pf-font" class="select">
            <option value="Anek Gujarati" ${m.formalFont === 'Anek Gujarati' ? 'selected' : ''}>Anek Gujarati (Clean Modern)</option>
            <option value="Noto Serif Gujarati" ${m.formalFont === 'Noto Serif Gujarati' ? 'selected' : ''}>Noto Serif Gujarati (Formal Print)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-ratio">${escapeHtml(t('ratioLabel'))}</label>
          <input id="pf-ratio" class="input" type="number" min="5" max="50" value="${Number(m.ratioPerTeacher) || 15}" />
        </div>

        <div class="form-group full">
          <div class="letterhead-preview ${m.formalFont === 'Noto Serif Gujarati' ? 'formal-serif' : ''}" id="pf-font-preview" style="margin-top:0; padding:12px 14px; font-size:15.5px;">
            ${escapeHtml(t('fontPreviewSample'))}
          </div>
        </div>

        <div class="form-group full">
          <label class="form-label" for="pf-idmode">${escapeHtml(t('idModeLabel'))}</label>
          <select id="pf-idmode" class="select">
            <option value="fold-4" ${m.idCardMode !== 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeFold'))}</option>
            <option value="duplex-8" ${m.idCardMode === 'duplex-8' ? 'selected' : ''}>${escapeHtml(t('idModeDuplex'))}</option>
          </select>
        </div>

        <div class="form-group full">
          <label class="switch-row">
            <div>
              <div class="form-label">${escapeHtml(t('hideParentPhoneLabel'))}</div>
              <div class="form-hint">${escapeHtml(t('hideParentPhoneHint'))}</div>
            </div>
            <input type="checkbox" id="pf-hide-parent" ${m.showParentPhoneOnId ? '' : 'checked'} />
          </label>
        </div>

        <div class="form-group full">
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">${escapeHtml(t('savePrefs'))}</button>
          </div>
        </div>
      </form>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${escapeHtml(t('pinCardTitle'))}</h3>
            <p class="card-subtitle">${escapeHtml(t('pinCardSub'))}</p>
          </div>
          <span class="badge ${hasPin ? 'badge-success' : 'badge-neutral'}">${escapeHtml(hasPin ? t('dashPinOn') : t('dashPinOff'))}</span>
        </div>
        <p style="margin:0 0 14px; font-size:13.5px; color:#526277;">
          ${escapeHtml(hasPin ? t('pinStatusSet') : t('pinStatusUnset'))}
        </p>
        <div class="btn-row">
          ${hasPin ? `
            <button type="button" class="btn btn-secondary btn-sm" id="btn-change-pin">${escapeHtml(t('changePinBtn'))}</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-remove-pin">${escapeHtml(t('removePinBtn'))}</button>
          ` : `
            <button type="button" class="btn btn-primary btn-sm" id="btn-set-pin">${escapeHtml(t('setPinBtn'))}</button>
          `}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">${escapeHtml(t('storageTitle'))}</h3>
            <p class="card-subtitle">${escapeHtml(t('storageSub'))}</p>
          </div>
          <span class="badge ${storage.persisted ? 'badge-success' : 'badge-neutral'}">
            ${escapeHtml(storage.persisted ? t('storagePersisted') : t('storageStandard'))}
          </span>
        </div>

        <div style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; font-size:12.5px; color:#526277; margin-bottom:5px;">
            <span>${formatBytes(storage.usage)}</span>
            <span>${storage.quota ? formatBytes(storage.quota) : 'IndexedDB'}</span>
          </div>
          <div class="meter-track"><div class="meter-fill" style="width:${Math.max(2, pct)}%;"></div></div>
        </div>

        <div class="btn-row" style="margin-bottom:12px;">
          <span class="badge badge-neutral">🎒 ${breakdown.counts.students || 0}</span>
          <span class="badge badge-neutral">🗺️ ${breakdown.counts.trips || 0}</span>
          <span class="badge badge-neutral">📎 ${breakdown.counts.attachments || 0} (${formatBytes(breakdown.attBytes)})</span>
          <span class="badge badge-neutral">💰 ${breakdown.counts.ledger || 0}</span>
        </div>

        <div class="btn-row" style="margin-bottom:10px;">
          <button type="button" class="btn btn-primary btn-sm" id="btn-export-json">⬇ ${escapeHtml(t('exportFullBackup'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-export-light">⬇ ${escapeHtml(t('exportLightBackup'))}</button>
          <label class="btn btn-accent btn-sm" style="cursor:pointer;">
            📥 ${escapeHtml(t('importBackup'))}
            <input type="file" id="input-import-json" accept="application/json,.json" class="hidden" />
          </label>
        </div>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-clean-old-pdfs">🧹 ${escapeHtml(t('cleanOldProofsBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-check-update">🔄 ${escapeHtml(t('refreshCacheBtn'))}</button>
        </div>
      </div>
    </div>
  `;

  panel.querySelector('#btn-cloud-open-auth')?.addEventListener('click', () => {
    emit('cloud:open-auth', { tab: 'login' });
  });

  panel.querySelector('#btn-cloud-sync')?.addEventListener('click', async () => {
    try {
      await syncNow({ fullPull: false });
      showToast(t('cloudSyncDone'), 'success');
      renderPrefsTab(panel);
    } catch {
      showToast(t('cloudSyncErr'), 'danger');
    }
  });

  panel.querySelector('#btn-cloud-chpass')?.addEventListener('click', () => {
    openModal({
      title: t('cloudChangePassBtn'),
      bodyHtml: `
        <div class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="cp-new">${escapeHtml(t('cloudNewPassLabel'))}</label>
            <input id="cp-new" class="input" type="password" minlength="6" autocomplete="new-password" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="cp-conf">${escapeHtml(t('authPassConfirmLabel'))}</label>
            <input id="cp-conf" class="input" type="password" minlength="6" autocomplete="new-password" />
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="cp-cancel">${escapeHtml(t('cancel'))}</button>
        <button type="button" class="btn btn-primary" id="cp-save">${escapeHtml(t('save'))}</button>
      `,
      onMount: (host, close) => {
        host.querySelector('#cp-cancel').addEventListener('click', close);
        host.querySelector('#cp-save').addEventListener('click', async () => {
          const p1 = host.querySelector('#cp-new').value;
          const p2 = host.querySelector('#cp-conf').value;
          if (!p1 || p1.length < 6) {
            showToast(t('authPassLenErr'), 'warning');
            return;
          }
          if (p1 !== p2) {
            showToast(t('authPassMatchErr'), 'warning');
            return;
          }
          try {
            await changeSchoolPassword(p1);
            close();
            showToast(t('cloudPassChangedOk'), 'success');
          } catch (err) {
            showToast(err.message === 'OFFLINE' ? t('authOfflineLoginErr') : t('cloudSyncErr'), 'danger');
          }
        });
      }
    });
  });

  panel.querySelector('#btn-cloud-logout')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: t('cloudLogoutBtn'),
      message: t('cloudLogoutConfirm'),
      confirmLabel: t('cloudLogoutBtn'),
      cancelLabel: t('cancel')
    });
    if (!ok) return;
    await logoutSchool();
    showToast(t('authLogoutOk'), 'info', 3600);
    emit('cloud:open-auth', { tab: 'login' });
  });

  panel.querySelector('#pf-font').addEventListener('change', (e) => {
    panel.querySelector('#pf-font-preview').classList.toggle('formal-serif', e.target.value === 'Noto Serif Gujarati');
  });

  panel.querySelector('#prefs-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formalFont = panel.querySelector('#pf-font').value;
    const ratioPerTeacher = Math.min(50, Math.max(5, Number(panel.querySelector('#pf-ratio').value) || 15));
    const idCardMode = panel.querySelector('#pf-idmode').value === 'duplex-8' ? 'duplex-8' : 'fold-4';
    const showParentPhoneOnId = !panel.querySelector('#pf-hide-parent').checked;
    await Promise.all([
      setMeta('formalFont', formalFont),
      setMeta('ratioPerTeacher', ratioPerTeacher),
      setMeta('idCardMode', idCardMode),
      setMeta('showParentPhoneOnId', showParentPhoneOnId)
    ]);
    await refreshMasterLists();
    emit('footer:update');
    showToast(t('savedOk'), 'success');
  });

  panel.querySelector('#btn-set-pin')?.addEventListener('click', () => openPinSetupModal('set'));
  panel.querySelector('#btn-change-pin')?.addEventListener('click', () => openPinSetupModal('change'));
  panel.querySelector('#btn-remove-pin')?.addEventListener('click', () => openPinSetupModal('remove'));

  const triggerBackupDownload = async (includePdfProofs) => {
    const data = await exportDatabaseJSON({ includePdfProofs });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const tag = includePdfProofs ? 'Full' : 'Light';
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    downloadBlob(blob, `ShalaPravas_${tag}_Backup_${dateStamp}.json`);
    showToast(t('backupExported'), 'success');
  };

  panel.querySelector('#btn-export-json')?.addEventListener('click', () => triggerBackupDownload(true));
  panel.querySelector('#btn-export-light')?.addEventListener('click', () => triggerBackupDownload(false));

  panel.querySelector('#input-import-json')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const summary = await analyzeBackupSmartMerge(parsed);
      openSmartMergeBackupModal(parsed, summary);
    } catch {
      showToast(t('backupInvalid'), 'danger');
    } finally {
      e.target.value = '';
    }
  });

  panel.querySelector('#btn-clean-old-pdfs')?.addEventListener('click', async () => {
    const completedIds = new Set(state.trips.filter((tr) => tr.status === 'completed').map((tr) => tr.id));
    const allAtts = await dbGetAll('attachments');
    const removable = allAtts.filter((a) => completedIds.has(a.tripId) && a.mimeType === 'application/pdf');
    if (removable.length === 0) {
      showToast(t('cleanOldProofsNone'), 'info');
      return;
    }
    const ok = await confirmDialog({
      title: t('cleanOldProofsBtn'),
      message: `${removable.length} — ${t('cleanOldProofsConfirm')}`,
      confirmLabel: t('delete'),
      cancelLabel: t('cancel')
    });
    if (!ok) return;
    for (const a of removable) {
      await dbDelete('attachments', a.id);
    }
    await loadInitialState();
    showToast(`${removable.length} ${t('cleanOldProofsDone')}`, 'success');
  });

  panel.querySelector('#btn-check-update')?.addEventListener('click', async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) {
          await r.update();
          if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
      showToast(t('refreshCacheDone'), 'success');
    } catch {
      showToast(t('refreshCacheDone'), 'info');
    }
  });
}

function openPinSetupModal(mode) {
  const title = mode === 'set' ? t('setPinBtn') : mode === 'change' ? t('changePinBtn') : t('removePinBtn');
  openModal({
    title,
    bodyHtml: `
      <div class="form-grid">
        ${mode !== 'set' ? `
          <div class="form-group full">
            <label class="form-label" for="pin-cur">${escapeHtml(t('pinCurrent'))}</label>
            <input id="pin-cur" class="input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" />
          </div>
        ` : ''}
        ${mode !== 'remove' ? `
          <div class="form-group">
            <label class="form-label" for="pin-new">${escapeHtml(t('pinNew'))}</label>
            <input id="pin-new" class="input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pin-conf">${escapeHtml(t('pinConfirm'))}</label>
            <input id="pin-conf" class="input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" />
          </div>
        ` : ''}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="pin-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn ${mode === 'remove' ? 'btn-danger' : 'btn-primary'}" id="pin-ok">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#pin-cancel').addEventListener('click', close);
      host.querySelector('#pin-ok').addEventListener('click', async () => {
        if (mode !== 'set') {
          const cur = (host.querySelector('#pin-cur').value || '').trim();
          const curHash = await sha256Hex(cur);
          if (curHash !== state.meta.pinHash) {
            showToast(t('pinWrong'), 'danger');
            return;
          }
        }
        if (mode === 'remove') {
          await setMeta('pinHash', '');
          await refreshMasterLists();
          close();
          showToast(t('pinRemoved'), 'info');
          return;
        }
        const n1 = (host.querySelector('#pin-new').value || '').trim();
        const n2 = (host.querySelector('#pin-conf').value || '').trim();
        if (!/^\d{4}$/.test(n1)) {
          showToast(t('pinDigitsReq'), 'warning');
          return;
        }
        if (n1 !== n2) {
          showToast(t('pinMismatch'), 'warning');
          return;
        }
        const hash = await sha256Hex(n1);
        await setMeta('pinHash', hash);
        await refreshMasterLists();
        close();
        showToast(t('pinSaved'), 'success');
      });
    }
  });
}

function openSmartMergeBackupModal(parsed, summary) {
  const storeLabels = {
    meta: 'શાળા અને સેટિંગ્સ',
    teachers: 'શિક્ષકો',
    vehicles: 'વાહનો',
    students: 'વિદ્યાર્થીઓ',
    trips: 'પ્રવાસો',
    tripParticipants: 'સહભાગી / ફી / બેઠક',
    attachments: 'PDF અને ફોટો જોડાણો',
    checkpoints: 'QR ચેકપોઇન્ટ',
    scanLogs: 'QR સ્કેન લોગ',
    ledger: 'હિસાબ નોંધો'
  };

  openModal({
    title: t('smartMergeModalTitle'),
    wide: true,
    bodyHtml: `
      <p class="card-subtitle" style="margin:0 0 12px;">${escapeHtml(t('smartMergeSummaryIntro'))}</p>
      <div class="btn-row" style="margin-bottom:14px;">
        <span class="badge badge-success">+ ${escapeHtml(t('smartMergeNewCount'))}: ${summary.totalAdd}</span>
        <span class="badge badge-primary">↻ ${escapeHtml(t('smartMergeUpdCount'))}: ${summary.totalUpdate}</span>
        <span class="badge badge-neutral">✓ ${escapeHtml(t('smartMergeKeepCount'))}: ${summary.totalKeepLocal}</span>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>ડેટા વિભાગ</th>
              <th style="text-align:center;">ફાઈલમાં</th>
              <th style="text-align:center;">+ નવા</th>
              <th style="text-align:center;">↻ અપડેટ</th>
              <th style="text-align:center;">યથાવત</th>
            </tr>
          </thead>
          <tbody>
            ${Object.entries(summary.byStore).map(([k, s]) => `
              <tr>
                <td><strong>${escapeHtml(storeLabels[k] || k)}</strong></td>
                <td style="text-align:center;">${s.incoming}</td>
                <td style="text-align:center; color:#15803D; font-weight:700;">${s.add}</td>
                <td style="text-align:center; color:#1E3A5F; font-weight:700;">${s.update}</td>
                <td style="text-align:center; color:#64748B;">${s.keepLocal}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="smg-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-danger" id="smg-replace">${escapeHtml(t('fullReplaceApplyBtn'))}</button>
      <button type="button" class="btn btn-primary" id="smg-merge">🔄 ${escapeHtml(t('smartMergeApplyBtn'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#smg-cancel').addEventListener('click', close);
      host.querySelector('#smg-merge').addEventListener('click', async () => {
        await importDatabaseJSON(parsed, { mode: 'merge' });
        if (cloudState.user) await pushAllLocalToCloud().catch(() => {});
        await loadInitialState();
        emit('footer:update');
        close();
        showToast(t('backupRestored'), 'success');
      });
      host.querySelector('#smg-replace').addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: t('fullReplaceApplyBtn'),
          message: t('fullReplaceConfirm'),
          confirmLabel: t('fullReplaceApplyBtn'),
          cancelLabel: t('cancel')
        });
        if (!ok) return;
        await importDatabaseJSON(parsed, { mode: 'replace' });
        if (cloudState.user) await pushAllLocalToCloud().catch(() => {});
        await loadInitialState();
        emit('footer:update');
        showToast(t('backupRestored'), 'success');
      });
    }
  });
}
