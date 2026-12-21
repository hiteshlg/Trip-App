/* Shala Pravas PWA — Bus Seating Planner, Buddy Pairing, Tap-to-Swap & Gujarati A4 PDF Exports */

import { dbPut } from './db.js';
import {
  state,
  getActiveTrip,
  refreshTrips,
  refreshTripParticipants,
  setActiveTab,
  setTripsSubTab
} from './state.js';
import { t } from './i18n.js';
import {
  APP_CREDIT,
  escapeHtml,
  formatDateIN,
  toGuDigits,
  showToast,
  confirmDialog
} from './utils.js';

// Transient UI state for seating view
const uiSeat = {
  activeBusId: '',
  splitMode: 'left-right', // 'left-right' | 'front-back'
  sortOrder: 'std-roll',   // 'std-roll' | 'name'
  selectedSeat: null,      // { busId, seatNo }
  selectedUnseatedId: null
};

/* ==================== 1. VEHICLE LAYOUT GEOMETRY ENGINE ==================== */
export function buildBusLayout(vehicle) {
  const preset = vehicle?.layoutPreset || 'bus-2x3-52';
  const targetCap = Math.max(4, Number(vehicle?.capacity) || 40);

  let leftCols = 2;
  let rightCols = 2;
  let rearSize = 4;

  if (preset === 'cruiser-15') {
    leftCols = 1;
    rightCols = 2;
    rearSize = targetCap >= 15 ? 3 : 0;
  } else if (preset === 'minibus-28') {
    leftCols = 2;
    rightCols = 2;
    rearSize = 4;
  } else if (preset === 'bus-2x2-40') {
    leftCols = 2;
    rightCols = 2;
    rearSize = 4;
  } else if (preset === 'bus-2x3-52') {
    leftCols = 2;
    rightCols = 3;
    rearSize = 5;
  } else if (preset === 'custom') {
    const cl = vehicle?.customLayout || {};
    leftCols = Math.min(3, Math.max(1, Number(cl.leftCols) || 2));
    rightCols = Math.min(3, Math.max(1, Number(cl.rightCols) || 2));
    rearSize = cl.rearBench ? 5 : 0;
  }

  const perRow = leftCols + rightCols;
  const useRear = rearSize > 0 && targetCap > perRow + rearSize;
  const mainCap = useRear ? targetCap - rearSize : targetCap;
  const numRows = Math.ceil(mainCap / perRow);

  const rows = [];
  const allSeats = [];
  let seatNum = 1;

  for (let r = 0; r < numRows; r++) {
    const left = [];
    const right = [];
    for (let c = 0; c < leftCols; c++) {
      if (seatNum <= mainCap) {
        const s = { seatNo: seatNum, row: r, side: 'L', col: c, benchKey: `r${r}_L` };
        left.push(s);
        allSeats.push(s);
        seatNum++;
      }
    }
    for (let c = 0; c < rightCols; c++) {
      if (seatNum <= mainCap) {
        const s = { seatNo: seatNum, row: r, side: 'R', col: c, benchKey: `r${r}_R` };
        right.push(s);
        allSeats.push(s);
        seatNum++;
      }
    }
    rows.push({ rowIndex: r, left, right });
  }

  const rearBench = [];
  if (useRear) {
    for (let c = 0; c < rearSize; c++) {
      if (seatNum <= targetCap) {
        const s = { seatNo: seatNum, row: numRows, side: 'REAR', col: c, benchKey: 'REAR' };
        rearBench.push(s);
        allSeats.push(s);
        seatNum++;
      }
    }
  }

  return { leftCols, rightCols, rows, rearBench, allSeats, capacity: allSeats.length };
}

/* ==================== 2. BUDDY PAIRING & SYNC TO INDEXEDDB ==================== */
function computeBuddiesForTrip(trip, vehicles, assignments) {
  // Returns Map<studentId, { busId, seatNo, buddyId }>
  const stuPlacement = new Map();

  for (const v of vehicles) {
    const layout = buildBusLayout(v);
    const busMap = assignments[v.id] || {};

    // Group seated students by benchKey (same bench side on same row)
    const benches = new Map();
    for (const seat of layout.allSeats) {
      const occ = busMap[String(seat.seatNo)];
      if (occ && occ.kind === 'student' && occ.id) {
        if (!benches.has(seat.benchKey)) benches.set(seat.benchKey, []);
        benches.get(seat.benchKey).push({ seatNo: seat.seatNo, studentId: occ.id });
      }
    }

    for (const group of benches.values()) {
      for (let i = 0; i < group.length; i++) {
        const cur = group[i];
        let buddyId = '';
        if (group.length === 2) {
          buddyId = group[1 - i].studentId;
        } else if (group.length >= 3) {
          // Pair adjacent seatmates (0<->1, 2<->1 or 2<->3, etc.)
          if (i % 2 === 0 && i + 1 < group.length) buddyId = group[i + 1].studentId;
          else if (i % 2 === 1) buddyId = group[i - 1].studentId;
          else if (i > 0) buddyId = group[i - 1].studentId;
        }
        stuPlacement.set(cur.studentId, {
          busId: v.id,
          seatNo: String(cur.seatNo),
          buddyId
        });
      }
    }
  }

  return stuPlacement;
}

