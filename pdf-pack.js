/* Shala Pravas PWA — Toggleable Gujarati Approval Packet Builder, Two-Pass Compiler & pdf-lib Merger */

import { dbPut, dbDelete } from './db.js';
import {
  state,
  getActiveTrip,
  refreshTrips,
  refreshAttachments,
  setActiveTab,
  setPdfSubTab
} from './state.js';
import { t } from './i18n.js';
import {
  escapeHtml,
  uid,
  formatBytes,
  formatDateIN,
  toGuDigits,
  compressImageToDataUrl,
  downloadBlob,
  showToast,
  openModal,
  confirmDialog
} from './utils.js';
import {
  PACKET_DOC_CATALOG,
  getDefaultPacketMeta,
  renderTemplateInnerPages,
  renderTemplateWrappedPages
} from './templates-gu.js';

const ATTACHMENT_CATEGORIES = [
  { id: 'rc',        labelGu: 'RC બુક (નોંધણી પ્રમાણપત્ર)' },
  { id: 'insurance', labelGu: 'વાહન વીમો (Insurance)' },
  { id: 'fitness',   labelGu: 'ફિટનેસ સર્ટિફિકેટ' },
  { id: 'permit',    labelGu: 'ટુરિસ્ટ / સ્પેશિયલ પરમિટ' },
  { id: 'puc',       labelGu: 'PUC પ્રમાણપત્ર' },
  { id: 'licence',   labelGu: 'ડ્રાઇવિંગ લાયસન્સ' },
  { id: 'quotation', labelGu: 'બસ કોટેશન / ભાડા કરાર' },
  { id: 'stay',      labelGu: 'રોકાણ બુકિંગ / રસીદ' },
  { id: 'circular',  labelGu: 'જિલ્લા DEO પરિપત્ર / અન્ય જોડાણ' }
];

const uiPdf = {
  presetMode: 'approval', // 'approval' | 'completion'
  building: false
};

/* ==================== PACKET CONFIG & CONTEXT BUILDER ==================== */
function getNormalizedPacketConfig(trip) {
  const saved = Array.isArray(trip.packetConfig) ? trip.packetConfig : [];
  const savedMap = new Map(saved.map((c) => [c.id, c]));

  // Keep saved order for known docs, append any missing catalog docs at end
  const ordered = [];
  for (const item of saved) {
    const def = PACKET_DOC_CATALOG.find((d) => d.id === item.id);
    if (def) {
      ordered.push({ ...def, enabled: item.enabled !== false });
    }
  }
  for (const def of PACKET_DOC_CATALOG) {
    if (!savedMap.has(def.id)) {
      ordered.push({ ...def, enabled: def.defaultOn });
    }
  }
  return ordered;
}

function getMergedPacketMeta(trip) {
  const defaults = getDefaultPacketMeta(trip, state.meta?.schoolProfile || {});
  return { ...defaults, ...(trip.packetMeta || {}) };
}

function buildRenderContext(trip, presetMode = uiPdf.presetMode) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const attending = state.students.filter((s) => pMap.get(s.id)?.attending);
  const boysCount = attending.filter((s) => s.gender !== 'F').length;
  const girlsCount = attending.filter((s) => s.gender === 'F').length;

  const buses = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));
  const tchMap = new Map(state.teachers.map((tr) => [tr.id, tr]));
  const busMap = new Map(state.vehicles.map((v) => [v.id, v]));

  const dutiesExpanded = (trip.duties || []).map((d) => ({
    ...d,
    teacher: tchMap.get(d.teacherId) || null,
    bus: busMap.get(d.busId) || null
  }));

  const uniqueTeacherIds = new Set(dutiesExpanded.map((d) => d.teacherId).filter(Boolean));
  const femaleTeachersCount = Array.from(uniqueTeacherIds).filter((id) => tchMap.get(id)?.gender === 'F').length;
  const leadDuty = dutiesExpanded.find((d) => String(d.role || '').includes('મુખ્ય')) || dutiesExpanded[0];
  const leadTeacher = leadDuty?.teacher || null;

  const tourPhotos = state.attachments.filter((a) => a.category === 'tour_photo');
  const proofAttachments = state.attachments.filter((a) => a.category !== 'tour_photo');

  return {
    trip,
    school: state.meta?.schoolProfile || {},
    formalFont: state.meta?.formalFont || 'Anek Gujarati',
    creditLine: state.meta?.creditLine || 'Created by Hitesh L. Goswami',
    packetMeta: getMergedPacketMeta(trip),
    presetMode,
    participantMap: pMap,
    attending,
    boysCount,
    girlsCount,
    buses,
    dutiesExpanded,
    femaleTeachersCount,
    leadTeacher,
    ledger: state.ledger || [],
    tourPhotos,
    proofAttachments
  };
}

async function persistTripPatch(trip, patch) {
  await dbPut('trips', {
    ...trip,
    ...patch,
    updatedAt: new Date().toISOString()
  });
  await refreshTrips();
}

