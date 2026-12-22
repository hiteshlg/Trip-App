/* Shala Pravas PWA — Trip Details, Day-wise Route Builder, Teacher Duties & Vehicle Allocation */

import { dbPut, dbDelete, dbGetAllByIndex } from './db.js';
import {
  state,
  getActiveTrip,
  refreshTrips,
  setActiveTrip,
  setActiveTab,
  setSettingsSubTab,
  setTripsSubTab
} from './state.js';
import { t } from './i18n.js';
import {
  escapeHtml,
  uid,
  cleanMobile,
  isValidMobile,
  formatDateIN,
  formatINR,
  summarizeVehicleDocs,
  calculateTripDays,
  getTripSubmissionCheck,
  showToast,
  openModal,
  confirmDialog
} from './utils.js';

export const DUTY_ROLES = [
  'પ્રવાસ કન્વીનર (Tour Convener)',
  'મુખ્ય પ્રવાસ ઇન્ચાર્જ (Lead)',
  'બસ ઇન્ચાર્જ',
  'મહિલા એસ્કોર્ટ / કન્યા સંભાળ',
  'પ્રાથમિક સારવાર (First-Aid)',
  'હિસાબ અને નાણાં વ્યવસ્થા',
  'શિસ્ત અને QR હાજરી ગણતરી',
  'ભોજન અને વ્યવસ્થાપન',
  'અન્ય જવાબદારી'
];

const DEFAULT_ITEMS_TO_CARRY = [
  'શાળાનો ગણવેશ અને બૂટ',
  'પાણીની બોટલ અને નાસ્તાનો ડબ્બો',
  'શાળા પ્રવાસ ઓળખપત્ર (ID Card)',
  'જરૂરી વ્યક્તિગત દવા (જો હોય તો)'
];

export function openCreateTripModal() {
  const now = new Date();
  const y = now.getFullYear();
  const acYear = now.getMonth() >= 5 ? `${y}-${String(y + 1).slice(-2)}` : `${y - 1}-${String(y).slice(-2)}`;
  const todayIso = now.toISOString().slice(0, 10);

  openModal({
    title: t('quickCreateTripBtn'),
    bodyHtml: `
      <form id="ct-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="ct-title">${escapeHtml(t('tripNameLabel'))} <span class="req">*</span></label>
          <input id="ct-title" class="input" type="text" placeholder="${escapeHtml(t('tripNamePh'))}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="ct-year">${escapeHtml(t('tripYearLabel'))}</label>
          <input id="ct-year" class="input" type="text" value="${escapeHtml(acYear)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="ct-fee">${escapeHtml(t('tripDefaultFeeLabel'))}</label>
          <input id="ct-fee" class="input" type="number" min="0" step="10" value="0" />
        </div>
        <div class="form-group">
          <label class="form-label" for="ct-start">${escapeHtml(t('tripStartLabel'))}</label>
          <input id="ct-start" class="input" type="date" value="${todayIso}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="ct-end">${escapeHtml(t('tripEndLabel'))}</label>
          <input id="ct-end" class="input" type="date" value="${todayIso}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="ct-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="ct-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#ct-cancel').addEventListener('click', close);
      host.querySelector('#ct-save').addEventListener('click', async () => {
        const title = host.querySelector('#ct-title').value.trim();
        if (!title) {
          showToast(t('reqFieldsError'), 'warning');
          host.querySelector('#ct-title').focus();
          return;
        }
        const startDate = host.querySelector('#ct-start').value;
        const endDate = host.querySelector('#ct-end').value || startDate;
        const defaultFee = Math.max(0, Number(host.querySelector('#ct-fee').value) || 0);
        const id = uid('trp');

        await dbPut('trips', {
          id,
          title,
          academicYear: host.querySelector('#ct-year').value.trim() || acYear,
          type: endDate > startDate ? 'overnight' : 'one-day',
          tourScope: 'state',
          parentMeetingDate: '',
          riskyVenue: 'no',
          riskyVenueNote: '',
          startDate,
          endDate,
          gatherTime: '06:00',
          departTime: '06:30',
          returnTime: '20:00',
          defaultFee,
          venues: [],
          itemsToCarry: [...DEFAULT_ITEMS_TO_CARRY],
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
      host.querySelector('#ct-title').focus();
    }
  });
}

function openDuplicateTripModal(sourceTrip) {
  const todayIso = new Date().toISOString().slice(0, 10);
  openModal({
    title: t('duplicateTripModalTitle'),
    bodyHtml: `
      <p class="card-subtitle" style="margin:0 0 14px;">${escapeHtml(t('duplicateTripHint'))}</p>
      <div class="form-grid">
        <div class="form-group full">
          <label class="form-label" for="dup-title">${escapeHtml(t('tripNameLabel'))} <span class="req">*</span></label>
          <input id="dup-title" class="input" type="text" value="${escapeHtml(sourceTrip.title)} (નકલ)" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="dup-start">${escapeHtml(t('tripStartLabel'))}</label>
          <input id="dup-start" class="input" type="date" value="${todayIso}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="dup-end">${escapeHtml(t('tripEndLabel'))}</label>
          <input id="dup-end" class="input" type="date" value="${todayIso}" />
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="dup-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="dup-ok">📋 ${escapeHtml(t('duplicateTripBtn'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#dup-cancel').addEventListener('click', close);
      host.querySelector('#dup-ok').addEventListener('click', async () => {
        const title = host.querySelector('#dup-title').value.trim();
        if (!title) {
          showToast(t('reqFieldsError'), 'warning');
          return;
        }
        const startDate = host.querySelector('#dup-start').value;
        const endDate = host.querySelector('#dup-end').value || startDate;
        const newId = uid('trp');

        const cloned = {
          ...sourceTrip,
          id: newId,
          title,
          startDate,
          endDate,
          type: endDate > startDate ? 'overnight' : 'one-day',
          status: 'planning',
          routeStops: (sourceTrip.routeStops || []).map((st) => ({ ...st, id: uid('stp') })),
          duties: (sourceTrip.duties || []).map((d) => ({ ...d, id: uid('dty') })),
          busIds: [...(sourceTrip.busIds || [])],
          venues: [...(sourceTrip.venues || [])],
          itemsToCarry: [...(sourceTrip.itemsToCarry || DEFAULT_ITEMS_TO_CARRY)],
          seatAssignments: {},
          seatingLocked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await dbPut('trips', cloned);
        await refreshTrips();
        await setActiveTrip(newId);
        close();
        showToast(t('tripDuplicatedOk'), 'success');
      });
    }
  });
}