async function persistSeatingAndBuddies(trip, vehicles, nextAssignments, lockedFlag = trip.seatingLocked) {
  const placements = computeBuddiesForTrip(trip, vehicles, nextAssignments);

  // Sync every participant for this trip
  for (const p of state.tripParticipants) {
    const pl = placements.get(p.studentId);
    const nextBusId = pl ? pl.busId : '';
    const nextSeatNo = pl ? pl.seatNo : '';
    const nextBuddyId = pl ? pl.buddyId : '';
    if (p.busId !== nextBusId || p.seatNo !== nextSeatNo || p.buddyId !== nextBuddyId) {
      await dbPut('tripParticipants', {
        ...p,
        busId: nextBusId,
        seatNo: nextSeatNo,
        buddyId: nextBuddyId,
        updatedAt: new Date().toISOString()
      });
    }
  }

  await dbPut('trips', {
    ...trip,
    seatAssignments: nextAssignments,
    seatingLocked: Boolean(lockedFlag),
    updatedAt: new Date().toISOString()
  });

  await refreshTrips();
  await refreshTripParticipants(trip.id);
}

/* ==================== 3. AUTO-ASSIGN ALGORITHM ==================== */
function sortStudentPool(list, sortOrder) {
  return [...list].sort((a, b) => {
    if (sortOrder === 'name') {
      return String(a.name || '').localeCompare(String(b.name || ''), 'gu');
    }
    const stdCmp = String(a.std || '').localeCompare(String(b.std || ''), 'en', { numeric: true });
    if (stdCmp !== 0) return stdCmp;
    const divCmp = String(a.div || '').localeCompare(String(b.div || ''), 'en', { numeric: true });
    if (divCmp !== 0) return divCmp;
    const rollCmp = String(a.rollOrGr || '').localeCompare(String(b.rollOrGr || ''), 'en', { numeric: true });
    if (rollCmp !== 0) return rollCmp;
    return String(a.name || '').localeCompare(String(b.name || ''), 'gu');
  });
}

function runAutoSeating(trip, vehicles, splitMode, sortOrder) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const attending = state.students.filter((s) => pMap.get(s.id)?.attending);

  const girlsQueue = sortStudentPool(attending.filter((s) => s.gender === 'F'), sortOrder);
  const boysQueue = sortStudentPool(attending.filter((s) => s.gender !== 'F'), sortOrder);

  // Deduplicate assigned teachers per bus
  const duties = trip.duties || [];
  const busTeachers = new Map();
  vehicles.forEach((v) => busTeachers.set(v.id, []));
  const generalTeachers = [];
  const seenTeachers = new Set();

  for (const d of duties) {
    if (!d.teacherId || seenTeachers.has(d.teacherId)) continue;
    seenTeachers.add(d.teacherId);
    if (d.busId && busTeachers.has(d.busId)) {
      busTeachers.get(d.busId).push(d.teacherId);
    } else {
      generalTeachers.push(d.teacherId);
    }
  }
  // Spread general teachers across buses round-robin
  generalTeachers.forEach((tid, i) => {
    if (vehicles.length > 0) {
      const targetBus = vehicles[i % vehicles.length].id;
      busTeachers.get(targetBus).push(tid);
    }
  });

  const assignments = {};

  for (const v of vehicles) {
    const layout = buildBusLayout(v);
    const busMap = {};
    const occupied = new Set();

    // 1. Reserve front seats for this bus's teachers
    const tList = busTeachers.get(v.id) || [];
    for (const tid of tList) {
      const freeSeat = layout.allSeats.find((s) => !occupied.has(s.seatNo));
      if (freeSeat) {
        busMap[String(freeSeat.seatNo)] = { kind: 'teacher', id: tid };
        occupied.add(freeSeat.seatNo);
      }
    }

    const freeSeats = layout.allSeats.filter((s) => !occupied.has(s.seatNo));

    if (splitMode === 'left-right') {
      // Girls on Left (L) side across aisle, Boys on Right (R) side + rear bench
      const leftSeats = freeSeats.filter((s) => s.side === 'L');
      const rightSeats = freeSeats.filter((s) => s.side === 'R');
      const rearSeats = freeSeats.filter((s) => s.side === 'REAR');

      for (const s of leftSeats) {
        if (girlsQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: girlsQueue.shift().id };
          occupied.add(s.seatNo);
        }
      }
      for (const s of rightSeats) {
        if (boysQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: boysQueue.shift().id };
          occupied.add(s.seatNo);
        }
      }
      // Fill rear bench and any remaining empty seats cleanly (girls first, then boys)
      const remainingSeats = [...rearSeats, ...leftSeats, ...rightSeats].filter((s) => !occupied.has(s.seatNo));
      for (const s of remainingSeats) {
        if (girlsQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: girlsQueue.shift().id };
          occupied.add(s.seatNo);
        } else if (boysQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: boysQueue.shift().id };
          occupied.add(s.seatNo);
        }
      }
    } else {
      // Front-Back split: Girls in front student rows, Boys from rear forward / after girls
      for (const s of freeSeats) {
        if (girlsQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: girlsQueue.shift().id };
          occupied.add(s.seatNo);
        }
      }
      const boySeats = freeSeats.filter((s) => !occupied.has(s.seatNo));
      for (const s of boySeats) {
        if (boysQueue.length > 0) {
          busMap[String(s.seatNo)] = { kind: 'student', id: boysQueue.shift().id };
          occupied.add(s.seatNo);
        }
      }
    }

    assignments[v.id] = busMap;
  }

  return assignments;
}