/* ==================== MAIN PDF PACKET VIEW ==================== */
export async function renderPdfPackView(container) {
  const trip = getActiveTrip();
  if (!trip) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">📄</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="pdf-go-trips">${escapeHtml(t('tab_trips'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#pdf-go-trips').addEventListener('click', () => setActiveTab('trips'));
    return;
  }

  const sub = state.pdfSubTab || 'builder';
  const proofsCount = state.attachments.filter((a) => a.category !== 'tour_photo').length;
  const photosCount = state.attachments.filter((a) => a.category === 'tour_photo').length;

  container.innerHTML = `
    <div class="subtabs" role="tablist">
      <button type="button" class="subtab-btn ${sub === 'builder' ? 'active' : ''}" data-psub="builder">
        📄 ${escapeHtml(t('psub_builder'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'fields' ? 'active' : ''}" data-psub="fields">
        ✍️ ${escapeHtml(t('psub_fields'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'attachments' ? 'active' : ''}" data-psub="attachments">
        📎 ${escapeHtml(t('psub_attachments'))} (${proofsCount})
      </button>
      <button type="button" class="subtab-btn ${sub === 'photos' ? 'active' : ''}" data-psub="photos">
        🖼️ ${escapeHtml(t('psub_photos'))} (${photosCount})
      </button>
    </div>
    <div id="pdf-panel"></div>
  `;

  container.querySelectorAll('[data-psub]').forEach((btn) => {
    btn.addEventListener('click', () => setPdfSubTab(btn.dataset.psub));
  });

  const panel = container.querySelector('#pdf-panel');
  if (sub === 'builder') renderBuilderSubTab(panel, trip);
  else if (sub === 'fields') renderFieldsSubTab(panel, trip);
  else if (sub === 'attachments') renderAttachmentsSubTab(panel, trip);
  else renderTourPhotosSubTab(panel, trip);
}