async function saveTripRecord(updatedTrip) {
  const rec = { ...updatedTrip, updatedAt: new Date().toISOString() };
  await dbPut('trips', rec);
  await refreshTrips();
}

export async function renderTripsView(container) {
  const trip = getActiveTrip();

  if (!trip) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">🗺️</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary" id="trips-first-create">${escapeHtml(t('quickCreateTripBtn'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#trips-first-create').addEventListener('click', openCreateTripModal);
    return;
  }

  const sub = state.tripsSubTab || 'details';
  const stopsCount = (trip.routeStops || []).length;
  const dutiesCount = (trip.duties || []).length;

  container.innerHTML = `
    <div class="card" style="padding:14px 16px;">
      <div class="trip-switcher-bar">
        <div class="form-group" style="flex:1; min-width:220px;">
          <label class="form-label" for="tr-active-sel">${escapeHtml(t('tripSelectLabel'))}</label>
          <select id="tr-active-sel" class="select">
            ${state.trips.map((tr) => `
              <option value="${escapeHtml(tr.id)}" ${tr.id === trip.id ? 'selected' : ''}>
                ${escapeHtml(tr.title)} (${escapeHtml(formatDateIN(tr.startDate))})
              </option>
            `).join('')}
          </select>
        </div>
        <div class="btn-row" style="align-self:flex-end;">
          <button type="button" class="btn btn-primary btn-sm" id="btn-tr-new">${escapeHtml(t('quickCreateTripBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-tr-dup" title="${escapeHtml(t('duplicateTripBtn'))}">📋 ${escapeHtml(t('duplicateTripBtn'))}</button>
          <button type="button" class="btn btn-danger btn-sm" id="btn-tr-del">${escapeHtml(t('delete'))}</button>
        </div>
      </div>
    </div>

    <div class="subtabs" role="tablist">
      <button type="button" class="subtab-btn ${sub === 'details' ? 'active' : ''}" data-tsub="details">
        📝 ${escapeHtml(t('tsub_details'))}
      </button>
      <button type="button" class="subtab-btn ${sub === 'route' ? 'active' : ''}" data-tsub="route">
        📍 ${escapeHtml(t('tsub_route'))} (${stopsCount})
      </button>
      <button type="button" class="subtab-btn ${sub === 'duties' ? 'active' : ''}" data-tsub="duties">
        👩‍🏫 ${escapeHtml(t('tsub_duties'))} (${dutiesCount})
      </button>
    </div>

    <div id="trips-panel"></div>
  `;

  container.querySelector('#tr-active-sel').addEventListener('change', (e) => setActiveTrip(e.target.value));
  container.querySelector('#btn-tr-new').addEventListener('click', openCreateTripModal);
  container.querySelector('#btn-tr-dup').addEventListener('click', () => openDuplicateTripModal(trip));
  container.querySelector('#btn-tr-del').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: t('delete'),
      message: t('deleteTripConfirm'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel')
    });
    if (!ok) return;
    const parts = await dbGetAllByIndex('tripParticipants', 'tripId', trip.id);
    for (const p of parts) {
      await dbDelete('tripParticipants', [p.tripId, p.studentId]);
    }
    await dbDelete('trips', trip.id);
    await refreshTrips();
    showToast(t('deletedOk'), 'info');
  });

  container.querySelectorAll('[data-tsub]').forEach((btn) => {
    btn.addEventListener('click', () => setTripsSubTab(btn.dataset.tsub));
  });

  const panel = container.querySelector('#trips-panel');
  if (sub === 'details') renderTripDetailsSubTab(panel, trip);
  else if (sub === 'route') renderRouteSubTab(panel, trip);
  else renderDutiesSubTab(panel, trip);
}