/* ==================== 4. MAIN SEATING VIEW ==================== */
export async function renderSeatingView(container) {
  const trip = getActiveTrip();
  if (!trip) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">🚌</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="seat-go-trips">${escapeHtml(t('tab_trips'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#seat-go-trips').addEventListener('click', () => setActiveTab('trips'));
    return;
  }

  const assignedVehicles = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));
  if (assignedVehicles.length === 0) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">🚌</div>
          <p class="empty-state-title">${escapeHtml(t('noBusAssignedTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noBusAssignedDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="seat-go-assign">${escapeHtml(t('goAssignBusBtn'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#seat-go-assign').addEventListener('click', () => {
      setTripsSubTab('details');
      setActiveTab('trips');
    });
    return;
  }

  if (!uiSeat.activeBusId || !assignedVehicles.some((v) => v.id === uiSeat.activeBusId)) {
    uiSeat.activeBusId = assignedVehicles[0].id;
  }

  const activeBus = assignedVehicles.find((v) => v.id === uiSeat.activeBusId) || assignedVehicles[0];
  const layout = buildBusLayout(activeBus);
  const assignments = trip.seatAssignments || {};
  const busMap = assignments[activeBus.id] || {};
  const locked = Boolean(trip.seatingLocked);

  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const stuMap = new Map(state.students.map((s) => [s.id, s]));
  const tchMap = new Map(state.teachers.map((tr) => [tr.id, tr]));

  const attendingStudents = state.students.filter((s) => pMap.get(s.id)?.attending);
  const seatedStudentIds = new Set();
  for (const v of assignedVehicles) {
    const bm = assignments[v.id] || {};
    Object.values(bm).forEach((occ) => {
      if (occ?.kind === 'student' && occ.id) seatedStudentIds.add(occ.id);
    });
  }
  const unseatedStudents = attendingStudents.filter((s) => !seatedStudentIds.has(s.id));
  const totalBusCap = assignedVehicles.reduce((acc, v) => acc + buildBusLayout(v).capacity, 0);
  const pendingConsentSeated = attendingStudents.filter(
    (s) => seatedStudentIds.has(s.id) && !pMap.get(s.id)?.consentReceived
  ).length;

  // Bus-specific counts
  let busBoys = 0, busGirls = 0, busTeachersCnt = 0;
  Object.values(busMap).forEach((occ) => {
    if (occ?.kind === 'teacher') busTeachersCnt++;
    else if (occ?.kind === 'student') {
      const s = stuMap.get(occ.id);
      if (s?.gender === 'F') busGirls++;
      else if (s) busBoys++;
    }
  });

  const renderSeatButton = (seatObj) => {
    const key = String(seatObj.seatNo);
    const occ = busMap[key];
    const isSel = uiSeat.selectedSeat && uiSeat.selectedSeat.busId === activeBus.id && uiSeat.selectedSeat.seatNo === key;

    let cls = 'seat-empty';
    let nameLine = t('emptySeatLabel');
    let subLine = '';

    if (occ?.kind === 'teacher') {
      const tr = tchMap.get(occ.id);
      cls = 'seat-teacher';
      nameLine = tr?.name || t('teacherTag');
      subLine = t('teacherTag');
    } else if (occ?.kind === 'student') {
      const st = stuMap.get(occ.id);
      cls = st?.gender === 'F' ? 'seat-girl' : 'seat-boy';
      nameLine = st?.name || '—';
      const p = pMap.get(occ.id);
      const buddy = p?.buddyId ? stuMap.get(p.buddyId) : null;
      const buddyFirst = buddy ? String(buddy.name).split(/\s+/)[0] : '';
      subLine = `${st?.std || ''}${st?.div ? `-${st.div}` : ''}${buddyFirst ? ` · 🤝 ${buddyFirst}` : ''}`;
    }

    return `
      <button type="button" class="seat-tile ${cls} ${isSel ? 'is-selected' : ''}" data-seat-no="${key}" ${locked ? 'disabled' : ''}>
        <span class="seat-num">${seatObj.seatNo}</span>
        <span class="seat-name">${escapeHtml(nameLine)}</span>
        ${subLine ? `<span class="seat-sub">${escapeHtml(subLine)}</span>` : ''}
      </button>
    `;
  };

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(t('seatingTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(trip.title)} · ${escapeHtml(formatDateIN(trip.startDate))}</p>
        </div>
        <div class="btn-row">
          <span class="badge ${locked ? 'badge-success' : 'badge-warning'}">
            ${locked ? '🔒' : '✏️'} ${escapeHtml(locked ? t('seatingLockedBadge') : t('seatingUnlockedBadge'))}
          </span>
          <button type="button" class="btn ${locked ? 'btn-secondary' : 'btn-primary'} btn-sm" id="btn-toggle-lock">
            ${locked ? '🔓' : '🔒'} ${escapeHtml(locked ? t('unlockSeatingBtn') : t('lockSeatingBtn'))}
          </button>
        </div>
      </div>

      ${assignedVehicles.length > 1 ? `
        <div class="subtabs" style="margin-bottom:14px;">
          ${assignedVehicles.map((v) => `
            <button type="button" class="subtab-btn ${v.id === activeBus.id ? 'active' : ''}" data-bus-tab="${escapeHtml(v.id)}">
              🚌 ${escapeHtml(v.label)} (${escapeHtml(v.regNo)})
            </button>
          `).join('')}
        </div>
      ` : ''}

      <div class="grid-4" style="margin-bottom:14px;">
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(activeBus.label)}</div>
          <div class="stat-value" style="font-size:18px;">${escapeHtml(activeBus.regNo)}</div>
          <div class="stat-meta">${layout.capacity} Seats</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('seatedSummaryLabel'))}</div>
          <div class="stat-value" style="font-size:21px;">${seatedStudentIds.size}/${attendingStudents.length}</div>
          <div class="stat-meta">${escapeHtml(t('boyShort'))}: ${busBoys} · ${escapeHtml(t('girlShort'))}: ${busGirls}</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('unseatedSummaryLabel'))}</div>
          <div class="stat-value" style="font-size:21px; color:${unseatedStudents.length > 0 ? '#B45309' : '#15803D'};">${unseatedStudents.length}</div>
          <div class="stat-meta">${escapeHtml(t('totalBusCapacity'))}: ${totalBusCap}</div>
        </div>
        <div class="stat-card" style="padding:12px;">
          <div class="stat-label">${escapeHtml(t('teacherTag'))}</div>
          <div class="stat-value" style="font-size:21px;">${busTeachersCnt}</div>
          <div class="stat-meta">${escapeHtml(activeBus.driverName || '—')}</div>
        </div>
      </div>

      ${locked ? `
        <div class="alert alert-info">
          <span>🔒 ${escapeHtml(t('seatingLockedHint'))}</span>
        </div>
      ` : `
        <div class="form-grid" style="margin-bottom:12px;">
          <div class="form-group">
            <label class="form-label" for="seat-split">${escapeHtml(t('splitModeLabel'))}</label>
            <select id="seat-split" class="select">
              <option value="left-right" ${uiSeat.splitMode === 'left-right' ? 'selected' : ''}>${escapeHtml(t('splitLeftRight'))}</option>
              <option value="front-back" ${uiSeat.splitMode === 'front-back' ? 'selected' : ''}>${escapeHtml(t('splitFrontBack'))}</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="seat-sort">${escapeHtml(t('sortOrderLabel'))}</label>
            <select id="seat-sort" class="select">
              <option value="std-roll" ${uiSeat.sortOrder === 'std-roll' ? 'selected' : ''}>${escapeHtml(t('sortStdRoll'))}</option>
              <option value="name" ${uiSeat.sortOrder === 'name' ? 'selected' : ''}>${escapeHtml(t('sortNameAz'))}</option>
            </select>
          </div>
        </div>

        <div class="btn-row" style="margin-bottom:14px;">
          <button type="button" class="btn btn-primary btn-sm" id="btn-auto-seat">✨ ${escapeHtml(t('autoAssignBtn'))}</button>
          <button type="button" class="btn btn-danger btn-sm" id="btn-clear-seat">🗑 ${escapeHtml(t('clearSeatsBtn'))}</button>
          <button type="button" class="btn btn-accent btn-sm" id="btn-pdf-map">🗺️ ${escapeHtml(t('downloadMapPdfBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-pdf-stickers">🏷️ ${escapeHtml(t('downloadStickersPdfBtn'))}</button>
        </div>
      `}

      ${locked ? `
        <div class="btn-row" style="margin-bottom:14px;">
          <button type="button" class="btn btn-accent btn-sm" id="btn-pdf-map">🗺️ ${escapeHtml(t('downloadMapPdfBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-pdf-stickers">🏷️ ${escapeHtml(t('downloadStickersPdfBtn'))}</button>
        </div>
      ` : ''}

      ${uiSeat.selectedSeat && !locked ? `
        <div class="alert alert-info" style="align-items:center; justify-content:space-between; flex-wrap:wrap;">
          <span>🔄 <strong>#${escapeHtml(uiSeat.selectedSeat.seatNo)}</strong> — ${escapeHtml(t('swapActiveHint'))}</span>
          <div class="btn-row">
            ${busMap[uiSeat.selectedSeat.seatNo] ? `<button type="button" class="btn btn-danger btn-sm" id="btn-unseat-sel">${escapeHtml(t('unseatBtn'))}</button>` : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-swap">${escapeHtml(t('cancelSwapBtn'))}</button>
          </div>
        </div>
      ` : ''}

      ${uiSeat.selectedUnseatedId && !locked ? `
        <div class="alert alert-success" style="align-items:center; justify-content:space-between; flex-wrap:wrap;">
          <span>👆 <strong>${escapeHtml(stuMap.get(uiSeat.selectedUnseatedId)?.name || '')}</strong> — ${escapeHtml(t('unseatedHint'))}</span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-unseated">${escapeHtml(t('cancel'))}</button>
        </div>
      ` : ''}

      <div class="seat-legend">
        <span class="legend-chip"><span class="legend-dot dot-boy"></span>${escapeHtml(t('legendBoy'))}</span>
        <span class="legend-chip"><span class="legend-dot dot-girl"></span>${escapeHtml(t('legendGirl'))}</span>
        <span class="legend-chip"><span class="legend-dot dot-teacher"></span>${escapeHtml(t('legendTeacher'))}</span>
        <span class="legend-chip"><span class="legend-dot dot-empty"></span>${escapeHtml(t('legendEmpty'))}</span>
      </div>

      <!-- Visual Bus Cabin (Indian Left-Side Driving: Entry Door Left, Driver Right) -->
      <div class="bus-cabin">
        <div class="bus-front-bar">
          <div class="bus-door-badge">🚪 ${escapeHtml(t('entryDoorLabel'))}</div>
          <div class="bus-windshield-label">${escapeHtml(activeBus.regNo)}</div>
          <div class="bus-driver-badge">☸️ ${escapeHtml(t('driverCabinLabel'))}</div>
        </div>

        <div class="bus-rows">
          ${layout.rows.map((row) => `
            <div class="bus-row" style="grid-template-columns: repeat(${layout.leftCols}, minmax(0, 1fr)) 22px repeat(${layout.rightCols}, minmax(0, 1fr));">
              ${row.left.map((s) => renderSeatButton(s)).join('')}
              <div class="bus-aisle"><span>${row.rowIndex + 1}</span></div>
              ${row.right.map((s) => renderSeatButton(s)).join('')}
            </div>
          `).join('')}

          ${layout.rearBench.length > 0 ? `
            <div class="bus-rear-label">${escapeHtml(t('rearBenchLabel'))}</div>
            <div class="bus-row bus-rear-row" style="grid-template-columns: repeat(${layout.rearBench.length}, minmax(0, 1fr));">
              ${layout.rearBench.map((s) => renderSeatButton(s)).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">${escapeHtml(t('unseatedStudentsTitle'))} (${unseatedStudents.length})</h3>
          ${unseatedStudents.length > 0 ? `<p class="card-subtitle">${escapeHtml(t('unseatedHint'))}</p>` : ''}
        </div>
      </div>
      ${unseatedStudents.length === 0 ? `
        <div class="alert alert-success" style="margin:0;">✅ ${escapeHtml(t('allSeatedMsg'))}</div>
      ` : `
        <div class="unseated-pool">
          ${unseatedStudents.map((s) => `
            <button type="button" class="unseated-chip ${s.gender === 'F' ? 'chip-girl' : 'chip-boy'} ${uiSeat.selectedUnseatedId === s.id ? 'is-picked' : ''}" data-unseated-id="${escapeHtml(s.id)}" ${locked ? 'disabled' : ''}>
              <span>${escapeHtml(s.name)}</span>
              <span class="chip-meta">${escapeHtml(s.std || '')}${s.div ? `-${escapeHtml(s.div)}` : ''}</span>
            </button>
          `).join('')}
        </div>
      `}
    </div>
  `;

  // Wire bus switcher tabs
  container.querySelectorAll('[data-bus-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiSeat.activeBusId = btn.dataset.busTab;
      uiSeat.selectedSeat = null;
      renderSeatingView(container);
    });
  });

  container.querySelector('#seat-split')?.addEventListener('change', (e) => {
    uiSeat.splitMode = e.target.value;
  });
  container.querySelector('#seat-sort')?.addEventListener('change', (e) => {
    uiSeat.sortOrder = e.target.value;
  });

  // Auto-Assign
  container.querySelector('#btn-auto-seat')?.addEventListener('click', async () => {
    const next = runAutoSeating(trip, assignedVehicles, uiSeat.splitMode, uiSeat.sortOrder);
    uiSeat.selectedSeat = null;
    uiSeat.selectedUnseatedId = null;
    await persistSeatingAndBuddies(trip, assignedVehicles, next, false);
    showToast(t('autoAssignedOk'), 'success');
  });

  // Clear Seats
  container.querySelector('#btn-clear-seat')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: t('clearSeatsBtn'),
      message: t('confirmDelete'),
      confirmLabel: t('clearSeatsBtn'),
      cancelLabel: t('cancel')
    });
    if (!ok) return;
    uiSeat.selectedSeat = null;
    uiSeat.selectedUnseatedId = null;
    await persistSeatingAndBuddies(trip, assignedVehicles, {}, false);
    showToast(t('seatsClearedOk'), 'info');
  });

  // Lock / Unlock with capacity + consent checks
  container.querySelector('#btn-toggle-lock')?.addEventListener('click', async () => {
    if (locked) {
      await persistSeatingAndBuddies(trip, assignedVehicles, assignments, false);
      showToast(t('seatingUnlockedBadge'), 'info');
      return;
    }
    if (attendingStudents.length > totalBusCap) {
      showToast(t('overflowLockErr'), 'danger', 4500);
      return;
    }
    if (pendingConsentSeated > 0) {
      const proceed = await confirmDialog({
        title: t('consentWarnTitle'),
        message: `${pendingConsentSeated} — ${t('consentLockWarn')}`,
        confirmLabel: t('lockSeatingBtn'),
        cancelLabel: t('cancel'),
        danger: false
      });
      if (!proceed) return;
    }
    uiSeat.selectedSeat = null;
    uiSeat.selectedUnseatedId = null;
    await persistSeatingAndBuddies(trip, assignedVehicles, assignments, true);
    showToast(t('seatingLockedBadge'), 'success');
  });

  // Tap-to-swap / place unseated student
  container.querySelectorAll('[data-seat-no]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (locked) return;
      const clickedSeatNo = btn.dataset.seatNo;

      // Case A: Placing a picked unseated student into this seat
      if (uiSeat.selectedUnseatedId) {
        const next = JSON.parse(JSON.stringify(assignments || {}));
        if (!next[activeBus.id]) next[activeBus.id] = {};
        next[activeBus.id][clickedSeatNo] = { kind: 'student', id: uiSeat.selectedUnseatedId };
        uiSeat.selectedUnseatedId = null;
        await persistSeatingAndBuddies(trip, assignedVehicles, next, false);
        return;
      }

      // Case B: First tap selects seat
      if (!uiSeat.selectedSeat) {
        uiSeat.selectedSeat = { busId: activeBus.id, seatNo: clickedSeatNo };
        renderSeatingView(container);
        return;
      }

      // Case C: Tapping same seat deselects
      if (uiSeat.selectedSeat.busId === activeBus.id && uiSeat.selectedSeat.seatNo === clickedSeatNo) {
        uiSeat.selectedSeat = null;
        renderSeatingView(container);
        return;
      }

      // Case D: Swap two seats cleanly
      const next = JSON.parse(JSON.stringify(assignments || {}));
      if (!next[activeBus.id]) next[activeBus.id] = {};
      const fromKey = uiSeat.selectedSeat.seatNo;
      const aVal = next[activeBus.id][fromKey] || null;
      const bVal = next[activeBus.id][clickedSeatNo] || null;

      if (bVal) next[activeBus.id][fromKey] = bVal;
      else delete next[activeBus.id][fromKey];

      if (aVal) next[activeBus.id][clickedSeatNo] = aVal;
      else delete next[activeBus.id][clickedSeatNo];

      uiSeat.selectedSeat = null;
      await persistSeatingAndBuddies(trip, assignedVehicles, next, false);
    });
  });

  container.querySelector('#btn-cancel-swap')?.addEventListener('click', () => {
    uiSeat.selectedSeat = null;
    renderSeatingView(container);
  });

  container.querySelector('#btn-unseat-sel')?.addEventListener('click', async () => {
    if (!uiSeat.selectedSeat || locked) return;
    const next = JSON.parse(JSON.stringify(assignments || {}));
    if (next[activeBus.id]) delete next[activeBus.id][uiSeat.selectedSeat.seatNo];
    uiSeat.selectedSeat = null;
    await persistSeatingAndBuddies(trip, assignedVehicles, next, false);
  });

  container.querySelectorAll('[data-unseated-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (locked) return;
      const sid = btn.dataset.unseatedId;
      uiSeat.selectedSeat = null;
      uiSeat.selectedUnseatedId = uiSeat.selectedUnseatedId === sid ? null : sid;
      renderSeatingView(container);
    });
  });

  container.querySelector('#btn-cancel-unseated')?.addEventListener('click', () => {
    uiSeat.selectedUnseatedId = null;
    renderSeatingView(container);
  });

  // Gujarati A4 PDF Exports
  container.querySelector('#btn-pdf-map')?.addEventListener('click', () => exportBusMapPdf(trip, activeBus, layout, busMap, stuMap, tchMap, pMap));
  container.querySelector('#btn-pdf-stickers')?.addEventListener('click', () => exportSeatStickersPdf(trip, activeBus, layout, busMap, stuMap, tchMap));
}

