/* Shala Pravas PWA — Gujarati Parent Trip Cards (PNG) & WhatsApp Group Broadcasts */

import { state } from './state.js';
import { t } from './i18n.js';
import {
  APP_CREDIT,
  escapeHtml,
  cleanMobile,
  formatDateIN,
  toGuDigits,
  getInitials,
  downloadBlob,
  showToast,
  openModal
} from './utils.js';

const uiWa = {
  search: '',
  busId: '',
  broadcastId: 'departed',
  delayMins: 30,
  customMessage: '',
  generating: false
};

function getCurrentTimeStr() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getLeadAndPrincipalContacts(trip) {
  const sp = state.meta?.schoolProfile || {};
  const tchMap = new Map(state.teachers.map((x) => [x.id, x]));
  const duties = trip.duties || [];
  const leadDuty = duties.find((d) => String(d.role || '').includes('કન્વીનર') || String(d.role || '').includes('મુખ્ય')) || duties[0];
  const leadTeacher = leadDuty ? tchMap.get(leadDuty.teacherId) : null;

  const contacts = [];
  if (leadTeacher) {
    contacts.push({
      role: 'મુખ્ય પ્રવાસ શિક્ષક',
      name: leadTeacher.name,
      mobile: leadTeacher.mobile || ''
    });
  }
  if (sp.principalName || sp.phone) {
    const dup = leadTeacher && sp.phone && leadTeacher.mobile === sp.phone;
    if (!dup) {
      contacts.push({
        role: 'શાળા / આચાર્યશ્રી',
        name: sp.principalName || sp.name || 'શાળા કચેરી',
        mobile: sp.phone || ''
      });
    }
  }
  return contacts;
}

function buildBroadcastMessage(templateId, trip, delayMins = 30) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા';
  const timeStr = getCurrentTimeStr();
  const venuesStr = (trip.venues || []).join(', ') || trip.title || 'પ્રવાસ સ્થળ';
  const contacts = getLeadAndPrincipalContacts(trip);
  const contactLine = contacts
    .filter((c) => c.mobile)
    .map((c) => `📞 ${c.name}: ${c.mobile}`)
    .join('\n');

  const header = `🚌 *${schoolName}*\n📌 *${trip.title || 'શૈક્ષણિક પ્રવાસ'}*\n🕒 સમય: ${timeStr}\n\n`;
  const footer = contactLine ? `\n\n${contactLine}` : '';

  switch (templateId) {
    case 'departed':
      return `${header}નમસ્તે વાલીશ્રી,\nઆપણા શાળાના પ્રવાસની બસ તમામ વિદ્યાર્થીઓની હાજરી ગણતરી પૂર્ણ કરીને શાળાએથી સુરક્ષિત પ્રસ્થાન કરી ચૂકી છે. સૌ બાળકો આનંદમાં છે.${footer}`;
    case 'halt':
      return `${header}નમસ્તે વાલીશ્રી,\nઅમારી પ્રવાસ બસ નાસ્તા / વિરામ સ્ટોપ પર સુરક્ષિત રોકાઈ છે. તમામ વિદ્યાર્થીઓ કુશળ છે અને ટૂંક સમયમાં આગળ પ્રસ્થાન કરીશું.${footer}`;
    case 'reached':
      return `${header}નમસ્તે વાલીશ્રી,\nઅમે પ્રવાસના મુખ્ય સ્થળ *${venuesStr}* ખાતે સુરક્ષિત રીતે પહોંચી ગયા છીએ. તમામ વિદ્યાર્થીઓ સુરક્ષિત અને ઉત્સાહમાં છે.${footer}`;
    case 'delayed':
      return `${header}નમસ્તે વાલીશ્રી,\nટ્રાફિક / રૂટ સંજોગોના કારણે અમારી બસ નિર્ધારિત સમય કરતા આશરે *${toGuDigits(delayMins)} મિનિટ* મોડી પહોંચવાની શક્યતા છે. તમામ વિદ્યાર્થીઓ સંપૂર્ણ સુરક્ષિત છે — ચિંતા કરશો નહીં.${footer}`;
    case 'returning':
      return `${header}નમસ્તે વાલીશ્રી,\nપ્રવાસની મુલાકાત સુખદ રીતે પૂર્ણ કરી અમારી બસ તમામ વિદ્યાર્થીઓની ગણતરી સાથે *શાળા તરફ પરત આવવા* નીકળી ગઈ છે. અંદાજિત પહોંચવાનો સમય: ${trip.returnTime || '—'}.${footer}`;
    case 'arrived_school':
      return `${header}નમસ્તે વાલીશ્રી,\nપ્રવાસની બસ તમામ વિદ્યાર્થીઓ સાથે *શાળા કેમ્પસ ખાતે સુરક્ષિત પરત પહોંચી ગઈ છે.* વાલીશ્રીને વિનંતી કે પોતાના બાળકને શાળાએથી તેડી જવા પધારો.${footer}`;
    default:
      return `${header}નમસ્તે વાલીશ્રી,\nશાળા પ્રવાસની તમામ વ્યવસ્થા સુચારુ ચાલી રહી છે.${footer}`;
  }
}