/* ==================== 1. TRIP OVERVIEW & VEHICLE ASSIGNMENT ==================== */
function renderTripDetailsSubTab(panel, trip) {
  const attendingCnt = state.tripParticipants.filter((p) => p.attending).length;
  const assignedDutiesCnt = (trip.duties || []).length;
  const selectedBusIds = new Set(trip.busIds || []);
  const selectedVehicles = state.vehicles.filter((v) => selectedBusIds.has(v.id));
  const totalCap = selectedVehicles.reduce((acc, v) => acc + (Number(v.capacity) || 0), 0);
  const totalNeededSeats = attendingCnt + assignedDutiesCnt;
  const totalDays = calculateTripDays(trip.startDate, trip.endDate);
  const subCheck = getTripSubmissionCheck(trip.startDate, trip.tourScope || 'state');
  const anyNoFire = selectedVehicles.some((v) => v.hasFireSafety === false);
  const anyNoGps = selectedVehicles.some((v) => v.hasGps === false);

  panel.innerHTML = `
    ${subCheck.tooSoon ? `
      <div class="alert alert-warning">
        <span>⏳ <strong>${escapeHtml(t('deadlineWarnTitle'))}:</strong> ${escapeHtml(
          t('deadlineTooSoonMsg')
            .replace('{req}', String(subCheck.reqDays))
            .replace('{days}', String(subCheck.daysUntil))
        )}</span>
      </div>
    ` : ''}

    ${subCheck.afterFeb ? `
      <div class="alert alert-warning">
        <span>📅 <strong>${escapeHtml(t('deadlineWarnTitle'))}:</strong> ${escapeHtml(t('deadlineFebMsg'))}</span>
      </div>
    ` : ''}

    ${trip.type === 'overnight' ? `
      <div class="alert alert-info">
        <span>🌙 ${escapeHtml(t('overnightHaltTip'))}</span>
      </div>
    ` : ''}

    ${(anyNoFire || anyNoGps) ? `
      <div class="alert alert-danger">
        <span>🧯 ${escapeHtml(t('fireCertWarn'))}</span>
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('tripsHeaderTitle'))}</h2>
        </div>
        <button type="button" class="btn btn-accent btn-sm" id="btn-jump-seating">🚌 ${escapeHtml(t('dashPlanSeating'))}</button>
      </div>

      <form id="trip-details-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="td-title">${escapeHtml(t('tripNameLabel'))} <span class="req">*</span></label>
          <input id="td-title" class="input" type="text" value="${escapeHtml(trip.title || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-year">${escapeHtml(t('tripYearLabel'))}</label>
          <input id="td-year" class="input" type="text" value="${escapeHtml(trip.academicYear || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-type">${escapeHtml(t('tripTypeLabel'))} (${totalDays} ${escapeHtml(t('daysUnit'))})</label>
          <select id="td-type" class="select">
            <option value="one-day" ${trip.type !== 'overnight' ? 'selected' : ''}>${escapeHtml(t('tripTypeOneDay'))}</option>
            <option value="overnight" ${trip.type === 'overnight' ? 'selected' : ''}>${escapeHtml(t('tripTypeOvernight'))}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="td-scope">${escapeHtml(t('tourScopeLabel'))}</label>
          <select id="td-scope" class="select">
            <option value="state" ${(trip.tourScope || 'state') === 'state' ? 'selected' : ''}>${escapeHtml(t('scopeState'))}</option>
            <option value="out-of-state" ${trip.tourScope === 'out-of-state' ? 'selected' : ''}>${escapeHtml(t('scopeOutState'))}</option>
            <option value="foreign" ${trip.tourScope === 'foreign' ? 'selected' : ''}>${escapeHtml(t('scopeForeign'))}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="td-pmeet">${escapeHtml(t('parentMeetingDateLabel'))}</label>
          <input id="td-pmeet" class="input" type="date" value="${escapeHtml(trip.parentMeetingDate || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-start">${escapeHtml(t('tripStartLabel'))}</label>
          <input id="td-start" class="input" type="date" value="${escapeHtml(trip.startDate || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-end">${escapeHtml(t('tripEndLabel'))}</label>
          <input id="td-end" class="input" type="date" value="${escapeHtml(trip.endDate || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-gather">${escapeHtml(t('tripGatherTime'))}</label>
          <input id="td-gather" class="input" type="time" value="${escapeHtml(trip.gatherTime || '06:00')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-depart">${escapeHtml(t('tripDepartTime'))}</label>
          <input id="td-depart" class="input" type="time" value="${escapeHtml(trip.departTime || '06:30')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-return">${escapeHtml(t('tripReturnTime'))}</label>
          <input id="td-return" class="input" type="time" value="${escapeHtml(trip.returnTime || '20:00')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-fee">${escapeHtml(t('tripDefaultFeeLabel'))}</label>
          <input id="td-fee" class="input" type="number" min="0" step="10" value="${Number(trip.defaultFee) || 0}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-status">${escapeHtml(t('tripStatusLabel'))}</label>
          <select id="td-status" class="select">
            <option value="planning" ${(trip.status || 'planning') === 'planning' ? 'selected' : ''}>${escapeHtml(t('statusPlanning'))}</option>
            <option value="approved" ${trip.status === 'approved' ? 'selected' : ''}>${escapeHtml(t('statusApproved'))}</option>
            <option value="live" ${trip.status === 'live' ? 'selected' : ''}>${escapeHtml(t('statusLive'))}</option>
            <option value="completed" ${trip.status === 'completed' ? 'selected' : ''}>${escapeHtml(t('statusCompleted'))}</option>
          </select>
        </div>

        <div class="form-group full">
          <label class="form-label" for="td-venues">${escapeHtml(t('tripVenuesLabel'))}</label>
          <input id="td-venues" class="input" type="text" value="${escapeHtml((trip.venues || []).join(', '))}" placeholder="${escapeHtml(t('tripVenuesPh'))}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="td-risky">${escapeHtml(t('riskyVenueLabel'))}</label>
          <select id="td-risky" class="select">
            <option value="no" ${(trip.riskyVenue || 'no') !== 'yes' ? 'selected' : ''}>${escapeHtml(t('riskyNo'))}</option>
            <option value="yes" ${trip.riskyVenue === 'yes' ? 'selected' : ''}>${escapeHtml(t('riskyYes'))}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="td-risky-note">${escapeHtml(t('riskyNoteLabel'))}</label>
          <input id="td-risky-note" class="input" type="text" value="${escapeHtml(trip.riskyVenueNote || '')}" placeholder="${escapeHtml(t('riskyNotePh'))}" />
        </div>

        <div class="form-group full">
          <label class="form-label" for="td-items">${escapeHtml(t('tripItemsLabel'))}</label>
          <textarea id="td-items" class="textarea" rows="4">${escapeHtml((trip.itemsToCarry || DEFAULT_ITEMS_TO_CARRY).join('\n'))}</textarea>
        </div>

        <div class="form-group full">
          <div class="btn-row">
            <button type="submit" class="btn btn-primary">💾 ${escapeHtml(t('saveTripDetailsBtn'))}</button>
          </div>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHtml(t('tripBusesTitle'))}</h3>
          <p class="card-subtitle">${escapeHtml(t('tripBusesSub'))}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-goto-veh">+ ${escapeHtml(t('goAddVehicleBtn'))}</button>
      </div>

      <div class="btn-row" style="margin-bottom:14px;">
        <span class="badge badge-primary">${escapeHtml(t('assignedBusesCount'))}: ${selectedVehicles.length}</span>
        <span class="badge badge-neutral">${escapeHtml(t('totalBusCapacity'))}: ${totalCap}</span>
        <span class="badge badge-neutral">${escapeHtml(t('attendingLabel'))}: ${attendingCnt}${assignedDutiesCnt ? ` + ${assignedDutiesCnt} ${escapeHtml(t('teacherTag'))}` : ''}</span>
        ${selectedVehicles.length > 0 ? `
          <span class="badge ${totalCap >= totalNeededSeats ? 'badge-success' : 'badge-danger'}">
            ${escapeHtml(totalCap >= totalNeededSeats ? t('capacityOkBadge') : t('capacityShortBadge'))}
          </span>
        ` : ''}
      </div>

      ${state.vehicles.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-desc" style="margin-bottom:12px;">${escapeHtml(t('noSavedVehiclesHint'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-goto-veh-empty">+ ${escapeHtml(t('goAddVehicleBtn'))}</button>
        </div>
      ` : `
        <div class="item-list">
          ${state.vehicles.map((v) => {
            const isSel = selectedBusIds.has(v.id);
            const docSummary = summarizeVehicleDocs(v.docs || {}, trip.startDate || null);
            return `
              <label class="list-card bus-pick-card ${isSel ? 'is-selected' : ''}" style="cursor:pointer; align-items:center;">
                <div style="display:flex; align-items:center; gap:12px; flex:1; min-width:220px;">
                  <input type="checkbox" data-bus-pick="${escapeHtml(v.id)}" ${isSel ? 'checked' : ''} style="width:20px; height:20px; accent-color:#1E3A5F; flex-shrink:0;" />
                  <div class="list-card-main">
                    <div class="list-card-title">
                      <span>🚌 ${escapeHtml(v.label)}</span>
                      <span class="badge badge-primary">${escapeHtml(v.regNo)}</span>
                      <span class="badge badge-neutral">${Number(v.capacity) || 0} Seats</span>
                      ${docSummary.expired > 0 ? `<span class="badge badge-danger">⚠️ ${escapeHtml(t('busDocWarnTrip'))}: ${docSummary.expired}</span>` : ''}
                      ${docSummary.expired === 0 && docSummary.soon > 0 ? `<span class="badge badge-warning">${escapeHtml(t('docSoon'))}: ${docSummary.soon}</span>` : ''}
                    </div>
                    <div class="list-card-meta">
                      ${v.operatorName ? `<span>${escapeHtml(v.operatorName)}</span>` : ''}
                      ${v.driverName ? `<span>Driver: ${escapeHtml(v.driverName)}${v.driverMobile ? ` (${escapeHtml(v.driverMobile)})` : ''}</span>` : ''}
                    </div>
                  </div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#btn-jump-seating')?.addEventListener('click', () => setActiveTab('seating'));
  const goVehicles = () => {
    setSettingsSubTab('vehicles');
    setActiveTab('settings');
  };
  panel.querySelector('#btn-goto-veh')?.addEventListener('click', goVehicles);
  panel.querySelector('#btn-goto-veh-empty')?.addEventListener('click', goVehicles);

  panel.querySelector('#trip-details-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = panel.querySelector('#td-title').value.trim();
    if (!title) {
      showToast(t('reqFieldsError'), 'warning');
      panel.querySelector('#td-title').focus();
      return;
    }
    const venues = panel.querySelector('#td-venues').value
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const itemsToCarry = panel.querySelector('#td-items').value
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    await saveTripRecord({
      ...trip,
      title,
      academicYear: panel.querySelector('#td-year').value.trim(),
      type: panel.querySelector('#td-type').value,
      tourScope: panel.querySelector('#td-scope').value || 'state',
      parentMeetingDate: panel.querySelector('#td-pmeet').value,
      riskyVenue: panel.querySelector('#td-risky').value || 'no',
      riskyVenueNote: panel.querySelector('#td-risky-note').value.trim(),
      startDate: panel.querySelector('#td-start').value,
      endDate: panel.querySelector('#td-end').value || panel.querySelector('#td-start').value,
      gatherTime: panel.querySelector('#td-gather').value,
      departTime: panel.querySelector('#td-depart').value,
      returnTime: panel.querySelector('#td-return').value,
      defaultFee: Math.max(0, Number(panel.querySelector('#td-fee').value) || 0),
      status: panel.querySelector('#td-status').value,
      venues,
      itemsToCarry
    });
    showToast(t('savedOk'), 'success');
  });

  panel.querySelectorAll('[data-bus-pick]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const busId = cb.dataset.busPick;
      const nextIds = new Set(trip.busIds || []);
      if (cb.checked) nextIds.add(busId);
      else nextIds.delete(busId);
      await saveTripRecord({ ...trip, busIds: Array.from(nextIds) });
      showToast(t('savedOk'), 'success');
    });
  });
}

/* ==================== 2. DAY-WISE ROUTE & TIMING BUILDER ==================== */
function computeHaltDuration(arr, dep) {
  if (!arr || !dep) return '';
  const [ah, am] = arr.split(':').map(Number);
  const [dh, dm] = dep.split(':').map(Number);
  if (Number.isNaN(ah) || Number.isNaN(dh)) return '';
  let mins = (dh * 60 + dm) - (ah * 60 + am);
  if (mins <= 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} કલાક ${m} મિનિટ`;
  if (h) return `${h} કલાક`;
  return `${m} મિનિટ`;
}

function renderRouteSubTab(panel, trip) {
  const stops = trip.routeStops || [];

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('routeTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('routeSub'))}</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-add-stop">+ ${escapeHtml(t('addStopBtn'))}</button>
      </div>

      ${stops.length === 0 ? `
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:34px; margin-bottom:8px;">📍</div>
          <p class="empty-state-title">${escapeHtml(t('noStopsTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noStopsDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-stop-empty">+ ${escapeHtml(t('addStopBtn'))}</button>
        </div>
      ` : `
        <div class="route-timeline">
          ${stops.map((st, idx) => `
            <div class="route-stop-card">
              <div class="route-pin">${idx + 1}</div>
              <div class="list-card-main">
                <div class="list-card-title">
                  <span class="badge badge-primary">${escapeHtml(t('dayPrefix'))} ${Number(st.day) || 1}</span>
                  <span>${escapeHtml(st.place)}</span>
                  ${st.halt ? `<span class="badge badge-accent">⏱ ${escapeHtml(st.halt)}</span>` : ''}
                </div>
                <div class="list-card-meta">
                  ${st.arrivalTime ? `<span>આગમન: <strong>${escapeHtml(st.arrivalTime)}</strong></span>` : ''}
                  ${st.departTime ? `<span>પ્રસ્થાન: <strong>${escapeHtml(st.departTime)}</strong></span>` : ''}
                  ${st.activity ? `<span>• ${escapeHtml(st.activity)}</span>` : ''}
                  ${st.contact ? `<span>📞 ${escapeHtml(st.contact)}</span>` : ''}
                </div>
              </div>
              <div class="btn-row">
                <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-move-stop="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Up">↑</button>
                <button type="button" class="icon-btn" style="height:34px; min-width:34px;" data-move-stop="${idx}" data-dir="1" ${idx === stops.length - 1 ? 'disabled' : ''} title="Down">↓</button>
                <button type="button" class="btn btn-secondary btn-sm" data-edit-stop="${escapeHtml(st.id)}">${escapeHtml(t('edit'))}</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-stop="${escapeHtml(st.id)}">${escapeHtml(t('delete'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#btn-add-stop')?.addEventListener('click', () => openStopModal(trip));
  panel.querySelector('#btn-add-stop-empty')?.addEventListener('click', () => openStopModal(trip));

  panel.querySelectorAll('[data-move-stop]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const idx = Number(btn.dataset.moveStop);
      const dir = Number(btn.dataset.dir);
      const target = idx + dir;
      if (target < 0 || target >= stops.length) return;
      const next = [...stops];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      await saveTripRecord({ ...trip, routeStops: next });
    });
  });

  panel.querySelectorAll('[data-edit-stop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = stops.find((x) => x.id === btn.dataset.editStop);
      if (item) openStopModal(trip, item);
    });
  });

  panel.querySelectorAll('[data-del-stop]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = stops.filter((x) => x.id !== btn.dataset.delStop);
      await saveTripRecord({ ...trip, routeStops: next });
      showToast(t('deletedOk'), 'info');
    });
  });
}