/* ==================== 5. GUJARATI A4 PDF EXPORTS (html2canvas + jsPDF) ==================== */
async function renderPagesToPdfDownload(pageHtmlList, filename) {
  if (!window.html2canvas || !window.jspdf?.jsPDF) {
    showToast(t('pdfLibOfflineErr'), 'warning', 4500);
    return;
  }

  showToast(t('generatingPdfMsg'), 'info', 2500);
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const stage = document.getElementById('pdf-stage');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const captureScale = window.innerWidth <= 768 ? 2 : 2.4;

  try {
    for (let i = 0; i < pageHtmlList.length; i++) {
      stage.innerHTML = pageHtmlList[i];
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

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (i > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    pdf.save(filename);
    showToast(t('pdfReadyMsg'), 'success');
  } catch (err) {
    console.error('PDF export error:', err);
    showToast('PDF export error. Please try again.', 'danger');
  } finally {
    stage.innerHTML = '';
    stage.style.opacity = '0';
  }
}

function buildGujaratiPdfHeaderHtml(titleText, subtitleText) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા પ્રવાસ આયોજન પ્રણાલી';
  const addr = [sp.address, sp.taluka ? `તા. ${sp.taluka}` : '', sp.district ? `જિ. ${sp.district}` : ''].filter(Boolean).join(', ');
  return `
    <div style="display:flex; align-items:center; gap:12px; border-bottom:2px solid #1E3A5F; padding-bottom:8px; margin-bottom:10px;">
      ${sp.logoDataUrl ? `<img src="${sp.logoDataUrl}" style="width:52px; height:52px; object-fit:contain; border-radius:6px;" />` : ''}
      <div style="flex:1; text-align:center;">
        <div style="font-size:18px; font-weight:700; color:#1E3A5F; line-height:1.25;">${escapeHtml(schoolName)}</div>
        ${addr ? `<div style="font-size:11.5px; color:#526277;">${escapeHtml(addr)}</div>` : ''}
        <div style="font-size:14.5px; font-weight:700; color:#0F766E; margin-top:3px;">${escapeHtml(titleText)}</div>
        ${subtitleText ? `<div style="font-size:11.5px; color:#334155;">${escapeHtml(subtitleText)}</div>` : ''}
      </div>
    </div>
  `;
}

async function exportBusMapPdf(trip, bus, layout, busMap, stuMap, tchMap, pMap) {
  const credit = APP_CREDIT;
  const fontFamily = "'Anek Gujarati', sans-serif";

  let boyCnt = 0, girlCnt = 0, tchCnt = 0;
  Object.values(busMap).forEach((o) => {
    if (o?.kind === 'teacher') tchCnt++;
    else if (o?.kind === 'student') {
      const s = stuMap.get(o.id);
      if (s?.gender === 'F') girlCnt++;
      else if (s) boyCnt++;
    }
  });

  const seatCellHtml = (seatObj) => {
    const occ = busMap[String(seatObj.seatNo)];
    let bg = '#F8FAFC', border = '#CBD5E1', color = '#64748B', label = 'ખાલી', sub = '';
    if (occ?.kind === 'teacher') {
      const tr = tchMap.get(occ.id);
      bg = '#FEF4E2'; border = '#D97706'; color = '#92400E';
      label = tr?.name || 'શિક્ષક';
      sub = 'શિક્ષક';
    } else if (occ?.kind === 'student') {
      const st = stuMap.get(occ.id);
      if (st?.gender === 'F') {
        bg = '#E6F4F1'; border = '#0F766E'; color = '#0F766E';
      } else {
        bg = '#E9EFF7'; border = '#1E3A5F'; color = '#1E3A5F';
      }
      label = st?.name || '—';
      sub = `ધો. ${st?.std || ''}${st?.div ? `-${st.div}` : ''}`;
    }
    return `
      <div style="background:${bg}; border:1.5px solid ${border}; border-radius:6px; padding:3px 5px 6px; min-height:46px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; line-height:1.18; box-sizing:border-box;">
        <div style="font-size:10px; font-weight:700; color:${color}; line-height:1.1;">સીટ ${toGuDigits(seatObj.seatNo)}</div>
        <div style="font-size:10.5px; font-weight:700; color:#1A2433; line-height:1.2; margin-top:2px; word-break:break-word;">${escapeHtml(label)}</div>
        ${sub ? `<div style="font-size:9px; color:#526277; line-height:1.1; margin-top:1px;">${escapeHtml(sub)}</div>` : ''}
      </div>
    `;
  };

  const page1 = `
    <div style="width:794px; height:1123px; background:#FFFFFF; padding:26px 28px; font-family:${fontFamily}; color:#1A2433; display:flex; flex-direction:column; box-sizing:border-box;">
      ${buildGujaratiPdfHeaderHtml(
        `બસ બેઠક વ્યવસ્થા નકશો — ${bus.label} (${bus.regNo})`,
        `${trip.title} | તારીખ: ${formatDateIN(trip.startDate)} | ડ્રાઇવર: ${bus.driverName || '—'} ${bus.driverMobile ? `(${bus.driverMobile})` : ''}`
      )}

      <div style="display:flex; justify-content:space-between; align-items:center; background:#F0F4F8; border:1px solid #DCE3EC; border-radius:8px; padding:5px 12px 8px; margin-bottom:10px; font-size:11.5px; line-height:1.2;">
        <span><strong>કુલ ક્ષમતા:</strong> ${toGuDigits(layout.capacity)}</span>
        <span style="color:#1E3A5F;">■ <strong>કુમાર:</strong> ${toGuDigits(boyCnt)}</span>
        <span style="color:#0F766E;">■ <strong>કન્યા:</strong> ${toGuDigits(girlCnt)}</span>
        <span style="color:#B45309;">■ <strong>શિક્ષક:</strong> ${toGuDigits(tchCnt)}</span>
      </div>

      <div style="flex:1; border:2px solid #1E3A5F; border-radius:14px; padding:12px 14px; background:#FAFBFD; display:flex; flex-direction:column;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px dashed #94A3B8; padding-bottom:8px; margin-bottom:10px; font-size:11.5px; font-weight:700;">
          <span style="display:inline-flex; align-items:center; justify-content:center; background:#E6F4F1; color:#0F766E; padding:3px 10px 6px; border-radius:6px; line-height:1.15;">🚪 પ્રવેશ દ્વાર (ડાબી બાજુ)</span>
          <span style="color:#1E3A5F;">આગળનો ભાગ (${escapeHtml(bus.regNo)})</span>
          <span style="display:inline-flex; align-items:center; justify-content:center; background:#1E3A5F; color:#FFFFFF; padding:3px 10px 6px; border-radius:6px; line-height:1.15;">☸️ ડ્રાઇવર (જમણી બાજુ)</span>
        </div>

        <div style="display:flex; flex-direction:column; gap:6px; flex:1; justify-content:space-between;">
          ${layout.rows.map((row) => `
            <div style="display:grid; grid-template-columns: repeat(${layout.leftCols}, minmax(0, 1fr)) 22px repeat(${layout.rightCols}, minmax(0, 1fr)); gap:6px; align-items:stretch;">
              ${row.left.map((s) => seatCellHtml(s)).join('')}
              <div style="display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:700; color:#94A3B8; background:#EEF2F6; border-radius:4px; padding-bottom:2px; line-height:1.1;">${toGuDigits(row.rowIndex + 1)}</div>
              ${row.right.map((s) => seatCellHtml(s)).join('')}
            </div>
          `).join('')}

          ${layout.rearBench.length > 0 ? `
            <div style="text-align:center; font-size:10px; font-weight:700; color:#64748B; margin-top:2px;">પાછલી સીટ (Rear Bench)</div>
            <div style="display:grid; grid-template-columns: repeat(${layout.rearBench.length}, minmax(0, 1fr)); gap:6px;">
              ${layout.rearBench.map((s) => seatCellHtml(s)).join('')}
            </div>
          ` : ''}
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; font-size:10.5px; line-height:1.2; color:#64748B; margin-top:10px; padding:5px 0 3px; border-top:1px solid #DCE3EC;">
        <span>${escapeHtml(credit)}</span>
        <span>પૃષ્ઠ ૧</span>
      </div>
    </div>
  `;

  // Companion Seat-wise Student & Buddy Roster Table (24 rows per page)
  const seatedRows = [];
  for (const s of layout.allSeats) {
    const occ = busMap[String(s.seatNo)];
    if (!occ) continue;
    if (occ.kind === 'teacher') {
      const tr = tchMap.get(occ.id);
      seatedRows.push({
        seatNo: s.seatNo,
        name: tr?.name || 'શિક્ષક',
        std: 'શિક્ષક',
        gender: tr?.gender === 'F' ? 'સ્ત્રી' : 'પુરુષ',
        buddy: '—',
        mobile: tr?.mobile || '—'
      });
    } else if (occ.kind === 'student') {
      const st = stuMap.get(occ.id);
      const p = pMap.get(occ.id);
      const buddy = p?.buddyId ? stuMap.get(p.buddyId) : null;
      seatedRows.push({
        seatNo: s.seatNo,
        name: st?.name || '—',
        std: `${st?.std || ''}${st?.div ? `-${st.div}` : ''}`,
        gender: st?.gender === 'F' ? 'કન્યા' : 'કુમાર',
        buddy: buddy?.name || '—',
        mobile: st?.parentMobile || '—'
      });
    }
  }

  const pages = [page1];
  const perPage = 24;
  for (let start = 0; start < seatedRows.length; start += perPage) {
    const chunk = seatedRows.slice(start, start + perPage);
    const pageNum = pages.length + 1;
    pages.push(`
      <div style="width:794px; height:1123px; background:#FFFFFF; padding:26px 28px; font-family:${fontFamily}; color:#1A2433; display:flex; flex-direction:column; box-sizing:border-box;">
        ${buildGujaratiPdfHeaderHtml(
          `સીટ મુજબ વિદ્યાર્થી અને જોડીદાર યાદી — ${bus.label} (${bus.regNo})`,
          `${trip.title} | તારીખ: ${formatDateIN(trip.startDate)}`
        )}

        <table class="pdf-table" style="font-size:12px; margin-top:6px;">
          <thead>
            <tr style="background:#1E3A5F; color:#FFFFFF;">
              <th style="width:56px; text-align:center;">સીટ નં.</th>
              <th style="text-align:left;">વિદ્યાર્થી / શિક્ષકનું નામ</th>
              <th style="width:64px; text-align:center;">ધોરણ</th>
              <th style="width:64px; text-align:center;">જાતિ</th>
              <th style="text-align:left;">જોડીદાર (Buddy)</th>
              <th style="width:96px; text-align:center;">મોબાઈલ</th>
            </tr>
          </thead>
          <tbody>
            ${chunk.map((r, i) => `
              <tr style="background:${i % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
                <td style="text-align:center; font-weight:700; color:#1E3A5F;">${toGuDigits(r.seatNo)}</td>
                <td style="font-weight:600;">${escapeHtml(r.name)}</td>
                <td style="text-align:center;">${escapeHtml(r.std)}</td>
                <td style="text-align:center;">${escapeHtml(r.gender)}</td>
                <td>${escapeHtml(r.buddy)}</td>
                <td style="text-align:center;">${escapeHtml(r.mobile)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; font-size:10.5px; line-height:1.2; color:#64748B; padding:6px 0 3px; border-top:1px solid #DCE3EC;">
          <span>${escapeHtml(credit)}</span>
          <span>પૃષ્ઠ ${toGuDigits(pageNum)}</span>
        </div>
      </div>
    `);
  }

  const cleanReg = String(bus.regNo || 'Bus').replace(/[^A-Za-z0-9_-]/g, '_');
  await renderPagesToPdfDownload(pages, `BethakNaksho_${cleanReg}.pdf`);
}

async function exportSeatStickersPdf(trip, bus, layout, busMap, stuMap, tchMap) {
  const credit = APP_CREDIT;
  const schoolName = state.meta?.schoolProfile?.name || 'શાળા પ્રવાસ';
  const fontFamily = "'Anek Gujarati', sans-serif";

  const stickerItems = layout.allSeats.map((s) => {
    const occ = busMap[String(s.seatNo)];
    let name = 'ખાલી સીટ', sub = '—', tag = 'ખાલી', accent = '#64748B', bg = '#F8FAFC';
    if (occ?.kind === 'teacher') {
      const tr = tchMap.get(occ.id);
      name = tr?.name || 'શિક્ષક';
      sub = tr?.designation || 'શિક્ષક';
      tag = 'શિક્ષક';
      accent = '#B45309';
      bg = '#FEF4E2';
    } else if (occ?.kind === 'student') {
      const st = stuMap.get(occ.id);
      name = st?.name || '—';
      sub = `ધોરણ ${st?.std || ''}${st?.div ? `-${st.div}` : ''}${st?.rollOrGr ? ` · #${st.rollOrGr}` : ''}`;
      if (st?.gender === 'F') {
        tag = 'કન્યા'; accent = '#0F766E'; bg = '#E6F4F1';
      } else {
        tag = 'કુમાર'; accent = '#1E3A5F'; bg = '#E9EFF7';
      }
    }
    return { seatNo: s.seatNo, name, sub, tag, accent, bg };
  });

  const perPage = 18; // 3 cols x 6 rows cleanly on A4
  const pages = [];
  for (let start = 0; start < stickerItems.length; start += perPage) {
    const chunk = stickerItems.slice(start, start + perPage);
    const pageNum = pages.length + 1;

    pages.push(`
      <div style="width:794px; height:1123px; background:#FFFFFF; padding:22px 24px; font-family:${fontFamily}; color:#1A2433; display:flex; flex-direction:column; box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid #1E3A5F; padding-bottom:6px; margin-bottom:10px; font-size:12px;">
          <strong style="color:#1E3A5F;">🏷️ સીટ નંબર સ્ટીકર — ${escapeHtml(bus.label)} (${escapeHtml(bus.regNo)})</strong>
          <span style="color:#526277;">${escapeHtml(trip.title)}</span>
        </div>

        <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); grid-template-rows:repeat(6, 162px); gap:8px; flex:1;">
          ${chunk.map((item) => `
            <div style="border:1.5px dashed #94A3B8; border-radius:10px; padding:6px 8px 9px; background:#FFFFFF; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; box-sizing:border-box; line-height:1.2;">
              <div style="font-size:9.5px; color:#526277; font-weight:600; line-height:1.2; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(schoolName)}</div>
              <div style="display:flex; align-items:center; justify-content:center; gap:6px; margin:5px 0 4px;">
                <span style="display:inline-flex; align-items:center; justify-content:center; background:${item.accent}; color:#FFFFFF; font-size:17px; font-weight:700; padding:3px 12px 7px; border-radius:8px; line-height:1.15;">સીટ ${toGuDigits(item.seatNo)}</span>
              </div>
              <div style="font-size:13px; font-weight:700; color:#1A2433; line-height:1.25; margin-top:2px; word-break:break-word;">${escapeHtml(item.name)}</div>
              <div style="font-size:10.5px; color:#526277; margin-top:2px;">${escapeHtml(item.sub)}</div>
              <div style="margin-top:4px; display:flex; align-items:center; justify-content:center; gap:5px;">
                <span style="display:inline-flex; align-items:center; justify-content:center; background:${item.bg}; color:${item.accent}; font-size:10px; font-weight:700; padding:1px 9px 4px; border-radius:99px; line-height:1.15;">${escapeHtml(item.tag)}</span>
                <span style="font-size:9.5px; color:#64748B; font-weight:600;">${escapeHtml(bus.regNo)}</span>
              </div>
            </div>
          `).join('')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; font-size:10px; line-height:1.2; color:#64748B; margin-top:8px; padding:5px 0 3px; border-top:1px solid #DCE3EC;">
          <span>${escapeHtml(credit)}</span>
          <span>પૃષ્ઠ ${toGuDigits(pageNum)}</span>
        </div>
      </div>
    `);
  }

  const cleanReg = String(bus.regNo || 'Bus').replace(/[^A-Za-z0-9_-]/g, '_');
  await renderPagesToPdfDownload(pages, `SeatStickers_${cleanReg}.pdf`);
}