/* ==================== 1. PACKET BUILDER SUB-TAB ==================== */
function renderBuilderSubTab(panel, trip) {
  const allDocs = getNormalizedPacketConfig(trip);
  const preset = uiPdf.presetMode;
  const pm = getMergedPacketMeta(trip);
  const presetDocs = allDocs.filter((d) => d.preset === preset);
  const enabledDocs = presetDocs.filter((d) => d.enabled);
  const enabledProofs = preset === 'approval'
    ? state.attachments.filter((a) => a.category !== 'tour_photo' && a.includeInPdf !== false)
    : [];

  const partLabelMap = {
    A: t('partALabel'),
    B: t('partBLabel'),
    C: t('partCLabel'),
    D: t('partDLabel')
  };

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('pdfPackTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('pdfPackSub'))}</p>
        </div>
        <span class="badge badge-primary">${escapeHtml(state.meta?.formalFont || 'Anek Gujarati')}</span>
      </div>

      <div class="preset-switch-row">
        <button type="button" class="preset-card-btn ${preset === 'approval' ? 'active' : ''}" data-preset="approval">
          <span>📋 ${escapeHtml(t('presetApproval'))}</span>
        </button>
        <button type="button" class="preset-card-btn ${preset === 'completion' ? 'active' : ''}" data-preset="completion">
          <span>🏁 ${escapeHtml(t('presetCompletion'))}</span>
        </button>
      </div>

      <div class="alert alert-info" style="margin-bottom:14px;">
        <span>ℹ️ ${escapeHtml(t('packetTipNotice'))}</span>
      </div>

      ${preset === 'approval' ? `
        <div class="form-grid" style="margin-bottom:14px; padding:12px; background:#F8FAFC; border:1px solid #DCE3EC; border-radius:10px;">
          <div class="form-group">
            <label class="form-label" for="pb-consent-layout">${escapeHtml(t('consentLayoutLabel'))}</label>
            <select id="pb-consent-layout" class="select">
              <option value="2-per-a4" ${pm.consentLayout !== '1-per-a4' ? 'selected' : ''}>${escapeHtml(t('consent2PerA4'))}</option>
              <option value="1-per-a4" ${pm.consentLayout === '1-per-a4' ? 'selected' : ''}>${escapeHtml(t('consent1PerA4'))}</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pb-consent-mode">${escapeHtml(t('consentModeLabel'))}</label>
            <select id="pb-consent-mode" class="select">
              <option value="blank" ${pm.consentMode !== 'prefilled' ? 'selected' : ''}>${escapeHtml(t('consentBlankMode'))}</option>
              <option value="prefilled" ${pm.consentMode === 'prefilled' ? 'selected' : ''}>${escapeHtml(t('consentPrefilledMode'))}</option>
            </select>
          </div>
        </div>
      ` : ''}

      <div class="btn-row" style="justify-content:space-between; margin-bottom:14px; padding:12px 14px; background:#EEF3F9; border-radius:10px;">
        <div class="btn-row">
          <span class="badge badge-primary">${escapeHtml(t('selectedDocsCount'))}: ${enabledDocs.length}/${presetDocs.length}</span>
          ${preset === 'approval' ? `<span class="badge badge-accent">📎 ${escapeHtml(t('attachedProofsCount'))}: ${enabledProofs.length}</span>` : ''}
        </div>
        <button type="button" class="btn btn-primary" id="btn-gen-packet">
          📥 ${escapeHtml(preset === 'approval' ? t('generateFullPdfBtn') : t('generateCompletionPdfBtn'))}
        </button>
      </div>

      <div class="hidden" id="pdf-gen-progress" style="margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; font-size:12.5px; font-weight:600; color:#1E3A5F; margin-bottom:5px;">
          <span id="pdf-prog-label">${escapeHtml(t('generatingPdfMsg'))}</span>
          <span id="pdf-prog-pct">0%</span>
        </div>
        <div class="meter-track"><div class="meter-fill" id="pdf-prog-bar" style="width:0%;"></div></div>
      </div>

      <div class="item-list">
        ${presetDocs.map((doc, idx) => `
          <div class="list-card packet-doc-row ${doc.enabled ? 'doc-on' : 'doc-off'}">
            <label class="packet-doc-left">
              <input type="checkbox" data-doc-toggle="${escapeHtml(doc.id)}" ${doc.enabled ? 'checked' : ''} style="width:19px; height:19px; accent-color:#1E3A5F; flex-shrink:0;" />
              <div>
                <div class="list-card-title" style="font-size:14.5px;">
                  <span class="badge badge-neutral" style="font-size:11px;">${escapeHtml(doc.part)}</span>
                  <span>${escapeHtml(doc.titleGu)}</span>
                </div>
                <div class="form-hint">${escapeHtml(partLabelMap[doc.part] || '')}</div>
              </div>
            </label>
            <div class="btn-row">
              <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-doc-move="${escapeHtml(doc.id)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move Up">↑</button>
              <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-doc-move="${escapeHtml(doc.id)}" data-dir="1" ${idx === presetDocs.length - 1 ? 'disabled' : ''} title="Move Down">↓</button>
              <button type="button" class="btn btn-secondary btn-sm" data-doc-preview="${escapeHtml(doc.id)}">👁 ${escapeHtml(t('previewDocBtn'))}</button>
              <button type="button" class="btn btn-accent btn-sm" data-doc-single="${escapeHtml(doc.id)}">⬇ ${escapeHtml(t('singleDocPdfBtn'))}</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  panel.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiPdf.presetMode = btn.dataset.preset;
      renderBuilderSubTab(panel, trip);
    });
  });

  panel.querySelector('#pb-consent-layout')?.addEventListener('change', async (e) => {
    await persistTripPatch(trip, { packetMeta: { ...pm, consentLayout: e.target.value } });
  });
  panel.querySelector('#pb-consent-mode')?.addEventListener('change', async (e) => {
    await persistTripPatch(trip, { packetMeta: { ...pm, consentMode: e.target.value } });
  });

  panel.querySelectorAll('[data-doc-toggle]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const id = cb.dataset.docToggle;
      const next = allDocs.map((d) => ({
        id: d.id,
        enabled: d.id === id ? cb.checked : d.enabled
      }));
      await persistTripPatch(trip, { packetConfig: next });
    });
  });

  panel.querySelectorAll('[data-doc-move]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.docMove;
      const dir = Number(btn.dataset.dir);
      const subsetIds = presetDocs.map((d) => d.id);
      const pos = subsetIds.indexOf(id);
      const targetPos = pos + dir;
      if (pos < 0 || targetPos < 0 || targetPos >= subsetIds.length) return;

      const swapId = subsetIds[targetPos];
      const fullArr = allDocs.map((d) => ({ id: d.id, enabled: d.enabled }));
      const idxA = fullArr.findIndex((x) => x.id === id);
      const idxB = fullArr.findIndex((x) => x.id === swapId);
      const tmp = fullArr[idxA];
      fullArr[idxA] = fullArr[idxB];
      fullArr[idxB] = tmp;

      await persistTripPatch(trip, { packetConfig: fullArr });
    });
  });

  panel.querySelectorAll('[data-doc-preview]').forEach((btn) => {
    btn.addEventListener('click', () => openDocumentPreviewModal(trip, btn.dataset.docPreview));
  });

  panel.querySelectorAll('[data-doc-single]').forEach((btn) => {
    btn.addEventListener('click', () => generateSingleDocumentPdf(trip, btn.dataset.docSingle, panel));
  });

  panel.querySelector('#btn-gen-packet').addEventListener('click', () => {
    generateFullPacketPdf(trip, preset, panel);
  });
}

/* ==================== 2. EDITABLE LETTER, SMC THARAAV & BUDGET FIELDS SUB-TAB ==================== */
function renderFieldsSubTab(panel, trip) {
  const pm = getMergedPacketMeta(trip);
  const attCnt = state.tripParticipants.filter((p) => p.attending).length;

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('fieldsCardTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('fieldsCardSub'))}</p>
        </div>
      </div>

      <form id="packet-fields-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="pm-outward">${escapeHtml(t('outwardNoLabel'))}</label>
            <input id="pm-outward" class="input" type="text" value="${escapeHtml(pm.outwardNo || '')}" placeholder="દા.ત., શાળા/પ્રવાસ/૨૦૨૬-૨૭/૦૧" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-date">${escapeHtml(t('outwardDateLabel'))}</label>
            <input id="pm-date" class="input" type="date" value="${escapeHtml(pm.outwardDate || '')}" />
          </div>

          <div class="form-group full">
            <label class="form-label" for="pm-deo">${escapeHtml(t('deoAddresseeLabel'))}</label>
            <textarea id="pm-deo" class="textarea" rows="3">${escapeHtml(pm.deoAddressee || '')}</textarea>
          </div>

          <div class="form-group full">
            <label class="form-label" for="pm-deo-note">${escapeHtml(t('deoExtraNoteLabel'))}</label>
            <textarea id="pm-deo-note" class="textarea" rows="2">${escapeHtml(pm.deoExtraNote || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-police">${escapeHtml(t('policeStationLabel'))}</label>
            <textarea id="pm-police" class="textarea" rows="3">${escapeHtml(pm.policeStation || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-rto">${escapeHtml(t('rtoOfficeLabel'))}</label>
            <textarea id="pm-rto" class="textarea" rows="3">${escapeHtml(pm.rtoOffice || '')}</textarea>
          </div>

          <!-- SMC Tharaav Book Section -->
          <div class="form-group full" style="margin-top:8px;">
            <div class="card-title" style="font-size:15px; border-bottom:1.5px solid #DCE3EC; padding-bottom:5px;">
              📘 ${escapeHtml(t('smcSectionTitle'))}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-smc-date">${escapeHtml(t('smcDateLabel'))}</label>
            <input id="pm-smc-date" class="input" type="date" value="${escapeHtml(pm.smcDate || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-time">${escapeHtml(t('smcTimeLabel'))}</label>
            <input id="pm-smc-time" class="input" type="time" value="${escapeHtml(pm.smcTime || '11:00')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-no">${escapeHtml(t('smcResNoLabel'))}</label>
            <input id="pm-smc-no" class="input" type="text" value="${escapeHtml(pm.smcResNo || '૦૧')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-mem">${escapeHtml(t('smcMembersLabel'))}</label>
            <input id="pm-smc-mem" class="input" type="text" value="${escapeHtml(pm.smcMembersPresent || '૧૧')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-mode">${escapeHtml(t('smcModeLabel'))}</label>
            <select id="pm-smc-mode" class="select">
              <option value="સર્વાનુમતે" ${pm.smcMode !== 'બહુમતીથી' ? 'selected' : ''}>${escapeHtml(t('smcUnanimous'))}</option>
              <option value="બહુમતીથી" ${pm.smcMode === 'બહુમતીથી' ? 'selected' : ''}>${escapeHtml(t('smcMajority'))}</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-chair">${escapeHtml(t('smcChairmanLabel'))}</label>
            <input id="pm-smc-chair" class="input" type="text" value="${escapeHtml(pm.smcChairman || '')}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="pm-smc-names">${escapeHtml(t('smcMemberNamesLabel'))}</label>
            <input id="pm-smc-names" class="input" type="text" value="${escapeHtml(pm.smcMemberNames || '')}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="pm-smc-text">${escapeHtml(t('smcTextLabel'))}</label>
            <textarea id="pm-smc-text" class="textarea" rows="4">${escapeHtml(pm.smcText || '')}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-impl">${escapeHtml(t('smcImplLabel'))}</label>
            <input id="pm-smc-impl" class="input" type="text" value="${escapeHtml(pm.smcImpl || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-smc-rem">${escapeHtml(t('smcRemarksLabel'))}</label>
            <input id="pm-smc-rem" class="input" type="text" value="${escapeHtml(pm.smcRemarks || '')}" />
          </div>

          <!-- Estimated Budget Section -->
          <div class="form-group full" style="margin-top:8px;">
            <div class="card-title" style="font-size:15px; border-bottom:1.5px solid #DCE3EC; padding-bottom:5px;">
              💰 ${escapeHtml(t('budgetSectionTitle'))}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-b-bus">${escapeHtml(t('budgetBusLabel'))}</label>
            <input id="pm-b-bus" class="input" type="number" min="0" value="${Number(pm.budgetBus) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-b-food">${escapeHtml(t('budgetFoodLabel'))}</label>
            <input id="pm-b-food" class="input" type="number" min="0" value="${Number(pm.budgetFood) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-b-entry">${escapeHtml(t('budgetEntryLabel'))}</label>
            <input id="pm-b-entry" class="input" type="number" min="0" value="${Number(pm.budgetEntry) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-b-stay">${escapeHtml(t('budgetStayLabel'))}</label>
            <input id="pm-b-stay" class="input" type="number" min="0" value="${Number(pm.budgetStay) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-b-other">${escapeHtml(t('budgetOtherLabel'))}</label>
            <input id="pm-b-other" class="input" type="number" min="0" value="${Number(pm.budgetOther) || 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-b-grant">${escapeHtml(t('budgetGrantLabel'))}</label>
            <input id="pm-b-grant" class="input" type="number" min="0" value="${Number(pm.budgetGrant) || 0}" />
          </div>

          <!-- Post-Trip Completion Details -->
          <div class="form-group full" style="margin-top:8px;">
            <div class="card-title" style="font-size:15px; border-bottom:1.5px solid #DCE3EC; padding-bottom:5px;">
              🏁 ${escapeHtml(t('completionSectionTitle'))}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-comp-ret">${escapeHtml(t('compReturnedLabel'))}</label>
            <input id="pm-comp-ret" class="input" type="number" min="0" value="${pm.compReturned !== '' && pm.compReturned !== undefined ? Number(pm.compReturned) : attCnt}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-comp-inc">${escapeHtml(t('compIncidentLabel'))}</label>
            <input id="pm-comp-inc" class="input" type="text" value="${escapeHtml(pm.compIncident || '')}" />
          </div>
          <div class="form-group full">
            <label class="form-label" for="pm-comp-sum">${escapeHtml(t('compSummaryLabel'))}</label>
            <textarea id="pm-comp-sum" class="textarea" rows="3">${escapeHtml(pm.compSummary || '')}</textarea>
          </div>
        </div>

        <div class="btn-row" style="margin-top:18px;">
          <button type="submit" class="btn btn-primary">💾 ${escapeHtml(t('saveFieldsBtn'))}</button>
        </div>
      </form>
    </div>
  `;

  panel.querySelector('#packet-fields-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const updatedMeta = {
      ...pm,
      outwardNo: panel.querySelector('#pm-outward').value.trim(),
      outwardDate: panel.querySelector('#pm-date').value,
      deoAddressee: panel.querySelector('#pm-deo').value.trim(),
      deoExtraNote: panel.querySelector('#pm-deo-note').value.trim(),
      policeStation: panel.querySelector('#pm-police').value.trim(),
      rtoOffice: panel.querySelector('#pm-rto').value.trim(),
      smcDate: panel.querySelector('#pm-smc-date').value,
      smcTime: panel.querySelector('#pm-smc-time').value,
      smcResNo: panel.querySelector('#pm-smc-no').value.trim(),
      smcMembersPresent: panel.querySelector('#pm-smc-mem').value.trim(),
      smcMode: panel.querySelector('#pm-smc-mode').value,
      smcChairman: panel.querySelector('#pm-smc-chair').value.trim(),
      smcMemberNames: panel.querySelector('#pm-smc-names').value.trim(),
      smcText: panel.querySelector('#pm-smc-text').value.trim(),
      smcImpl: panel.querySelector('#pm-smc-impl').value.trim(),
      smcRemarks: panel.querySelector('#pm-smc-rem').value.trim(),
      budgetBus: Math.max(0, Number(panel.querySelector('#pm-b-bus').value) || 0),
      budgetFood: Math.max(0, Number(panel.querySelector('#pm-b-food').value) || 0),
      budgetEntry: Math.max(0, Number(panel.querySelector('#pm-b-entry').value) || 0),
      budgetStay: Math.max(0, Number(panel.querySelector('#pm-b-stay').value) || 0),
      budgetOther: Math.max(0, Number(panel.querySelector('#pm-b-other').value) || 0),
      budgetGrant: Math.max(0, Number(panel.querySelector('#pm-b-grant').value) || 0),
      compReturned: panel.querySelector('#pm-comp-ret').value,
      compIncident: panel.querySelector('#pm-comp-inc').value.trim(),
      compSummary: panel.querySelector('#pm-comp-sum').value.trim()
    };
    await persistTripPatch(trip, { packetMeta: updatedMeta });
    showToast(t('savedOk'), 'success');
  });
}

/* ==================== 3. VEHICLE PROOFS & PDF/IMAGE MERGER SUB-TAB ==================== */
function renderAttachmentsSubTab(panel, trip) {
  const proofs = state.attachments.filter((a) => a.category !== 'tour_photo');

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('attTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('attSub'))}</p>
        </div>
      </div>

      <div class="form-grid" style="margin-bottom:16px; padding:14px; background:#F8FAFC; border:1px solid #DCE3EC; border-radius:10px;">
        <div class="form-group">
          <label class="form-label" for="att-cat">${escapeHtml(t('attCategoryLabel'))}</label>
          <select id="att-cat" class="select">
            ${ATTACHMENT_CATEGORIES.map((c) => `<option value="${c.id}">${escapeHtml(c.labelGu)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="att-label">${escapeHtml(t('attCustomLabel'))}</label>
          <input id="att-label" class="input" type="text" placeholder="${escapeHtml(ATTACHMENT_CATEGORIES[0].labelGu)}" />
        </div>
        <div class="form-group full">
          <label class="btn btn-primary" style="cursor:pointer; width:fit-content;">
            📎 ${escapeHtml(t('attUploadBtn'))}
            <input type="file" id="att-file-input" accept="application/pdf,image/jpeg,image/png,image/webp" class="hidden" />
          </label>
        </div>
      </div>

      ${proofs.length === 0 ? `
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:34px; margin-bottom:8px;">📎</div>
          <p class="empty-state-title">${escapeHtml(t('noAttTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noAttDesc'))}</p>
        </div>
      ` : `
        <div class="item-list">
          ${proofs.map((att, idx) => `
            <div class="list-card" style="align-items:center;">
              <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:220px;">
                <input type="checkbox" data-att-inc="${escapeHtml(att.id)}" ${att.includeInPdf !== false ? 'checked' : ''} title="${escapeHtml(t('attIncludeInPdf'))}" style="width:19px; height:19px; accent-color:#1E3A5F; flex-shrink:0;" />
                <div class="att-thumb">
                  ${att.mimeType === 'application/pdf' ? '<span>PDF</span>' : `<img src="${att.dataUrl}" alt="" />`}
                </div>
                <div class="list-card-main">
                  <div class="list-card-title" style="font-size:14.5px;">
                    <span>${escapeHtml(att.label)}</span>
                    <span class="badge ${att.mimeType === 'application/pdf' ? 'badge-danger' : 'badge-accent'}">
                      ${att.mimeType === 'application/pdf' ? `PDF · ${att.pageCount || 1} pg` : 'IMG · 1 pg'}
                    </span>
                  </div>
                  <div class="list-card-meta">
                    <span>${escapeHtml(att.fileName || '')}</span>
                    <span>${formatBytes(att.sizeBytes || 0)}</span>
                  </div>
                </div>
              </div>
              <div class="btn-row">
                <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-att-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-att-move="${idx}" data-dir="1" ${idx === proofs.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="btn btn-danger btn-sm" data-att-del="${escapeHtml(att.id)}">${escapeHtml(t('delete'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  const catSel = panel.querySelector('#att-cat');
  const labelInp = panel.querySelector('#att-label');
  catSel.addEventListener('change', () => {
    const found = ATTACHMENT_CATEGORIES.find((c) => c.id === catSel.value);
    if (found) labelInp.placeholder = found.labelGu;
  });

  panel.querySelector('#att-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const cat = catSel.value;
      const foundCat = ATTACHMENT_CATEGORIES.find((c) => c.id === cat);
      const label = labelInp.value.trim() || foundCat?.labelGu || file.name;
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

      let record = {
        id: uid('att'),
        tripId: trip.id,
        category: cat,
        label,
        fileName: file.name,
        mimeType: isPdf ? 'application/pdf' : 'image/jpeg',
        includeInPdf: true,
        order: Date.now(),
        pageCount: 1,
        sizeBytes: file.size,
        updatedAt: new Date().toISOString()
      };

      if (isPdf) {
        if (file.size > 3 * 1024 * 1024) {
          showToast(t('attSizeWarn'), 'warning', 4500);
        }
        const buf = await file.arrayBuffer();
        let pageCount = 1;
        if (window.PDFLib?.PDFDocument) {
          try {
            const parsed = await window.PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
            pageCount = parsed.getPageCount();
          } catch {
            pageCount = 1;
          }
        }
        record.pdfBytes = new Uint8Array(buf);
        record.pageCount = pageCount;
      } else {
        const dataUrl = await compressImageToDataUrl(file, {
          maxWidth: 1240,
          maxHeight: 1650,
          mimeType: 'image/jpeg',
          quality: 0.80
        });
        record.dataUrl = dataUrl;
        record.sizeBytes = Math.round((dataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
      }

      await dbPut('attachments', record);
      labelInp.value = '';
      await refreshAttachments(trip.id);
      showToast(t('attUploadedOk'), 'success');
    } catch (err) {
      console.error(err);
      showToast('Attachment upload failed.', 'danger');
    } finally {
      e.target.value = '';
    }
  });

  panel.querySelectorAll('[data-att-inc]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const att = proofs.find((x) => x.id === cb.dataset.attInc);
      if (!att) return;
      await dbPut('attachments', { ...att, includeInPdf: cb.checked, updatedAt: new Date().toISOString() });
      await refreshAttachments(trip.id);
    });
  });

  panel.querySelectorAll('[data-att-move]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.attMove);
      const dir = Number(btn.dataset.dir);
      const target = idx + dir;
      if (target < 0 || target >= proofs.length) return;
      const reordered = [...proofs];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(target, 0, moved);
      for (let i = 0; i < reordered.length; i++) {
        await dbPut('attachments', { ...reordered[i], order: i + 1 });
      }
      await refreshAttachments(trip.id);
    });
  });

  panel.querySelectorAll('[data-att-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: t('delete'),
        message: t('confirmDelete'),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel')
      });
      if (!ok) return;
      await dbDelete('attachments', btn.dataset.attDel);
      await refreshAttachments(trip.id);
      showToast(t('deletedOk'), 'info');
    });
  });
}

/* ==================== 4. TOUR PHOTO SHEET SUB-TAB (PART D) ==================== */
function renderTourPhotosSubTab(panel, trip) {
  const photos = state.attachments.filter((a) => a.category === 'tour_photo');

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('photoSheetTitle'))} (${photos.length}/6)</h2>
          <p class="card-subtitle">${escapeHtml(t('photoSheetSub'))}</p>
        </div>
        <div class="btn-row">
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            🖼️ ${escapeHtml(t('uploadTourPhotosBtn'))}
            <input type="file" id="tp-file-input" accept="image/*" multiple class="hidden" />
          </label>
          ${photos.length > 0 ? `<button type="button" class="btn btn-accent btn-sm" id="tp-download-pdf">⬇ ${escapeHtml(t('singleDocPdfBtn'))}</button>` : ''}
        </div>
      </div>

      ${photos.length === 0 ? `
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:34px; margin-bottom:8px;">🖼️</div>
          <p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noTourPhotosDesc'))}</p>
        </div>
      ` : `
        <div class="grid-3">
          ${photos.map((ph, idx) => `
            <div class="card" style="padding:10px; margin:0;">
              <img src="${ph.dataUrl}" alt="" style="width:100%; height:150px; object-fit:cover; border-radius:8px; margin-bottom:8px;" />
              <input class="input" style="min-height:36px; font-size:13px; margin-bottom:8px;" data-tp-cap="${escapeHtml(ph.id)}" value="${escapeHtml(ph.label || '')}" placeholder="${escapeHtml(t('photoCaptionPh'))}" />
              <div class="btn-row" style="justify-content:space-between;">
                <span class="form-hint">#${idx + 1} · ${formatBytes(ph.sizeBytes || 0)}</span>
                <button type="button" class="btn btn-danger btn-sm" data-tp-del="${escapeHtml(ph.id)}">${escapeHtml(t('delete'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#tp-file-input').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remaining = 6 - photos.length;
    if (remaining <= 0) {
      showToast(t('maxTourPhotosWarn'), 'warning');
      e.target.value = '';
      return;
    }
    const batch = files.slice(0, remaining);
    if (files.length > remaining) showToast(t('maxTourPhotosWarn'), 'warning');

    for (let i = 0; i < batch.length; i++) {
      try {
        const dataUrl = await compressImageToDataUrl(batch[i], {
          maxWidth: 960,
          maxHeight: 720,
          mimeType: 'image/jpeg',
          quality: 0.78
        });
        const sizeBytes = Math.round((dataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75);
        await dbPut('attachments', {
          id: uid('tph'),
          tripId: trip.id,
          category: 'tour_photo',
          label: `પ્રવાસ સ્મૃતિ ${toGuDigits(photos.length + i + 1)}`,
          fileName: batch[i].name,
          mimeType: 'image/jpeg',
          dataUrl,
          sizeBytes,
          order: Date.now() + i,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Skipped tour photo:', err);
      }
    }
    e.target.value = '';
    await refreshAttachments(trip.id);
    showToast(t('savedOk'), 'success');
  });

  panel.querySelectorAll('[data-tp-cap]').forEach((inp) => {
    inp.addEventListener('change', async () => {
      const ph = photos.find((x) => x.id === inp.dataset.tpCap);
      if (!ph) return;
      await dbPut('attachments', { ...ph, label: inp.value.trim(), updatedAt: new Date().toISOString() });
      await refreshAttachments(trip.id);
    });
  });

  panel.querySelectorAll('[data-tp-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await dbDelete('attachments', btn.dataset.tpDel);
      await refreshAttachments(trip.id);
      showToast(t('deletedOk'), 'info');
    });
  });

  panel.querySelector('#tp-download-pdf')?.addEventListener('click', () => {
    generateSingleDocumentPdf(trip, 'photo_sheet', panel);
  });
}

/* ==================== 5. DOCUMENT PREVIEW MODAL ==================== */
function openDocumentPreviewModal(trip, docId) {
  const ctx = buildRenderContext(trip, uiPdf.presetMode);
  if (docId === 'cover_index') {
    const docs = getNormalizedPacketConfig(trip).filter((d) => d.preset === uiPdf.presetMode && d.enabled);
    let cursor = 1;
    ctx.indexRows = docs.map((d) => {
      const cnt = d.id === 'cover_index' ? 1 : Math.max(1, renderTemplateInnerPages(d.id, ctx).length);
      const row = { title: d.titleGu, pageCount: cnt, startPage: cursor, endPage: cursor + cnt - 1 };
      cursor += cnt;
      return row;
    });
    if (uiPdf.presetMode === 'approval') {
      const proofs = ctx.proofAttachments.filter((a) => a.includeInPdf !== false);
      for (const att of proofs) {
        const cnt = att.mimeType === 'application/pdf' ? (Number(att.pageCount) || 1) : 1;
        ctx.indexRows.push({ title: `જોડાણ: ${att.label}`, pageCount: cnt, startPage: cursor, endPage: cursor + cnt - 1 });
        cursor += cnt;
      }
    }
    ctx.totalPages = cursor - 1;
  }

  const pages = renderTemplateWrappedPages(docId, ctx, 1, null);
  const def = PACKET_DOC_CATALOG.find((d) => d.id === docId);

  openModal({
    title: `${t('previewModalTitle')} — ${def?.titleGu || docId}`,
    wide: true,
    bodyHtml: `
      <div class="pdf-preview-scaler">
        ${pages.slice(0, 4).join('')}
        ${pages.length > 4 ? `<div class="badge badge-primary">+ ${pages.length - 4} વધુ પાનાં PDF માં</div>` : ''}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="prev-close">${escapeHtml(t('close'))}</button>
      <button type="button" class="btn btn-primary" id="prev-dl">⬇ ${escapeHtml(t('singleDocPdfBtn'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#prev-close').addEventListener('click', close);
      host.querySelector('#prev-dl').addEventListener('click', () => {
        close();
        generateSingleDocumentPdf(trip, docId, document.getElementById('pdf-panel'));
      });
    }
  });
}

/* ==================== 6. TWO-PASS PDF COMPILER & pdf-lib ATTACHMENT MERGER ==================== */
function renderProofImageA4Html(att, ctx, pageNum, totalPages) {
  const isSerif = ctx.formalFont === 'Noto Serif Gujarati';
  const credit = ctx.creditLine || 'Created by Hitesh L. Goswami';
  return `
    <div class="a4-page ${isSerif ? 'font-serif' : ''}">
      <div class="pdf-doc-banner" style="margin-bottom:8px;">જોડાણ પુરાવો : ${escapeHtml(att.label)}</div>
      <div style="flex:1; display:flex; align-items:center; justify-content:center; border:1px solid #CBD5E1; border-radius:8px; padding:10px; background:#FAFBFD; overflow:hidden;">
        <img src="${att.dataUrl}" alt="" style="max-width:100%; max-height:100%; object-fit:contain;" />
      </div>
      <div class="pdf-footer">
        <span>${escapeHtml(credit)}</span>
        <span>${escapeHtml(ctx.trip?.title || '')}</span>
        <strong>પૃષ્ઠ ${toGuDigits(pageNum)} / ${toGuDigits(totalPages)}</strong>
      </div>
    </div>
  `;
}

async function captureHtmlPageToJpgBytes(pageHtml, captureScale) {
  const stage = document.getElementById('pdf-stage');
  stage.innerHTML = pageHtml;
  stage.style.opacity = '1';
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const sheetEl = stage.firstElementChild;
  const canvas = await window.html2canvas(sheetEl, {
    scale: captureScale,
    useCORS: true,
    backgroundColor: '#FFFFFF',
    logging: false,
    width: 794,
    height: 1123
  });

  const dataUrl = canvas.toDataURL('image/jpeg', 0.90);
  const res = await fetch(dataUrl);
  return new Uint8Array(await res.arrayBuffer());
}

async function generateSingleDocumentPdf(trip, docId, panel) {
  if (!window.html2canvas || !window.PDFLib?.PDFDocument) {
    showToast(t('pdfLibMissingErr'), 'warning', 4500);
    return;
  }
  if (uiPdf.building) return;
  uiPdf.building = true;

  try {
    showToast(t('generatingPdfMsg'), 'info', 2200);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const ctx = buildRenderContext(trip, uiPdf.presetMode);
    const inners = renderTemplateInnerPages(docId, ctx);
    const total = inners.length;
    const pagesHtml = renderTemplateWrappedPages(docId, ctx, 1, total);

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const scale = window.innerWidth <= 768 ? 2 : 2.3;

    for (const pHtml of pagesHtml) {
      const jpgBytes = await captureHtmlPageToJpgBytes(pHtml, scale);
      const jpgImg = await pdfDoc.embedJpg(jpgBytes);
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(jpgImg, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const outBytes = await pdfDoc.save();
    const safeTrip = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9\u0A80-\u0AFF_-]/g, '_').slice(0, 32);
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeTrip}_${docId}.pdf`);
    showToast(t('pdfReadyMsg'), 'success');
  } catch (err) {
    console.error('Single doc PDF error:', err);
    showToast('PDF export failed.', 'danger');
  } finally {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    stage.style.opacity = '0';
    uiPdf.building = false;
  }
}

async function generateFullPacketPdf(trip, presetMode, panel) {
  if (!window.html2canvas || !window.PDFLib?.PDFDocument) {
    showToast(t('pdfLibMissingErr'), 'warning', 4500);
    return;
  }
  if (uiPdf.building) return;

  const allDocs = getNormalizedPacketConfig(trip);
  const selectedDocs = allDocs.filter((d) => d.preset === presetMode && d.enabled);
  const includedProofs = presetMode === 'approval'
    ? state.attachments.filter((a) => a.category !== 'tour_photo' && a.includeInPdf !== false)
    : [];

  if (selectedDocs.length === 0 && includedProofs.length === 0) {
    showToast(t('noDocsSelectedErr'), 'warning');
    return;
  }

  uiPdf.building = true;
  const progBox = panel?.querySelector('#pdf-gen-progress');
  const progLabel = panel?.querySelector('#pdf-prog-label');
  const progPct = panel?.querySelector('#pdf-prog-pct');
  const progBar = panel?.querySelector('#pdf-prog-bar');

  const setProgress = (label, pct) => {
    if (!progBox) return;
    progBox.classList.remove('hidden');
    if (progLabel) progLabel.textContent = label;
    if (progPct) progPct.textContent = `${pct}%`;
    if (progBar) progBar.style.width = `${pct}%`;
  };

  try {
    setProgress(t('generatingPdfMsg'), 4);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const ctx = buildRenderContext(trip, presetMode);

    // ===== PASS 1: Compute exact page counts for generated docs + uploaded PDFs/images =====
    const hasCover = selectedDocs.some((d) => d.id === 'cover_index');
    const bodyDocs = selectedDocs.filter((d) => d.id !== 'cover_index');

    const indexRows = [];
    const docPlan = [];
    let cursor = 1;

    if (hasCover) {
      indexRows.push({
        title: 'આવરણ પૃષ્ઠ અને અનુક્રમણિકા',
        pageCount: 1,
        startPage: 1,
        endPage: 1
      });
      cursor = 2;
    }

    for (const d of bodyDocs) {
      const innerPages = renderTemplateInnerPages(d.id, ctx);
      const cnt = innerPages.length;
      if (cnt === 0) continue;
      indexRows.push({ title: d.titleGu, pageCount: cnt, startPage: cursor, endPage: cursor + cnt - 1 });
      docPlan.push({ doc: d, innerPages, startPage: cursor });
      cursor += cnt;
    }

    const loadedProofs = [];
    for (const att of includedProofs) {
      if (att.mimeType === 'application/pdf' && att.pdfBytes) {
        try {
          const srcDoc = await window.PDFLib.PDFDocument.load(att.pdfBytes, { ignoreEncryption: true });
          const cnt = srcDoc.getPageCount();
          indexRows.push({ title: `જોડાણ: ${att.label}`, pageCount: cnt, startPage: cursor, endPage: cursor + cnt - 1 });
          loadedProofs.push({ att, kind: 'pdf', srcDoc, pageCount: cnt, startPage: cursor });
          cursor += cnt;
        } catch (err) {
          console.warn('Could not load attached PDF:', att.label, err);
        }
      } else if (att.dataUrl) {
        indexRows.push({ title: `જોડાણ: ${att.label}`, pageCount: 1, startPage: cursor, endPage: cursor });
        loadedProofs.push({ att, kind: 'img', pageCount: 1, startPage: cursor });
        cursor += 1;
      }
    }

    const totalPages = cursor - 1;
    ctx.indexRows = indexRows;
    ctx.totalPages = totalPages;

    // ===== PASS 2: Render HTML pages & merge uploaded PDFs into one numbered pdf-lib document =====
    const mergedPdf = await window.PDFLib.PDFDocument.create();
    const helvFont = await mergedPdf.embedFont(window.PDFLib.StandardFonts.Helvetica);
    const captureScale = window.innerWidth <= 768 ? 1.85 : 2.2;
    let renderedCount = 0;

    const addHtmlPage = async (htmlStr) => {
      renderedCount++;
      const pct = Math.min(96, Math.round((renderedCount / Math.max(1, totalPages)) * 92) + 4);
      setProgress(`${t('pdfProgressBuild')} ${renderedCount} / ${totalPages}`, pct);
      const jpgBytes = await captureHtmlPageToJpgBytes(htmlStr, captureScale);
      const jpgImg = await mergedPdf.embedJpg(jpgBytes);
      const page = mergedPdf.addPage([595.28, 841.89]);
      page.drawImage(jpgImg, { x: 0, y: 0, width: 595.28, height: 841.89 });
    };

    if (hasCover) {
      const [coverHtml] = renderTemplateWrappedPages('cover_index', ctx, 1, totalPages);
      await addHtmlPage(coverHtml);
    }

    for (const entry of docPlan) {
      const wrapped = renderTemplateWrappedPages(entry.doc.id, ctx, entry.startPage, totalPages);
      for (const pageHtml of wrapped) {
        await addHtmlPage(pageHtml);
      }
    }

    if (loadedProofs.length > 0) {
      setProgress(t('pdfMergingAtt'), 94);
    }

    for (const item of loadedProofs) {
      if (item.kind === 'img') {
        const imgPageHtml = renderProofImageA4Html(item.att, ctx, item.startPage, totalPages);
        await addHtmlPage(imgPageHtml);
      } else if (item.kind === 'pdf') {
        const copied = await mergedPdf.copyPages(item.srcDoc, item.srcDoc.getPageIndices());
        copied.forEach((pg, offset) => {
          const pNum = item.startPage + offset;
          const { width } = pg.getSize();
          const stamp = `Page ${pNum} / ${totalPages}`;
          pg.drawText(stamp, {
            x: Math.max(24, width - 86),
            y: 14,
            size: 8.5,
            font: helvFont,
            color: window.PDFLib.rgb(0.28, 0.34, 0.42)
          });
          mergedPdf.addPage(pg);
          renderedCount++;
        });
      }
    }

    setProgress('PDF ફાઈલ તૈયાર છે...', 100);
    const outBytes = await mergedPdf.save();
    const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 28) || 'ShalaPravas';
    const suffix = presetMode === 'completion' ? 'PurnataFile' : 'ManjuriFile';
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeTitle}_${suffix}.pdf`);
    showToast(`${t('pdfReadyMsg')} (${toGuDigits(totalPages)} પાનાં)`, 'success', 3800);
  } catch (err) {
    console.error('Full packet PDF error:', err);
    showToast('PDF packet build failed. Please try again.', 'danger');
  } finally {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    stage.style.opacity = '0';
    uiPdf.building = false;
    setTimeout(() => progBox?.classList.add('hidden'), 1800);
  }
}