function openStopModal(trip, existing = null) {
  const isEdit = Boolean(existing);
  const lastDay = (trip.routeStops || []).slice(-1)[0]?.day || 1;
  const st = existing || {
    id: uid('stp'),
    day: lastDay,
    place: '',
    arrivalTime: '',
    departTime: '',
    halt: '',
    activity: '',
    contact: ''
  };

  openModal({
    title: isEdit ? t('editStopBtn') : t('addStopBtn'),
    bodyHtml: `
      <form id="stop-form" class="form-grid" novalidate>
        <div class="form-group">
          <label class="form-label" for="rs-day">${escapeHtml(t('stopDayLabel'))}</label>
          <input id="rs-day" class="input" type="number" min="1" max="15" value="${Number(st.day) || 1}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="rs-place">${escapeHtml(t('stopPlaceLabel'))} <span class="req">*</span></label>
          <input id="rs-place" class="input" type="text" value="${escapeHtml(st.place)}" placeholder="${escapeHtml(t('stopPlacePh'))}" required />
        </div>
        <div class="form-group">
          <label class="form-label" for="rs-arr">${escapeHtml(t('stopArrivalLabel'))}</label>
          <input id="rs-arr" class="input" type="time" value="${escapeHtml(st.arrivalTime || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="rs-dep">${escapeHtml(t('stopDepartLabel'))}</label>
          <input id="rs-dep" class="input" type="time" value="${escapeHtml(st.departTime || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="rs-halt">${escapeHtml(t('stopHaltLabel'))}</label>
          <input id="rs-halt" class="input" type="text" value="${escapeHtml(st.halt || '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="rs-contact">${escapeHtml(t('stopContactLabel'))}</label>
          <input id="rs-contact" class="input" type="tel" maxlength="12" value="${escapeHtml(st.contact || '')}" />
        </div>
        <div class="form-group full">
          <label class="form-label" for="rs-act">${escapeHtml(t('stopActivityLabel'))}</label>
          <input id="rs-act" class="input" type="text" value="${escapeHtml(st.activity || '')}" placeholder="${escapeHtml(t('stopActivityPh'))}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="rs-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="rs-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      const arrEl = host.querySelector('#rs-arr');
      const depEl = host.querySelector('#rs-dep');
      const haltEl = host.querySelector('#rs-halt');
      const autoCalc = () => {
        const calc = computeHaltDuration(arrEl.value, depEl.value);
        if (calc) haltEl.value = calc;
      };
      arrEl.addEventListener('change', autoCalc);
      depEl.addEventListener('change', autoCalc);

      host.querySelector('#rs-cancel').addEventListener('click', close);
      host.querySelector('#rs-save').addEventListener('click', async () => {
        const place = host.querySelector('#rs-place').value.trim();
        if (!place) {
          showToast(t('reqFieldsError'), 'warning');
          host.querySelector('#rs-place').focus();
          return;
        }
        const rec = {
          id: st.id,
          day: Math.max(1, Number(host.querySelector('#rs-day').value) || 1),
          place,
          arrivalTime: arrEl.value,
          departTime: depEl.value,
          halt: haltEl.value.trim(),
          activity: host.querySelector('#rs-act').value.trim(),
          contact: host.querySelector('#rs-contact').value.trim()
        };
        const current = [...(trip.routeStops || [])];
        const idx = current.findIndex((x) => x.id === st.id);
        if (idx >= 0) current[idx] = rec;
        else current.push(rec);
        await saveTripRecord({ ...trip, routeStops: current });
        close();
        showToast(t('savedOk'), 'success');
      });
      host.querySelector('#rs-place').focus();
    }
  });
}

/* ==================== 3. TEACHER DUTY ALLOCATION & SAFETY CHECKS ==================== */
function renderDutiesSubTab(panel, trip) {
  const duties = trip.duties || [];
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const attendingStudents = state.students.filter((s) => pMap.get(s.id)?.attending);
  const attendingCnt = attendingStudents.length;
  const girlsCnt = attendingStudents.filter((s) => s.gender === 'F').length;

  const ratio = Math.max(5, Number(state.meta?.ratioPerTeacher) || 15);
  const minTeachers = attendingCnt > 0 ? Math.max(1, Math.ceil(attendingCnt / ratio)) : 1;
  const assignedUnique = new Set(duties.map((d) => d.teacherId).filter(Boolean));
  const assignedCount = assignedUnique.size;
  const ratioOk = assignedCount >= minTeachers;

  const assignedTeachers = Array.from(assignedUnique)
    .map((id) => state.teachers.find((tr) => tr.id === id))
    .filter(Boolean);
  const hasFemaleEscort = assignedTeachers.some((tr) => tr.gender === 'F');

  const assignedBusList = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));

  panel.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('dutiesTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('dutiesSub'))}</p>
        </div>
        ${state.teachers.length > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btn-add-duty">+ ${escapeHtml(t('addDutyBtn'))}</button>` : ''}
      </div>

      <div class="grid-2" style="margin-bottom:14px;">
        <div class="alert ${ratioOk ? 'alert-success' : 'alert-warning'}" style="margin:0;">
          <div>
            <strong>${ratioOk ? '✅' : '⚠️'} ${escapeHtml(ratioOk ? t('ratioCheckOk') : t('ratioCheckWarn'))}</strong>
            <div style="font-size:12.5px; margin-top:3px;">
              ${escapeHtml(t('ratioDetailPrefix'))}: 1 : ${ratio} ·
              ${escapeHtml(t('attendingLabel'))}: ${attendingCnt} ·
              ${escapeHtml(t('minTeachersNeeded'))}: <strong>${minTeachers}</strong> ·
              ${escapeHtml(t('assignedTeachersLabel'))}: <strong>${assignedCount}</strong>
            </div>
          </div>
        </div>

        <div class="alert ${girlsCnt === 0 || hasFemaleEscort ? 'alert-success' : 'alert-danger'}" style="margin:0;">
          <div>
            <strong>${girlsCnt === 0 || hasFemaleEscort ? '✅' : '🚨'} ${escapeHtml(girlsCnt === 0 || hasFemaleEscort ? t('femaleEscortOk') : t('femaleEscortWarn'))}</strong>
            <div style="font-size:12.5px; margin-top:3px;">
              ${escapeHtml(t('girlsParticipatingLabel'))}: <strong>${girlsCnt}</strong>
              ${girlsCnt > 0 && !hasFemaleEscort ? ` — ${escapeHtml(t('femaleEscortDesc'))}` : ''}
            </div>
          </div>
        </div>
      </div>

      ${state.teachers.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-desc" style="margin-bottom:12px;">${escapeHtml(t('noTeachersMasterHint'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-goto-teachers">+ ${escapeHtml(t('addTeacher'))}</button>
        </div>
      ` : duties.length === 0 ? `
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:34px; margin-bottom:8px;">👩‍🏫</div>
          <p class="empty-state-title">${escapeHtml(t('noDutiesTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noDutiesDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btn-add-duty-empty">+ ${escapeHtml(t('addDutyBtn'))}</button>
        </div>
      ` : `
        <div class="item-list">
          ${duties.map((d) => {
            const tr = state.teachers.find((x) => x.id === d.teacherId);
            const bus = state.vehicles.find((v) => v.id === d.busId);
            return `
              <div class="list-card" style="align-items:center;">
                <div class="list-card-main">
                  <div class="list-card-title">
                    <span>${escapeHtml(tr?.name || '—')}</span>
                    <span class="badge badge-primary">${escapeHtml(d.role)}</span>
                    ${tr?.gender === 'F' ? `<span class="badge badge-success">${escapeHtml(t('genderFemale'))}</span>` : ''}
                    ${bus ? `<span class="badge badge-neutral">🚌 ${escapeHtml(bus.label)}</span>` : ''}
                  </div>
                  <div class="list-card-meta">
                    ${tr?.designation ? `<span>${escapeHtml(tr.designation)}</span>` : ''}
                    ${tr?.mobile ? `<span>📞 ${escapeHtml(tr.mobile)}</span>` : ''}
                    ${d.notes ? `<span>• ${escapeHtml(d.notes)}</span>` : ''}
                  </div>
                </div>
                <div class="btn-row">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-duty="${escapeHtml(d.id)}">${escapeHtml(t('edit'))}</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-duty="${escapeHtml(d.id)}">${escapeHtml(t('delete'))}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </div>
  `;

  panel.querySelector('#btn-goto-teachers')?.addEventListener('click', () => {
    setSettingsSubTab('teachers');
    setActiveTab('settings');
  });
  panel.querySelector('#btn-add-duty')?.addEventListener('click', () => openDutyModal(trip, assignedBusList));
  panel.querySelector('#btn-add-duty-empty')?.addEventListener('click', () => openDutyModal(trip, assignedBusList));

  panel.querySelectorAll('[data-edit-duty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = duties.find((x) => x.id === btn.dataset.editDuty);
      if (item) openDutyModal(trip, assignedBusList, item);
    });
  });

  panel.querySelectorAll('[data-del-duty]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = duties.filter((x) => x.id !== btn.dataset.delDuty);
      await saveTripRecord({ ...trip, duties: next });
      showToast(t('deletedOk'), 'info');
    });
  });
}

function openDutyModal(trip, assignedBusList, existing = null) {
  const isEdit = Boolean(existing);
  const activeTeachers = state.teachers.filter((x) => x.active !== false);
  const d = existing || {
    id: uid('dty'),
    teacherId: activeTeachers[0]?.id || '',
    role: DUTY_ROLES[0],
    busId: assignedBusList[0]?.id || '',
    notes: ''
  };

  openModal({
    title: isEdit ? t('editDutyBtn') : t('addDutyBtn'),
    bodyHtml: `
      <form id="duty-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="dm-teacher">${escapeHtml(t('selectTeacherLabel'))} <span class="req">*</span></label>
          <select id="dm-teacher" class="select">
            ${activeTeachers.map((tr) => `
              <option value="${escapeHtml(tr.id)}" ${d.teacherId === tr.id ? 'selected' : ''}>
                ${escapeHtml(tr.name)} (${escapeHtml(tr.gender === 'F' ? t('genderFemale') : t('genderMale'))}${tr.designation ? ` · ${escapeHtml(tr.designation)}` : ''})
              </option>
            `).join('')}
          </select>
        </div>

        <div class="form-group full">
          <label class="form-label" for="dm-role">${escapeHtml(t('dutyRoleLabel'))} <span class="req">*</span></label>
          <input id="dm-role" class="input" list="duty-role-list" type="text" value="${escapeHtml(d.role)}" required />
          <datalist id="duty-role-list">
            ${DUTY_ROLES.map((r) => `<option value="${escapeHtml(r)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="form-group full">
          <label class="form-label" for="dm-bus">${escapeHtml(t('dutyBusLabel'))}</label>
          <select id="dm-bus" class="select">
            <option value="">${escapeHtml(t('dutyAllBuses'))}</option>
            ${assignedBusList.map((v) => `
              <option value="${escapeHtml(v.id)}" ${d.busId === v.id ? 'selected' : ''}>
                ${escapeHtml(v.label)} (${escapeHtml(v.regNo)})
              </option>
            `).join('')}
          </select>
        </div>

        <div class="form-group full">
          <label class="form-label" for="dm-notes">${escapeHtml(t('dutyNotesLabel'))}</label>
          <input id="dm-notes" class="input" type="text" value="${escapeHtml(d.notes || '')}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="dm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="dm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#dm-cancel').addEventListener('click', close);
      host.querySelector('#dm-save').addEventListener('click', async () => {
        const teacherId = host.querySelector('#dm-teacher').value;
        const role = host.querySelector('#dm-role').value.trim();
        if (!teacherId || !role) {
          showToast(t('reqFieldsError'), 'warning');
          return;
        }
        const rec = {
          id: d.id,
          teacherId,
          role,
          busId: host.querySelector('#dm-bus').value,
          notes: host.querySelector('#dm-notes').value.trim()
        };
        const current = [...(trip.duties || [])];
        const idx = current.findIndex((x) => x.id === d.id);
        if (idx >= 0) current[idx] = rec;
        else current.push(rec);
        await saveTripRecord({ ...trip, duties: current });
        close();
        showToast(t('savedOk'), 'success');
      });
    }
  });
}