function buildStudentWhatsAppText(trip, student, participant, bus, buddy) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા';
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const items = (trip.itemsToCarry || []).slice(0, 6);
  const contacts = getLeadAndPrincipalContacts(trip);

  const lines = [
    `🚌 *${schoolName}*`,
    `📌 *શૈક્ષણિક પ્રવાસ માહિતી કાર્ડ*`,
    ``,
    `👤 *વિદ્યાર્થી:* ${student.name}`,
    `🎓 *ધોરણ:* ${student.std || '—'}${student.div ? `-${student.div}` : ''}${student.rollOrGr ? ` (નં. ${student.rollOrGr})` : ''}`,
    `🗺️ *પ્રવાસ:* ${trip.title || '—'}`,
    `📅 *તારીખ:* ${formatDateIN(trip.startDate)}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${formatDateIN(trip.endDate)}` : ''}`,
    `📍 *સ્થળ:* ${venuesStr}`,
    `🚌 *બસ નં.:* ${bus ? `${bus.label} (${bus.regNo})` : 'નક્કી થવાની બાકી'}`,
    `💺 *સીટ નં.:* ${participant?.seatNo ? toGuDigits(participant.seatNo) : '—'}`,
    `🤝 *જોડીદાર (બાજુમાં):* ${buddy ? buddy.name : '—'}`,
    `⏰ *સમય:* શાળાએ ${trip.gatherTime || '—'} | પ્રસ્થાન ${trip.departTime || '—'} | પરત ${trip.returnTime || '—'}`
  ];

  if (items.length > 0) {
    lines.push(``, `🎒 *સાથે લાવવાની વસ્તુઓ:*`);
    items.forEach((it) => lines.push(`• ${it}`));
  }

  if (contacts.length > 0) {
    lines.push(``, `📞 *જરૂરી સંપર્ક નંબર:*`);
    contacts.forEach((c) => {
      if (c.mobile) lines.push(`• ${c.name} (${c.role}): ${c.mobile}`);
    });
  }

  return lines.join('\n');
}

function buildStudentTripCardHtml(trip, student, participant, bus, buddy) {
  const sp = state.meta?.schoolProfile || {};
  const schoolName = sp.name || 'શાળા પ્રવાસ આયોજન પ્રણાલી';
  const addr = [sp.address, sp.taluka ? `તા. ${sp.taluka}` : '', sp.district ? `જિ. ${sp.district}` : ''].filter(Boolean).join(', ');
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const items = (trip.itemsToCarry || []).slice(0, 6);
  const contacts = getLeadAndPrincipalContacts(trip);
  const credit = APP_CREDIT;
  const accentBg = student.gender === 'F' ? '#0F766E' : '#1E3A5F';

  return `
    <div style="width:560px; background:#FFFFFF; border-radius:20px; overflow:hidden; font-family:'Anek Gujarati', system-ui, sans-serif; color:#1A2433; border:2px solid #1E3A5F; box-sizing:border-box;">
      <!-- Top School Banner -->
      <div style="background:linear-gradient(135deg, #1E3A5F 0%, #0F766E 100%); color:#FFFFFF; padding:18px 20px; display:flex; align-items:center; gap:14px;">
        ${sp.logoDataUrl ? `<img src="${sp.logoDataUrl}" style="width:54px; height:54px; object-fit:contain; background:#FFFFFF; border-radius:10px; padding:3px; flex-shrink:0;" />` : ''}
        <div style="flex:1;">
          <div style="font-size:18px; font-weight:700; line-height:1.25;">${escapeHtml(schoolName)}</div>
          ${addr ? `<div style="font-size:11.5px; color:#DCE8F5; margin-top:2px;">${escapeHtml(addr)}</div>` : ''}
          <div style="display:inline-flex; align-items:center; justify-content:center; margin-top:6px; background:rgba(255,255,255,0.2); padding:2px 10px 5px; border-radius:99px; font-size:12px; font-weight:700; line-height:1.15;">
            🚌 વાલી પ્રવાસ માહિતી કાર્ડ
          </div>
        </div>
      </div>

      <!-- Student Profile Strip -->
      <div style="padding:16px 20px 12px; display:flex; align-items:center; gap:14px; border-bottom:1.5px dashed #CBD5E1; background:#FAFBFD;">
        <div style="width:74px; height:74px; border-radius:14px; border:2px solid ${accentBg}; overflow:hidden; flex-shrink:0; display:flex; align-items:center; justify-content:center; background:#E9EFF7; color:${accentBg}; font-size:24px; font-weight:700;">
          ${student.photoDataUrl ? `<img src="${student.photoDataUrl}" style="width:100%; height:100%; object-fit:cover;" />` : escapeHtml(getInitials(student.name))}
        </div>
        <div style="flex:1;">
          <div style="font-size:18px; font-weight:700; color:#1E3A5F; line-height:1.25;">${escapeHtml(student.name)}</div>
          <div style="font-size:13px; color:#475569; margin-top:3px;">
            ધોરણ: <strong>${escapeHtml(student.std || '—')}${student.div ? `-${escapeHtml(student.div)}` : ''}</strong>
            ${student.rollOrGr ? ` · રોલ/GR: <strong>${escapeHtml(student.rollOrGr)}</strong>` : ''}
            ${student.bloodGroup ? ` · <span style="color:#B91C1C; font-weight:700;">${escapeHtml(student.bloodGroup)}</span>` : ''}
          </div>
          <div style="font-size:12.5px; color:#0F766E; font-weight:700; margin-top:3px;">
            ${escapeHtml(trip.title || '')} · તા. ${escapeHtml(formatDateIN(trip.startDate))}
          </div>
        </div>
      </div>

      <!-- Bus, Seat & Buddy Highlight Tiles -->
      <div style="padding:14px 20px 10px;">
        <div style="display:grid; grid-template-columns:1.25fr 0.75fr 1fr; gap:10px; margin-bottom:12px;">
          <div style="background:#EEF3F9; border:1.2px solid #B4C8E0; border-radius:10px; padding:7px 10px 10px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1.2;">
            <div style="font-size:11px; color:#526277; font-weight:600;">🚌 બસ નંબર</div>
            <div style="font-size:14.5px; font-weight:700; color:#1E3A5F; margin-top:2px;">${escapeHtml(bus?.regNo || '—')}</div>
            <div style="font-size:10.5px; color:#526277;">${escapeHtml(bus?.label || '')}</div>
          </div>
          <div style="background:${accentBg}; color:#FFFFFF; border-radius:10px; padding:7px 10px 10px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1.2;">
            <div style="font-size:11px; opacity:0.9;">💺 સીટ નં.</div>
            <div style="font-size:22px; font-weight:700; line-height:1.15; margin-top:2px;">${participant?.seatNo ? toGuDigits(participant.seatNo) : '—'}</div>
          </div>
          <div style="background:#E6F4F1; border:1.2px solid #99D5CE; border-radius:10px; padding:7px 10px 10px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:1.2;">
            <div style="font-size:11px; color:#0F766E; font-weight:600;">🤝 જોડીદાર</div>
            <div style="font-size:12.5px; font-weight:700; color:#1A2433; margin-top:2px; line-height:1.25;">${escapeHtml(buddy?.name || '—')}</div>
          </div>
        </div>

        <!-- Schedule & Venues -->
        <div style="background:#F8FAFC; border:1px solid #DCE3EC; border-radius:10px; padding:10px 12px; margin-bottom:12px; font-size:12.5px;">
          <div style="margin-bottom:5px;"><strong>📍 પ્રવાસ સ્થળ:</strong> ${escapeHtml(venuesStr)}</div>
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; color:#334155;">
            <span>⏰ ભેગા થવું: <strong>${escapeHtml(trip.gatherTime || '—')}</strong></span>
            <span>🚌 પ્રસ્થાન: <strong>${escapeHtml(trip.departTime || '—')}</strong></span>
            <span>🏫 પરત: <strong>${escapeHtml(trip.returnTime || '—')}</strong></span>
          </div>
        </div>

        <!-- Items to Carry -->
        ${items.length > 0 ? `
          <div style="margin-bottom:12px;">
            <div style="font-size:13px; font-weight:700; color:#1E3A5F; margin-bottom:5px;">🎒 વિદ્યાર્થીએ સાથે લાવવાની વસ્તુઓ :</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px 12px; font-size:12px; color:#334155;">
              ${items.map((it) => `<div>• ${escapeHtml(it)}</div>`).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Emergency Contacts -->
        <div style="background:#FEF4E2; border:1.2px solid #F4D299; border-radius:10px; padding:10px 12px; font-size:12.5px;">
          <div style="font-weight:700; color:#92400E; margin-bottom:4px;">📞 કટોકટી અને પ્રવાસ સંપર્ક નંબર</div>
          ${contacts.length > 0 ? contacts.map((c) => `
            <div style="display:flex; justify-content:space-between; padding:2px 0;">
              <span>${escapeHtml(c.name)} (${escapeHtml(c.role)})</span>
              <strong style="color:#1E3A5F;">${escapeHtml(c.mobile || '—')}</strong>
            </div>
          `).join('') : '<div>શાળા કાર્યાલય સંપર્ક કરો.</div>'}
          ${bus?.driverName ? `
            <div style="display:flex; justify-content:space-between; padding-top:4px; margin-top:4px; border-top:1px dashed #E5C185; font-size:11.5px;">
              <span>બસ ડ્રાઇવર: ${escapeHtml(bus.driverName)}</span>
              <strong>${escapeHtml(bus.driverMobile || '—')}</strong>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Footer -->
      <div style="background:#F0F4F8; padding:6px 18px 9px; display:flex; align-items:center; justify-content:space-between; font-size:10.5px; line-height:1.2; color:#64748B; border-top:1px solid #DCE3EC;">
        <span>${escapeHtml(credit)}</span>
        <span>સુરક્ષિત અને આનંદદાયક પ્રવાસની શુભેચ્છાઓ</span>
      </div>
    </div>
  `;
}

async function renderTripCardPngBlob(cardHtml) {
  if (!window.html2canvas) {
    showToast(t('pdfLibOfflineErr'), 'warning', 4000);
    return null;
  }
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const stage = document.getElementById('pdf-stage');
  stage.style.width = '560px';
  stage.innerHTML = cardHtml;
  stage.style.opacity = '1';

  try {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = stage.firstElementChild;
    const canvas = await window.html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false
    });
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    stage.innerHTML = '';
    stage.style.opacity = '0';
    stage.style.width = '794px';
  }
}

export function renderWhatsAppSubTab(panel, trip) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const stuMap = new Map(state.students.map((s) => [s.id, s]));
  const busMap = new Map(state.vehicles.map((v) => [v.id, v]));
  const assignedBuses = state.vehicles.filter((v) => (trip.busIds || []).includes(v.id));
  const attending = state.students.filter((s) => pMap.get(s.id)?.attending);

  if (!uiWa.customMessage) {
    uiWa.customMessage = buildBroadcastMessage(uiWa.broadcastId, trip, uiWa.delayMins);
  }

  const broadcasts = [
    { id: 'departed',       icon: '🚌', label: 'બસ ઉપડી' },
    { id: 'halt',           icon: '☕', label: 'નાસ્તા સ્ટોપ' },
    { id: 'reached',        icon: '📍', label: 'સ્થળે પહોંચ્યા' },
    { id: 'delayed',        icon: '⏳', label: 'મોડું થશે' },
    { id: 'returning',      icon: '🔄', label: 'પરત નીકળ્યા' },
    { id: 'arrived_school', icon: '🏫', label: 'શાળાએ પહોંચ્યા' }
  ];

  const getFilteredStudents = () => {
    const q = uiWa.search.trim().toLowerCase();
    return attending.filter((st) => {
      const p = pMap.get(st.id);
      if (uiWa.busId && p?.busId !== uiWa.busId) return false;
      if (q) {
        const hay = `${st.name || ''} ${st.rollOrGr || ''} ${st.parentMobile || ''} ${p?.seatNo || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  panel.innerHTML = `
    <!-- Section 1: One-Tap Group Broadcasts -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">📢 ${escapeHtml(t('waBroadcastTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(t('waBroadcastSub'))}</p>
        </div>
      </div>

      <div class="wa-chip-grid" style="margin-bottom:12px;">
        ${broadcasts.map((b) => `
          <button type="button" class="wa-preset-btn ${uiWa.broadcastId === b.id ? 'active' : ''}" data-wa-tpl="${b.id}">
            <span>${b.icon}</span>
            <span>${escapeHtml(b.label)}</span>
          </button>
        `).join('')}
      </div>

      <div class="form-group ${uiWa.broadcastId === 'delayed' ? '' : 'hidden'}" id="wa-delay-wrap" style="max-width:220px; margin-bottom:10px;">
        <label class="form-label" for="wa-delay-mins">${escapeHtml(t('waDelayMinsLabel'))}</label>
        <input id="wa-delay-mins" class="input" type="number" min="5" max="240" step="5" value="${uiWa.delayMins}" />
      </div>

      <textarea id="wa-broadcast-box" class="textarea" rows="6">${escapeHtml(uiWa.customMessage)}</textarea>

      <div class="btn-row" style="margin-top:12px;">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-wa-copy">📋 ${escapeHtml(t('waCopyMsgBtn'))}</button>
        <button type="button" class="btn btn-accent btn-sm" id="btn-wa-group">💬 ${escapeHtml(t('waOpenGroupBtn'))}</button>
      </div>
    </div>

    <!-- Section 2: Per-Student Parent Trip Cards -->
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">🪪 ${escapeHtml(t('waCardsTitle'))} (${attending.length})</h2>
          <p class="card-subtitle">${escapeHtml(t('waCardsSub'))}</p>
        </div>
      </div>

      ${attending.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-title">${escapeHtml(t('noAttendingForIdTitle'))}</p>
          <p class="empty-state-desc" style="margin-bottom:0;">${escapeHtml(t('noAttendingForIdDesc'))}</p>
        </div>
      ` : `
        <div class="filter-bar" style="grid-template-columns:2fr 1fr; margin-bottom:14px;">
          <input type="search" class="input" id="wa-search" value="${escapeHtml(uiWa.search)}" placeholder="${escapeHtml(t('searchStudentsPh'))}" />
          <select class="select" id="wa-bus-filter">
            <option value="">${escapeHtml(t('allAttendingBuses'))}</option>
            ${assignedBuses.map((b) => `<option value="${escapeHtml(b.id)}" ${uiWa.busId === b.id ? 'selected' : ''}>🚌 ${escapeHtml(b.label)} (${escapeHtml(b.regNo)})</option>`).join('')}
          </select>
        </div>
        <div id="wa-student-list"></div>
      `}
    </div>
  `;

  // Wire Group Broadcasts
  const msgBox = panel.querySelector('#wa-broadcast-box');
  panel.querySelectorAll('[data-wa-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      uiWa.broadcastId = btn.dataset.waTpl;
      uiWa.customMessage = buildBroadcastMessage(uiWa.broadcastId, trip, uiWa.delayMins);
      renderWhatsAppSubTab(panel, trip);
    });
  });

  panel.querySelector('#wa-delay-mins')?.addEventListener('input', (e) => {
    uiWa.delayMins = Math.max(5, Number(e.target.value) || 30);
    uiWa.customMessage = buildBroadcastMessage('delayed', trip, uiWa.delayMins);
    msgBox.value = uiWa.customMessage;
  });

  msgBox.addEventListener('input', (e) => {
    uiWa.customMessage = e.target.value;
  });

  panel.querySelector('#btn-wa-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(msgBox.value);
      showToast(t('waCopiedOk'), 'success');
    } catch {
      msgBox.select();
      document.execCommand('copy');
      showToast(t('waCopiedOk'), 'success');
    }
  });

  panel.querySelector('#btn-wa-group').addEventListener('click', () => {
    const encoded = encodeURIComponent(msgBox.value);
    window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener');
  });

  if (attending.length === 0) return;

  const renderStudentCardsList = () => {
    const list = getFilteredStudents();
    const box = panel.querySelector('#wa-student-list');
    if (list.length === 0) {
      box.innerHTML = `<div class="empty-state"><p class="empty-state-desc" style="margin:0;">${escapeHtml(t('noMatchingStudents'))}</p></div>`;
      return;
    }

    box.innerHTML = `
      <div class="item-list">
        ${list.map((st) => {
          const p = pMap.get(st.id);
          const bus = p?.busId ? busMap.get(p.busId) : null;
          const buddy = p?.buddyId ? stuMap.get(p.buddyId) : null;
          return `
            <div class="list-card" style="align-items:center;">
              <div class="list-card-main">
                <div class="list-card-title" style="font-size:15px;">
                  <span>${escapeHtml(st.name)}</span>
                  <span class="badge badge-primary">${escapeHtml(t('stStd'))} ${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</span>
                  ${p?.seatNo ? `<span class="badge badge-accent">💺 ${escapeHtml(t('seatNoShort'))} ${toGuDigits(p.seatNo)}</span>` : ''}
                  ${bus ? `<span class="badge badge-neutral">🚌 ${escapeHtml(bus.regNo)}</span>` : ''}
                </div>
                <div class="list-card-meta">
                  <span>📞 ${escapeHtml(st.parentMobile || '—')}</span>
                  ${buddy ? `<span>🤝 ${escapeHtml(t('buddyPrefix'))}: ${escapeHtml(buddy.name)}</span>` : ''}
                </div>
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-secondary btn-sm" data-wa-prev="${escapeHtml(st.id)}">👁 ${escapeHtml(t('waPreviewCardBtn'))}</button>
                <button type="button" class="btn btn-primary btn-sm" data-wa-share="${escapeHtml(st.id)}">📤 ${escapeHtml(t('waShareCardBtn'))}</button>
                <button type="button" class="btn btn-accent btn-sm" data-wa-msg="${escapeHtml(st.id)}">💬 ${escapeHtml(t('waDirectMsgBtn'))}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const resolveStudentBundle = (sid) => {
      const st = stuMap.get(sid);
      const p = pMap.get(sid);
      const bus = p?.busId ? busMap.get(p.busId) : null;
      const buddy = p?.buddyId ? stuMap.get(p.buddyId) : null;
      return { st, p, bus, buddy };
    };

    box.querySelectorAll('[data-wa-prev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { st, p, bus, buddy } = resolveStudentBundle(btn.dataset.waPrev);
        if (!st) return;
        const cardHtml = buildStudentTripCardHtml(trip, st, p, bus, buddy);
        openModal({
          title: `${st.name} — પ્રવાસ કાર્ડ`,
          wide: true,
          bodyHtml: `<div class="pdf-preview-scaler" style="padding:12px;">${cardHtml}</div>`,
          footerHtml: `
            <button type="button" class="btn btn-secondary" id="wac-close">${escapeHtml(t('close'))}</button>
            <button type="button" class="btn btn-primary" id="wac-dl">⬇ ${escapeHtml(t('waDownloadPngBtn'))}</button>
          `,
          onMount: (host, close) => {
            host.querySelector('#wac-close').addEventListener('click', close);
            host.querySelector('#wac-dl').addEventListener('click', async () => {
              const blob = await renderTripCardPngBlob(cardHtml);
              if (!blob) return;
              const safeName = String(st.name || 'Student').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 24) || 'PravasCard';
              downloadBlob(blob, `PravasCard_${safeName}.png`);
              showToast(t('waCardReadyOk'), 'success');
            });
          }
        });
      });
    });

    box.querySelectorAll('[data-wa-share]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (uiWa.generating) return;
        uiWa.generating = true;
        try {
          const { st, p, bus, buddy } = resolveStudentBundle(btn.dataset.waShare);
          if (!st) return;
          const cardHtml = buildStudentTripCardHtml(trip, st, p, bus, buddy);
          const textMsg = buildStudentWhatsAppText(trip, st, p, bus, buddy);
          const blob = await renderTripCardPngBlob(cardHtml);
          if (!blob) return;

          const safeName = String(st.name || 'Student').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 24) || 'PravasCard';
          const file = new File([blob], `PravasCard_${safeName}.png`, { type: 'image/png' });

          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `${st.name} — પ્રવાસ કાર્ડ`,
              text: textMsg
            });
          } else {
            downloadBlob(blob, `PravasCard_${safeName}.png`);
            showToast(t('waCardReadyOk'), 'success');
            const mob = cleanMobile(st.parentMobile);
            if (mob.length === 10) {
              window.open(`https://wa.me/91${mob}?text=${encodeURIComponent(textMsg)}`, '_blank', 'noopener');
            }
          }
        } catch (err) {
          if (err && err.name !== 'AbortError') {
            console.error('Card share error:', err);
          }
        } finally {
          uiWa.generating = false;
        }
      });
    });

    box.querySelectorAll('[data-wa-msg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { st, p, bus, buddy } = resolveStudentBundle(btn.dataset.waMsg);
        if (!st) return;
        const mob = cleanMobile(st.parentMobile);
        if (mob.length !== 10) {
          showToast(t('waNoMobileWarn'), 'warning');
          return;
        }
        const textMsg = buildStudentWhatsAppText(trip, st, p, bus, buddy);
        window.open(`https://wa.me/91${mob}?text=${encodeURIComponent(textMsg)}`, '_blank', 'noopener');
      });
    });
  };

  renderStudentCardsList();

  panel.querySelector('#wa-search').addEventListener('input', (e) => {
    uiWa.search = e.target.value;
    renderStudentCardsList();
  });
  panel.querySelector('#wa-bus-filter').addEventListener('change', (e) => {
    uiWa.busId = e.target.value;
    renderStudentCardsList();
  });
}
