/* Shala Pravas PWA — Formal Gujarati Approval & Completion Document Templates (Parts A–D)
   ALL generated output is strictly in Gujarati, SMC-only, respecting formalFont & letterhead margins. */

import {
  escapeHtml,
  formatDateIN,
  formatINR,
  toGuDigits
} from './utils.js';

export const PACKET_DOC_CATALOG = [
  // Part A: શાળા અને વહીવટી પત્રકો
  { id: 'cover_index',           part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'આવરણ પૃષ્ઠ અને અનુક્રમણિકા (Cover & Index)' },
  { id: 'deo_proposal',          part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'પ્રવાસ મંજૂરી દરખાસ્ત / અરજી (DEO)' },
  { id: 'smc_tharaav',           part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'SMC ઠરાવ નમૂનો (ઠરાવ બુક ફોર્મેટ)' },
  { id: 'route_schedule',        part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'દિવસવાર રૂટ અને સમયપત્રક' },
  { id: 'student_list',          part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'ભાગ લેનાર વિદ્યાર્થીઓની યાદી' },
  { id: 'teacher_duties',        part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'શિક્ષક અને સ્ટાફ જવાબદારી હુકમ' },
  { id: 'principal_undertaking', part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'આચાર્યશ્રીનું બાંહેધરી પત્રક' },
  { id: 'budget_estimate',       part: 'A', preset: 'approval',   defaultOn: true,  titleGu: 'અંદાજિત ખર્ચ, ફાળો અને ગ્રાન્ટ પત્રક' },

  // Part B: વાલી અને આરોગ્ય પત્રકો
  { id: 'parent_consent',        part: 'B', preset: 'approval',   defaultOn: true,  titleGu: 'વાલી સંમતિ અને બાંહેધરી પત્ર' },
  { id: 'medical_list',          part: 'B', preset: 'approval',   defaultOn: true,  titleGu: 'આરોગ્ય / એલર્જી / વિશેષ કાળજી યાદી' },
  { id: 'first_aid_kit',         part: 'B', preset: 'approval',   defaultOn: true,  titleGu: 'પ્રાથમિક સારવાર અને કિટ ચેકલિસ્ટ' },

  // Part C: બહારની જાણ અને વાહન પુરાવા
  { id: 'police_letter',         part: 'C', preset: 'approval',   defaultOn: true,  titleGu: 'નજીકના પોલીસ સ્ટેશનને જાણ પત્ર' },
  { id: 'rto_letter',            part: 'C', preset: 'approval',   defaultOn: true,  titleGu: 'RTO / વાહન માહિતી જાણ પત્ર' },
  { id: 'driver_undertaking',    part: 'C', preset: 'approval',   defaultOn: true,  titleGu: 'વાહન અને ડ્રાઇવર વિગત તથા બાંહેધરી પત્રક' },

  // Part D: પ્રવાસ પૂર્ણતા પત્રકો (Preset 2)
  { id: 'completion_report',     part: 'D', preset: 'completion', defaultOn: true,  titleGu: 'પ્રવાસ પૂર્ણતા અહેવાલ' },
  { id: 'final_accounts',        part: 'D', preset: 'completion', defaultOn: true,  titleGu: 'આખરી આવક-જાવક હિસાબ પત્રક' },
  { id: 'photo_sheet',           part: 'D', preset: 'completion', defaultOn: true,  titleGu: 'પ્રવાસ ફોટો શીટ (૪–૬ ફોટો)' }
];

export const DEFAULT_FIRST_AID_ITEMS = [
  'બેન્ડેજ પટ્ટી (Crepe Bandage) અને સ્ટરાઇલ ગોઝ પેડ',
  'એન્ટિસેપ્ટિક લોશન (Dettol / Savlon) અને કોટન રોલ',
  'બેન્ડ-એઇડ સ્ટ્રીપ્સ (વિવિધ સાઈઝ) અને મેડિકલ ટેપ',
  'ORS પાઉડર પેકેટ્સ અને ગ્લુકોઝ પાઉડર (પૂરતા પ્રમાણમાં)',
  'ઉલટી / ચક્કર માટેની પ્રાથમિક દવા (તબીબી સલાહ મુજબ)',
  'તાવ, માથાના દુખાવા અને પેટના દુખાવાની પ્રાથમિક ગોળીઓ',
  'ડિજિટલ થર્મોમીટર, નાની કાતર અને હેન્ડ સેનિટાઇઝર',
  'બરફનો પેક / પેઇન રિલીફ સ્પ્રે (મચકોડ માટે)',
  'પીવાના સ્વચ્છ પાણીનો વધારાનો જથ્થો અને ડિસ્પોઝેબલ ગ્લાસ',
  'શાળાની વિદ્યાર્થી યાદી, વાલી મોબાઈલ નંબર અને ૧૦૮ / ૧૧૨ હેલ્પલાઇન નોંધ'
];

export function getDefaultPacketMeta(trip, sp = {}) {
  const district = sp.district || '________';
  const taluka = sp.taluka || '________';
  const todayIso = new Date().toISOString().slice(0, 10);
  const venuesStr = (trip?.venues || []).join(', ') || trip?.title || 'શૈક્ષણિક પ્રવાસ સ્થળ';

  return {
    outwardNo: '',
    outwardDate: todayIso,
    deoAddressee: `પ્રતિ,\nજિલ્લા શિક્ષણાધિકારીશ્રી (DEO),\nજિલ્લો: ${district}`,
    deoExtraNote: '',
    policeStation: `પોલીસ ઇન્સ્પેક્ટરશ્રી,\nપોલીસ સ્ટેશન: ${taluka},\nજિલ્લો: ${district}`,
    rtoOffice: `પ્રાદેશિક વાહન વ્યવહાર અધિકારીશ્રી (RTO),\nજિલ્લો: ${district}`,
    smcDate: todayIso,
    smcTime: '11:00',
    smcResNo: '૦૧',
    smcMembersPresent: '૧૧',
    smcMode: 'સર્વાનુમતે',
    smcChairman: '',
    smcMemberNames: '',
    smcText: `આજરોજ શાળા વ્યવસ્થાપન સમિતિ (SMC) ની બેઠકમાં શૈક્ષણિક વર્ષ ${trip?.academicYear || ''} અંતર્ગત વિદ્યાર્થીઓના સર્વાંગી વિકાસ અને પ્રત્યક્ષ શિક્ષણ હેતુ "${trip?.title || ''}" (સ્થળ: ${venuesStr}) નો શૈક્ષણિક પ્રવાસ તા. ${formatDateIN(trip?.startDate)} ના રોજ આયોજિત કરવા અંગે વિગતવાર ચર્ચા-વિચારણા કરવામાં આવી. વિદ્યાર્થીઓની સંપૂર્ણ સુરક્ષા, વાલી સંમતિ પત્ર, મહિલા એસ્કોર્ટ અને માન્ય વાહનની શરતોને આધીન પ્રવાસની મંજૂરી મેળવવા માટે જિલ્લા શિક્ષણાધિકારીશ્રીની કચેરીમાં દરખાસ્ત મોકલવાનું સર્વાનુમતે ઠરાવવામાં આવે છે.`,
    smcImpl: 'આચાર્યશ્રી દ્વારા પ્રવાસ મંજૂરી ફાઈલ, વાલી સંમતિ પત્રકો અને સુરક્ષા વ્યવસ્થાની કાર્યવાહી પૂર્ણ કરવી.',
    smcRemarks: 'મંજૂર / નોંધ લેવાઈ.',
    budgetBus: 0,
    budgetFood: 0,
    budgetEntry: 0,
    budgetStay: 0,
    budgetOther: 0,
    budgetGrant: 0,
    consentLayout: '2-per-a4', // '2-per-a4' | '1-per-a4'
    consentMode: 'blank',      // 'blank' | 'prefilled'
    compReturned: '',
    compSummary: `તા. ${formatDateIN(trip?.startDate)} ના રોજ આયોજિત "${trip?.title || ''}" શૈક્ષણિક પ્રવાસ આયોજન મુજબ શિસ્તબદ્ધ અને સુખદ વાતાવરણમાં સફળતાપૂર્વક પૂર્ણ થયેલ છે. પ્રવાસમાં જોડાયેલ તમામ વિદ્યાર્થીઓ અને શિક્ષકગણ સુરક્ષિત રીતે શાળાએ પરત ફરેલ છે.`,
    compIncident: 'કોઈ અનિચ્છનીય બનાવ બનેલ નથી.'
  };
}

function renderLetterhead(ctx, showOutward = true) {
  const sp = ctx.school || {};
  const pm = ctx.packetMeta || {};
  const schoolName = sp.name || 'શાળાનું નામ (માસ્ટર સેટઅપમાં ભરો)';
  const addrParts = [sp.address, sp.taluka ? `તા. ${sp.taluka}` : '', sp.district ? `જિ. ${sp.district}` : ''].filter(Boolean);
  const metaParts = [sp.dise ? `DISE: ${sp.dise}` : '', sp.phone ? `ફોન: ${sp.phone}` : '', sp.email || ''].filter(Boolean);

  const headerPart = sp.usePreprintedLetterhead
    ? `<div style="height:${Math.max(10, Math.round((Number(sp.topMarginMm) || 35) * 3.1))}px; flex-shrink:0;"></div>`
    : `
      <div class="pdf-lh-wrap">
        ${sp.logoDataUrl ? `<img class="pdf-lh-logo" src="${sp.logoDataUrl}" alt="" />` : ''}
        <div class="pdf-lh-center">
          <div class="pdf-lh-school">${escapeHtml(schoolName)}</div>
          ${addrParts.length ? `<div class="pdf-lh-sub">${escapeHtml(addrParts.join(', '))}</div>` : ''}
          ${metaParts.length ? `<div class="pdf-lh-sub">${escapeHtml(metaParts.join(' | '))}</div>` : ''}
        </div>
      </div>
    `;

  const outwardPart = showOutward
    ? `
      <div class="pdf-outward-row">
        <span>જા.નં. : ${escapeHtml(pm.outwardNo || '______________')}</span>
        <span>તારીખ : ${escapeHtml(formatDateIN(pm.outwardDate))}</span>
      </div>
    `
    : '';

  return headerPart + outwardPart;
}

function wrapA4Page(ctx, innerHtml, pageNum = null, totalPages = null) {
  const isSerif = ctx.formalFont === 'Noto Serif Gujarati';
  const credit = ctx.creditLine || 'Created by Hitesh L. Goswami';
  const pageTag = (pageNum && totalPages)
    ? `પૃષ્ઠ ${toGuDigits(pageNum)} / ${toGuDigits(totalPages)}`
    : (pageNum ? `પૃષ્ઠ ${toGuDigits(pageNum)}` : '');

  return `
    <div class="a4-page ${isSerif ? 'font-serif' : ''}">
      <div class="a4-body">${innerHtml}</div>
      <div class="pdf-footer">
        <span>${escapeHtml(credit)}</span>
        <span>${escapeHtml(ctx.trip?.title || '')}</span>
        <strong>${escapeHtml(pageTag)}</strong>
      </div>
    </div>
  `;
}

function principalSignBlock(ctx, leftLabel = '') {
  const sp = ctx.school || {};
  return `
    <div class="pdf-sign-row">
      ${leftLabel ? `
        <div class="pdf-sign-box">
          <div class="pdf-sign-line">${escapeHtml(leftLabel)}</div>
        </div>
      ` : '<div></div>'}
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">આચાર્યશ્રીની સહી અને સિક્કો</div>
        <div style="font-size:11px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
        <div style="font-size:10.5px; color:#64748B;">${escapeHtml(sp.name || '')}</div>
      </div>
    </div>
  `;
}

/* ==================== INDIVIDUAL DOCUMENT RENDERERS (RETURN HTML PAGE ARRAY) ==================== */

// 1. Cover & Checklist Index (Two-pass aware: indexRows passed with startPage/endPage)
function renderCoverIndex(ctx) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};
  const indexRows = ctx.indexRows || [];
  const totalPages = ctx.totalPages || 0;
  const heading = ctx.presetMode === 'completion'
    ? 'શૈક્ષણિક પ્રવાસ પૂર્ણતા ફાઈલ'
    : 'શૈક્ષણિક પ્રવાસ મંજૂરી દરખાસ્ત ફાઈલ';

  const busSummary = ctx.buses.length
    ? ctx.buses.map((b) => `${b.label} (${b.regNo})`).join(', ')
    : '—';

  const inner = `
    <div class="pdf-cover-frame">
      ${renderLetterhead(ctx, false)}
      <div class="pdf-cover-title">${escapeHtml(heading)}</div>
      <div class="pdf-cover-sub">${escapeHtml(trip.title || '')} · શૈક્ષણિક વર્ષ ${escapeHtml(trip.academicYear || '—')}</div>

      <div class="pdf-info-grid">
        <div><strong>પ્રવાસ તારીખ:</strong> ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''}</div>
        <div><strong>પ્રવાસ પ્રકાર:</strong> ${trip.type === 'overnight' ? 'રાત્રિરોકાણ પ્રવાસ' : 'એકદિવસીય પ્રવાસ'}</div>
        <div><strong>મુખ્ય સ્થળો:</strong> ${escapeHtml((trip.venues || []).join(', ') || '—')}</div>
        <div><strong>કુલ વિદ્યાર્થીઓ:</strong> ${toGuDigits(ctx.attending.length)} (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})</div>
        <div><strong>સાથે જનાર સ્ટાફ:</strong> ${toGuDigits(ctx.dutiesExpanded.length)} (મહિલા શિક્ષક: ${toGuDigits(ctx.femaleTeachersCount)})</div>
        <div><strong>વાહન વિગત:</strong> ${escapeHtml(busSummary)}</div>
      </div>

      <div class="pdf-section-title" style="margin-top:2px;">ફાઈલ અનુક્રમણિકા અને ચેકલિસ્ટ (Index)</div>
      <table class="pdf-table" style="font-size:11.3px;">
        <thead>
          <tr>
            <th style="width:42px;">ક્રમ</th>
            <th class="pdf-td-left">દસ્તાવેજ / પત્રકની વિગત</th>
            <th style="width:66px;">પાનાં</th>
            <th style="width:94px;">પૃષ્ઠ નં.</th>
          </tr>
        </thead>
        <tbody>
          ${indexRows.map((r, i) => `
            <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
              <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
              <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(r.title)}</td>
              <td class="pdf-td-center">${toGuDigits(r.pageCount)}</td>
              <td class="pdf-td-center" style="font-weight:700; color:#1E3A5F;">
                ${r.startPage === r.endPage ? toGuDigits(r.startPage) : `${toGuDigits(r.startPage)} – ${toGuDigits(r.endPage)}`}
              </td>
            </tr>
          `).join('')}
          <tr class="total-row">
            <td colspan="2" class="pdf-td-right">કુલ પૃષ્ઠ સંખ્યા</td>
            <td class="pdf-td-center">${toGuDigits(totalPages)}</td>
            <td class="pdf-td-center">૧ – ${toGuDigits(totalPages || 1)}</td>
          </tr>
        </tbody>
      </table>

      ${principalSignBlock(ctx, 'પ્રવાસ ઇન્ચાર્જની સહી')}
    </div>
  `;
  return [inner];
}

// 2. DEO Approval Proposal Letter
function renderDeoProposal(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const busStr = ctx.buses.map((b) => `${b.regNo} (${b.operatorName || b.label}, ક્ષમતા: ${toGuDigits(b.capacity)})`).join('; ') || '—';
  const addrLines = String(pm.deoAddressee || '').split('\n').map((l) => escapeHtml(l)).join('<br />');

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસની પૂર્વ મંજૂરી મળવા બાબત (દરખાસ્ત)</div>

    <div style="font-size:13px; font-weight:600; margin-bottom:10px; line-height:1.5;">${addrLines}</div>

    <div style="font-size:13.2px; margin-bottom:10px;">
      <strong>વિષય :</strong> શૈક્ષણિક વર્ષ ${escapeHtml(trip.academicYear || '—')} અંતર્ગત શાળાના વિદ્યાર્થીઓના શૈક્ષણિક પ્રવાસ "${escapeHtml(trip.title || '')}" ની મંજૂરી મળવા બાબત.<br />
      <strong>સંદર્ભ :</strong> શાળા વ્યવસ્થાપન સમિતિ (SMC) નો ઠરાવ નં. ${escapeHtml(pm.smcResNo || '—')}, તા. ${escapeHtml(formatDateIN(pm.smcDate))}.
    </div>

    <p class="pdf-para">મહોદયશ્રી,</p>
    <p class="pdf-para">
      ઉપરોક્ત વિષય અને સંદર્ભ અન્વયે સવિનય જણાવવાનું કે, અમારી શાળાના વિદ્યાર્થીઓના શૈક્ષણિક, સાંસ્કૃતિક અને વ્યવહારુ જ્ઞાનમાં વૃદ્ધિ થાય તે હેતુથી તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong>${trip.endDate && trip.endDate !== trip.startDate ? ` થી તા. <strong>${escapeHtml(formatDateIN(trip.endDate))}</strong>` : ''} દરમિયાન <strong>${escapeHtml(venuesStr)}</strong> ખાતે ${trip.type === 'overnight' ? 'રાત્રિરોકાણ' : 'એકદિવસીય'} શૈક્ષણિક પ્રવાસનું આયોજન કરવામાં આવેલ છે.
    </p>
    ${pm.deoExtraNote ? `<p class="pdf-para">${escapeHtml(pm.deoExtraNote)}</p>` : ''}

    <table class="pdf-table">
      <tbody>
        <tr><td style="width:36%; font-weight:700; background:#F8FAFC;">પ્રવાસનું નામ અને સ્થળ</td><td>${escapeHtml(trip.title)} (${escapeHtml(venuesStr)})</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસ તારીખ અને સમય</td><td>તા. ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''} | ઉપડવાનો સમય: ${escapeHtml(trip.departTime || '—')} | પરત: ${escapeHtml(trip.returnTime || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">ભાગ લેનાર વિદ્યાર્થી સંખ્યા</td><td>કુલ: <strong>${toGuDigits(ctx.attending.length)}</strong> (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">સાથે જનાર શિક્ષકોની વિગત</td><td>કુલ: <strong>${toGuDigits(ctx.dutiesExpanded.length)}</strong> (મહિલા શિક્ષક: ${toGuDigits(ctx.femaleTeachersCount)})</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">નક્કી કરેલ વાહન વિગત</td><td>${escapeHtml(busStr)}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">મુખ્ય પ્રવાસ ઇન્ચાર્જ અને સંપર્ક</td><td>${escapeHtml(ctx.leadTeacher?.name || ctx.school?.principalName || '—')} ${ctx.leadTeacher?.mobile ? `(મો. ${escapeHtml(ctx.leadTeacher.mobile)})` : ''}</td></tr>
      </tbody>
    </table>

    <p class="pdf-para">
      આ પ્રવાસ માટે તમામ વિદ્યાર્થીઓના વાલીઓના લેખિત સંમતિ પત્રકો મેળવવાની, પ્રવાસ દરમિયાન સંપૂર્ણ સલામતી અને શિસ્ત જાળવવાની તથા શિક્ષણ વિભાગની પ્રવર્તમાન સૂચનાઓનું ચુસ્ત પાલન કરવાની ખાતરી આપવામાં આવે છે. જરૂરી તમામ આધાર-પુરાવા અને પત્રકો આ સાથે સામેલ કરેલ છે. તો સદર શૈક્ષણિક પ્રવાસ માટે યોગ્ય મંજૂરી આપવા નમ્ર વિનંતી છે.
    </p>

    <div style="font-size:12px; margin-top:4px;"><strong>બિડાણ :</strong> અનુક્રમણિકા મુજબના તમામ પત્રકો તથા વાહન દસ્તાવેજોની નકલ.</div>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

// 3. Physical SMC Tharaav Book Register Format (Strictly SMC-only)
function renderSmcTharaav(ctx) {
  const pm = ctx.packetMeta || {};
  const trip = ctx.trip || {};
  const membersList = String(pm.smcMemberNames || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const signSlots = membersList.length >= 4
    ? membersList.slice(0, 8)
    : ['SMC અધ્યક્ષશ્રી', 'આચાર્યશ્રી (સભ્ય સચિવ)', 'વાલી સભ્ય ૧', 'વાલી સભ્ય ૨', 'મહિલા સભ્ય', 'શિક્ષક પ્રતિનિધિ'];

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શાળા વ્યવસ્થાપન સમિતિ (SMC) — ઠરાવ બુકની પ્રમાણિત નકલ</div>

    <div class="tharaav-register-box">
      <div class="tharaav-meta-strip">
        <div class="tharaav-meta-cell"><strong>બેઠક તારીખ:</strong> ${escapeHtml(formatDateIN(pm.smcDate))}</div>
        <div class="tharaav-meta-cell"><strong>સમય:</strong> ${escapeHtml(pm.smcTime || '11:00')}</div>
        <div class="tharaav-meta-cell"><strong>હાજર સભ્યો:</strong> ${escapeHtml(pm.smcMembersPresent || '—')}</div>
      </div>

      <table class="tharaav-table">
        <thead>
          <tr>
            <th style="width:68px;">ઠરાવ નં.</th>
            <th style="width:150px;">બેઠકનો એજન્ડા / વિષય</th>
            <th>ઠરાવની વિગતવાર નોંધ (${escapeHtml(pm.smcMode || 'સર્વાનુમતે')})</th>
            <th style="width:130px;">અમલવારી / શેરો</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="pdf-td-center" style="font-weight:700; font-size:13px;">${escapeHtml(pm.smcResNo || '૦૧')}</td>
            <td>
              <strong>શૈક્ષણિક પ્રવાસ આયોજન અંગે:</strong><br />
              ${escapeHtml(trip.title || '')}<br />
              <span style="font-size:11px; color:#475569;">તા. ${escapeHtml(formatDateIN(trip.startDate))}</span>
            </td>
            <td style="text-align:justify; line-height:1.65;">
              ${escapeHtml(pm.smcText || '')}
              <div style="margin-top:8px; font-size:11.5px; color:#334155;">
                <strong>વિદ્યાર્થી સંખ્યા:</strong> ${toGuDigits(ctx.attending.length)} (કુમાર ${toGuDigits(ctx.boysCount)}, કન્યા ${toGuDigits(ctx.girlsCount)}) |
                <strong>શિક્ષક:</strong> ${toGuDigits(ctx.dutiesExpanded.length)} |
                <strong>પસાર રીત:</strong> ${escapeHtml(pm.smcMode || 'સર્વાનુમતે')}
              </div>
            </td>
            <td style="font-size:11.5px; line-height:1.5;">
              <div><strong>અમલવારી:</strong> ${escapeHtml(pm.smcImpl || '—')}</div>
              <div style="margin-top:8px;"><strong>શેરો:</strong> ${escapeHtml(pm.smcRemarks || '—')}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pdf-section-title" style="margin-top:14px;">બેઠકમાં હાજર રહેલ SMC સભ્યોની સહી</div>
    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:42px;">ક્રમ</th>
          <th class="pdf-td-left">સભ્યનું નામ / હોદ્દો</th>
          <th style="width:160px;">સહી</th>
          <th style="width:42px;">ક્રમ</th>
          <th class="pdf-td-left">સભ્યનું નામ / હોદ્દો</th>
          <th style="width:160px;">સહી</th>
        </tr>
      </thead>
      <tbody>
        ${Array.from({ length: Math.ceil(signSlots.length / 2) }).map((_, rIdx) => {
          const left = signSlots[rIdx * 2] || '';
          const right = signSlots[rIdx * 2 + 1] || '';
          return `
            <tr style="height:34px;">
              <td class="pdf-td-center">${toGuDigits(rIdx * 2 + 1)}</td>
              <td>${escapeHtml(left)}</td>
              <td></td>
              <td class="pdf-td-center">${right ? toGuDigits(rIdx * 2 + 2) : ''}</td>
              <td>${escapeHtml(right)}</td>
              <td></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>

    <div style="font-size:12px; font-style:italic; color:#334155; margin-top:4px;">
      પ્રમાણિત કરવામાં આવે છે કે ઉપરોક્ત નકલ અમારી શાળાના અસલ SMC ઠરાવ બુક મુજબ ખરી નકલ છે.
    </div>

    ${principalSignBlock(ctx, pm.smcChairman ? `અધ્યક્ષશ્રી, SMC (${pm.smcChairman})` : 'અધ્યક્ષશ્રી, SMC ની સહી')}
  `;
  return [inner];
}

// 4. Day-wise Route & Timing Schedule
function renderRouteSchedule(ctx) {
  const trip = ctx.trip || {};
  const stops = trip.routeStops || [];

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">દિવસવાર રૂટ, સમયપત્રક અને રોકાણની વિગત</div>

    <div class="pdf-info-grid">
      <div><strong>પ્રવાસનું નામ:</strong> ${escapeHtml(trip.title || '—')}</div>
      <div><strong>તારીખ:</strong> ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''}</div>
      <div><strong>શાળાએ ભેગા થવાનો સમય:</strong> ${escapeHtml(trip.gatherTime || '—')} | <strong>પ્રસ્થાન:</strong> ${escapeHtml(trip.departTime || '—')}</div>
      <div><strong>પરત આવવાનો અંદાજિત સમય:</strong> ${escapeHtml(trip.returnTime || '—')}</div>
    </div>

    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:42px;">ક્રમ</th>
          <th style="width:58px;">દિવસ</th>
          <th class="pdf-td-left">સ્થળ / સ્ટોપ</th>
          <th style="width:68px;">આગમન</th>
          <th style="width:68px;">પ્રસ્થાન</th>
          <th style="width:92px;">રોકાણ સમય</th>
          <th class="pdf-td-left">પ્રવૃત્તિ / હેતુ</th>
        </tr>
      </thead>
      <tbody>
        ${stops.length === 0 ? `
          <tr><td colspan="7" class="pdf-td-center" style="padding:18px; color:#64748B;">પ્રવાસ રૂટ સ્ટોપ ઉમેરવાના બાકી છે ("પ્રવાસ અને રૂટ" વિભાગમાંથી ઉમેરો).</td></tr>
        ` : stops.map((st, idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(idx + 1)}</td>
            <td class="pdf-td-center">દિવસ ${toGuDigits(st.day || 1)}</td>
            <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(st.place)}${st.contact ? `<div style="font-size:10.5px; color:#475569;">સંપર્ક: ${escapeHtml(st.contact)}</div>` : ''}</td>
            <td class="pdf-td-center">${escapeHtml(st.arrivalTime || '—')}</td>
            <td class="pdf-td-center">${escapeHtml(st.departTime || '—')}</td>
            <td class="pdf-td-center">${escapeHtml(st.halt || '—')}</td>
            <td class="pdf-td-left">${escapeHtml(st.activity || '—')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    ${principalSignBlock(ctx, 'પ્રવાસ ઇન્ચાર્જની સહી')}
  `;
  return [inner];
}

// 5. Attending Student List (Auto-paginated, 22 students per A4 page)
function renderStudentList(ctx) {
  const list = ctx.attending || [];
  const perPage = 22;
  const pages = [];
  const totalChunks = Math.max(1, Math.ceil(list.length / perPage));

  for (let c = 0; c < totalChunks; c++) {
    const chunk = list.slice(c * perPage, (c + 1) * perPage);
    const isLast = c === totalChunks - 1;
    const inner = `
      ${renderLetterhead(ctx, false)}
      <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસમાં ભાગ લેનાર વિદ્યાર્થીઓની યાદી ${totalChunks > 1 ? `(ભાગ ${toGuDigits(c + 1)} / ${toGuDigits(totalChunks)})` : ''}</div>

      <div style="display:flex; justify-content:space-between; font-size:12px; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:6px 12px; margin-bottom:8px;">
        <span><strong>પ્રવાસ:</strong> ${escapeHtml(ctx.trip?.title || '')}</span>
        <span><strong>કુલ:</strong> ${toGuDigits(list.length)} | <strong>કુમાર:</strong> ${toGuDigits(ctx.boysCount)} | <strong>કન્યા:</strong> ${toGuDigits(ctx.girlsCount)}</span>
      </div>

      <table class="pdf-table" style="font-size:11.3px;">
        <thead>
          <tr>
            <th style="width:38px;">ક્રમ</th>
            <th style="width:68px;">ધોરણ-વર્ગ</th>
            <th style="width:66px;">રોલ/GR</th>
            <th class="pdf-td-left">વિદ્યાર્થીનું પૂરું નામ</th>
            <th style="width:58px;">જાતિ</th>
            <th style="width:82px;">જન્મ તારીખ</th>
            <th style="width:94px;">વાલી મોબાઈલ</th>
            <th style="width:48px;">સંમતિ</th>
          </tr>
        </thead>
        <tbody>
          ${chunk.length === 0 ? `
            <tr><td colspan="8" class="pdf-td-center" style="padding:18px; color:#64748B;">હજુ કોઈ વિદ્યાર્થી ભાગ લેનાર તરીકે પસંદ થયા નથી.</td></tr>
          ` : chunk.map((st, idx) => {
            const p = ctx.participantMap.get(st.id);
            return `
              <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
                <td class="pdf-td-center">${toGuDigits(c * perPage + idx + 1)}</td>
                <td class="pdf-td-center">${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</td>
                <td class="pdf-td-center">${escapeHtml(st.rollOrGr || '—')}</td>
                <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(st.name)}</td>
                <td class="pdf-td-center">${st.gender === 'F' ? 'કન્યા' : 'કુમાર'}</td>
                <td class="pdf-td-center">${escapeHtml(formatDateIN(st.dob))}</td>
                <td class="pdf-td-center">${escapeHtml(st.parentMobile || '—')}</td>
                <td class="pdf-td-center">${p?.consentReceived ? '✓' : '—'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      ${isLast ? principalSignBlock(ctx, 'વર્ગ શિક્ષક / પ્રવાસ ઇન્ચાર્જ') : ''}
    `;
    pages.push(inner);
  }
  return pages;
}

// 6. Teacher & Staff Duty Allocation Order
function renderTeacherDuties(ctx) {
  const trip = ctx.trip || {};
  const list = ctx.dutiesExpanded || [];

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ — શિક્ષક અને સ્ટાફ જવાબદારી હુકમ</div>

    <p class="pdf-para">
      આથી હુકમ કરવામાં આવે છે કે, શાળાના તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> માં વિદ્યાર્થીઓની સંપૂર્ણ સુરક્ષા, શિસ્ત, હાજરી ગણતરી અને વ્યવસ્થાપન માટે નીચે દર્શાવેલ શિક્ષકો/સ્ટાફની જવાબદારી સોંપવામાં આવે છે.
    </p>

    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:42px;">ક્રમ</th>
          <th class="pdf-td-left">શિક્ષક / સ્ટાફનું નામ</th>
          <th style="width:105px;">હોદ્દો</th>
          <th style="width:56px;">જાતિ</th>
          <th class="pdf-td-left">સોંપાયેલ જવાબદારી</th>
          <th style="width:94px;">મોબાઈલ નં.</th>
          <th style="width:82px;">સહી</th>
        </tr>
      </thead>
      <tbody>
        ${list.length === 0 ? `
          <tr><td colspan="7" class="pdf-td-center" style="padding:18px; color:#64748B;">હજુ કોઈ શિક્ષકને જવાબદારી સોંપાઈ નથી.</td></tr>
        ` : list.map((item, idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(idx + 1)}</td>
            <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(item.teacher?.name || '—')}</td>
            <td class="pdf-td-center">${escapeHtml(item.teacher?.designation || '—')}</td>
            <td class="pdf-td-center">${item.teacher?.gender === 'F' ? 'સ્ત્રી' : 'પુરુષ'}</td>
            <td class="pdf-td-left">
              <strong>${escapeHtml(item.role)}</strong>
              ${item.bus ? `<div style="font-size:10.5px; color:#475569;">વાહન: ${escapeHtml(item.bus.label)} (${escapeHtml(item.bus.regNo)})</div>` : ''}
              ${item.notes ? `<div style="font-size:10.5px; color:#475569;">${escapeHtml(item.notes)}</div>` : ''}
            </td>
            <td class="pdf-td-center">${escapeHtml(item.teacher?.mobile || '—')}</td>
            <td></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="background:#F0F4F8; border:1px solid #CBD5E1; border-radius:6px; padding:8px 12px; font-size:12px; margin-top:6px;">
      <strong>મહિલા એસ્કોર્ટ અને શિક્ષક પ્રમાણ પ્રમાણપત્ર :</strong>
      કુલ વિદ્યાર્થીઓ ${toGuDigits(ctx.attending.length)} સામે ${toGuDigits(list.length)} શિક્ષકોની નિયુક્તિ કરેલ છે.
      ${ctx.girlsCount > 0
        ? `પ્રવાસમાં ${toGuDigits(ctx.girlsCount)} કન્યાઓ ભાગ લઈ રહી હોવાથી તેની ખાસ સંભાળ માટે ${toGuDigits(ctx.femaleTeachersCount)} મહિલા શિક્ષકની નિમણૂક કરવામાં આવેલ છે.`
        : 'પ્રવાસમાં તમામ વિદ્યાર્થીઓની દેખરેખ માટે પૂરતો સ્ટાફ નિયુક્ત કરેલ છે.'}
    </div>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

// 7. Principal's Safety Undertaking / Declaration
function renderPrincipalUndertaking(ctx) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">આચાર્યશ્રીનું સુરક્ષા અને શિસ્ત અંગેનું બાંહેધરી પત્રક</div>

    <p class="pdf-para">
      હું, <strong>${escapeHtml(sp.principalName || '________________')}</strong>, આચાર્ય / ઇન્ચાર્જ આચાર્ય, <strong>${escapeHtml(sp.name || '________________')}</strong>, આથી લેખિત બાંહેધરી આપું છું કે અમારી શાળા દ્વારા તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ આયોજિત શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> દરમિયાન નીચેની તમામ સુરક્ષા શરતોનું ચુસ્તપણે પાલન કરવામાં આવશે :
    </p>

    <ol class="pdf-list">
      <li>પ્રવાસમાં ભાગ લેનાર દરેક વિદ્યાર્થીના વાલીનું લેખિત સંમતિ પત્ર મેળવ્યા બાદ જ વિદ્યાર્થીને પ્રવાસમાં સામેલ કરવામાં આવશે.</li>
      <li>પ્રવાસમાં માન્ય RTO પરમિટ, ફિટનેસ, વીમો, PUC ધરાવતા વાહન અને અનુભવી લાયસન્સધારક ડ્રાઇવરની જ સેવા લેવામાં આવશે.</li>
      <li>વાહનની નક્કી કરેલ બેઠક ક્ષમતા કરતા વધારે વિદ્યાર્થીઓને બેસાડવામાં આવશે નહીં તથા વાહનની ગતિ મર્યાદા નિયંત્રણમાં રાખવામાં આવશે.</li>
      <li>નદી, તળાવ, ડેમ, દરિયાકિનારો, ઝરણાં કે અન્ય જોખમી જળાશયોમાં વિદ્યાર્થીઓને ન્હાવા કે ઊંડા પાણીમાં જવાની સખત મનાઈ રાખવામાં આવશે.</li>
      <li>પ્રવાસ દરમિયાન દરેક સ્ટોપ પર QR કોડ / હાજરી પત્રકથી તમામ વિદ્યાર્થીઓની ચોકસાઈપૂર્વક ગણતરી કર્યા બાદ જ બસ ઉપાડવામાં આવશે.</li>
      <li>દરેક વિદ્યાર્થીને શાળાનું નામ અને મુખ્ય શિક્ષકનો મોબાઈલ નંબર ધરાવતું પ્રવાસ ઓળખપત્ર (ID Card) પહેરાવવામાં આવશે.</li>
      <li>કન્યાઓની સલામતી અને સંભાળ માટે મહિલા શિક્ષક (એસ્કોર્ટ) સતત સાથે રહેશે.</li>
      <li>બસમાં સંપૂર્ણ પ્રાથમિક સારવાર પેટી (First-Aid Box), પીવાનું સ્વચ્છ પાણી અને ૧૦૮ / ૧૧૨ કટોકટી સંપર્ક વિગતો ઉપલબ્ધ રાખવામાં આવશે.</li>
      <li>વિદ્યાર્થીઓને સ્વચ્છ, તાજો અને આરોગ્યપ્રદ ખોરાક પૂરો પાડવામાં આવશે તથા કોઈપણ અનિચ્છનીય પરિસ્થિતિમાં તુરંત જ ઉપરી અધિકારી અને વાલીને જાણ કરવામાં આવશે.</li>
      <li>પ્રવાસ પૂર્ણ થયેથી તમામ વિદ્યાર્થીઓને સુરક્ષિત શાળાએ પરત લાવી વાલીઓને સોંપવામાં આવશે અને પૂર્ણતા અહેવાલ રજૂ કરવામાં આવશે.</li>
    </ol>

    <div style="font-size:12px; margin-top:6px;">
      <strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')} &nbsp;&nbsp;|&nbsp;&nbsp;
      <strong>તારીખ :</strong> ${escapeHtml(formatDateIN(ctx.packetMeta?.outwardDate))}
    </div>

    ${principalSignBlock(ctx, 'મુખ્ય પ્રવાસ ઇન્ચાર્જની સહી')}
  `;
  return [inner];
}

// 8. Estimated Budget, Fee Collection & Grant Summary
function renderBudgetEstimate(ctx) {
  const pm = ctx.packetMeta || {};
  const trip = ctx.trip || {};
  const stuCount = ctx.attending.length;
  const expectedFees = ctx.attending.reduce((sum, s) => {
    const p = ctx.participantMap.get(s.id);
    return sum + (Number(p?.feeRequired ?? trip.defaultFee) || 0);
  }, 0);
  const collectedFees = ctx.attending.reduce((sum, s) => {
    const p = ctx.participantMap.get(s.id);
    return sum + (Number(p?.feePaid) || 0);
  }, 0);
  const grantAmt = Number(pm.budgetGrant) || 0;
  const totalEstIncome = expectedFees + grantAmt;

  const expRows = [
    { label: 'બસ ભાડું / ટ્રાન્સપોર્ટ અને ટોલ ખર્ચ', amt: Number(pm.budgetBus) || 0 },
    { label: 'વિદ્યાર્થી તથા સ્ટાફ ભોજન, નાસ્તો અને પીવાનું પાણી', amt: Number(pm.budgetFood) || 0 },
    { label: 'પ્રવેશ ટિકિટ, મ્યુઝિયમ અને ગાઈડ ખર્ચ', amt: Number(pm.budgetEntry) || 0 },
    { label: 'રાત્રિરોકાણ / હોલ ભાડું (જો લાગુ હોય તો)', amt: Number(pm.budgetStay) || 0 },
    { label: 'પ્રાથમિક સારવાર, ID કાર્ડ પ્રિન્ટિંગ અને પરચુરણ ખર્ચ', amt: Number(pm.budgetOther) || 0 }
  ];
  const totalEstExp = expRows.reduce((a, r) => a + r.amt, 0);
  const perStudentCost = stuCount > 0 ? Math.round(totalEstExp / stuCount) : 0;

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ — અંદાજિત આવક, ફાળો, ગ્રાન્ટ અને ખર્ચ પત્રક</div>

    <div class="pdf-info-grid">
      <div><strong>પ્રવાસ:</strong> ${escapeHtml(trip.title || '')}</div>
      <div><strong>કુલ વિદ્યાર્થીઓ:</strong> ${toGuDigits(stuCount)} | <strong>વિદ્યાર્થી દીઠ ફી:</strong> ${escapeHtml(formatINR(trip.defaultFee || 0))}</div>
    </div>

    <div class="pdf-section-title">અ. અંદાજિત આવક અને ફાળો</div>
    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:46px;">ક્રમ</th>
          <th class="pdf-td-left">આવકની વિગત</th>
          <th style="width:140px;">રકમ (₹)</th>
        </tr>
      </thead>
      <tbody>
        <tr><td class="pdf-td-center">૧</td><td>વિદ્યાર્થી ફાળો (કુલ અંદાજિત — હાલ જમા: ${escapeHtml(formatINR(collectedFees))})</td><td class="pdf-td-right">${escapeHtml(formatINR(expectedFees))}</td></tr>
        <tr class="alt-row"><td class="pdf-td-center">૨</td><td>શાળા ગ્રાન્ટ / લોકફાળો / અન્ય સહાય</td><td class="pdf-td-right">${escapeHtml(formatINR(grantAmt))}</td></tr>
        <tr class="total-row"><td colspan="2" class="pdf-td-right">કુલ અંદાજિત આવક</td><td class="pdf-td-right">${escapeHtml(formatINR(totalEstIncome))}</td></tr>
      </tbody>
    </table>

    <div class="pdf-section-title">બ. અંદાજિત ખર્ચની વિગત</div>
    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:46px;">ક્રમ</th>
          <th class="pdf-td-left">ખર્ચનું સદર</th>
          <th style="width:140px;">અંદાજિત રકમ (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${expRows.map((r, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
            <td>${escapeHtml(r.label)}</td>
            <td class="pdf-td-right">${escapeHtml(formatINR(r.amt))}</td>
          </tr>
        `).join('')}
        <tr class="total-row">
          <td colspan="2" class="pdf-td-right">કુલ અંદાજિત ખર્ચ (વિદ્યાર્થી દીઠ આશરે ${escapeHtml(formatINR(perStudentCost))})</td>
          <td class="pdf-td-right">${escapeHtml(formatINR(totalEstExp))}</td>
        </tr>
      </tbody>
    </table>

    <p class="pdf-para" style="font-size:12px;">
      નોંધ: પ્રવાસ પૂર્ણ થયેથી તમામ અસલ બિલ-વાઉચર મુજબનો ખરેખર હિસાબ તૈયાર કરી શાળા રેકોર્ડ તથા SMC સમક્ષ રજૂ કરવામાં આવશે.
    </p>

    ${principalSignBlock(ctx, 'હિસાબ જવાબદાર શિક્ષક')}
  `;
  return [inner];
}

// 9. Parent Consent & Indemnity Letter (1-per-A4 or 2-per-A4, Blank or Prefilled)
function buildConsentBlockHtml(ctx, student = null, compact = false) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '________';
  const stName = student ? student.name : '________________________________________';
  const stClass = student ? `${student.std || ''}${student.div ? `-${student.div}` : ''}` : '________';
  const stRoll = student ? (student.rollOrGr || '____') : '________';
  const stMob = student ? (student.parentMobile || '____________') : '__________________';
  const stMed = student?.medicalNote || '__________________';
  const feeStr = trip.defaultFee ? formatINR(trip.defaultFee) : '₹ ______';

  const fs = compact ? '11.4px' : '13px';
  const lh = compact ? '1.46' : '1.65';

  return `
    <div style="font-size:${fs}; line-height:${lh}; display:flex; flex-direction:column; height:100%; justify-content:space-between;">
      <div>
        <div style="text-align:center; border-bottom:1.5px solid #1E3A5F; padding-bottom:4px; margin-bottom:6px;">
          <div style="font-size:${compact ? '14px' : '17px'}; font-weight:700; color:#1E3A5F;">${escapeHtml(sp.name || 'શાળાનું નામ')}</div>
          <div style="font-size:${compact ? '12.5px' : '14.5px'}; font-weight:700; color:#0F766E;">વાલી સંમતિ અને બાંહેધરી પત્ર (શૈક્ષણિક પ્રવાસ)</div>
        </div>

        <div style="margin-bottom:5px;">
          <strong>પ્રતિ, આચાર્યશ્રી,</strong> ${escapeHtml(sp.name || '________________________')}
        </div>

        <p style="margin:0 0 6px; text-align:justify;">
          હું નીચે સહી કરનાર વાલી આથી મારી સંપૂર્ણ સંમતિ આપું છું કે મારા પુત્ર / પુત્રી <strong>${escapeHtml(stName)}</strong> (ધોરણ/વર્ગ: <strong>${escapeHtml(stClass)}</strong>, રોલ/GR નં.: <strong>${escapeHtml(stRoll)}</strong>) ને શાળા દ્વારા તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ આયોજિત <strong>${escapeHtml(trip.title || '')}</strong> (સ્થળ: ${escapeHtml(venuesStr)}) માં જોડાવાની મારી રાજીખુશીથી મંજૂરી છે.
        </p>

        <p style="margin:0 0 6px; text-align:justify;">
          પ્રવાસ દરમિયાન મારું બાળક શિક્ષકશ્રીઓની તમામ સૂચનાઓ અને શિસ્તનું પાલન કરશે તેની ખાતરી આપું છું. શાળા તરફથી પૂરતી કાળજી રાખવા છતાં કુદરતી આફત કે અણધારી ઘટના બને તો તે અંગે શાળા કે શિક્ષકશ્રીઓની કોઈ વ્યક્તિગત જવાબદારી રહેશે નહીં. પ્રવાસ ફાળો <strong>${escapeHtml(feeStr)}</strong> ભરવા સંમત છું.
        </p>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px 12px; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:5px 8px; font-size:${compact ? '11px' : '12px'};">
          <div><strong>વાલીનો મોબાઈલ:</strong> ${escapeHtml(stMob)}</div>
          <div><strong>આરોગ્ય / એલર્જી નોંધ:</strong> ${escapeHtml(stMed)}</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:${compact ? '16px' : '36px'}; font-size:${compact ? '11.2px' : '12.5px'};">
        <div>તારીખ : ___ / ___ / ______</div>
        <div style="text-align:center;">
          <div style="border-top:1px solid #334155; padding-top:3px; min-width:170px; font-weight:700; color:#1E3A5F;">વાલીની સહી અને પૂરું નામ</div>
        </div>
      </div>
    </div>
  `;
}

function renderParentConsent(ctx) {
  const pm = ctx.packetMeta || {};
  const isTwoUp = pm.consentLayout !== '1-per-a4';
  const isPrefilled = pm.consentMode === 'prefilled' && ctx.attending.length > 0;

  if (!isPrefilled) {
    if (isTwoUp) {
      return [`
        <div style="display:flex; flex-direction:column; flex:1; justify-content:space-between;">
          <div class="consent-half">${buildConsentBlockHtml(ctx, null, true)}</div>
          <div class="consent-cut-line"><span class="consent-cut-label">✂ અહીંથી કાપવું</span></div>
          <div class="consent-half">${buildConsentBlockHtml(ctx, null, true)}</div>
        </div>
      `];
    }
    return [`
      ${renderLetterhead(ctx, false)}
      <div style="flex:1; display:flex; flex-direction:column; margin-top:8px;">
        ${buildConsentBlockHtml(ctx, null, false)}
      </div>
    `];
  }

  // Prefilled for attending students
  const pages = [];
  if (isTwoUp) {
    for (let i = 0; i < ctx.attending.length; i += 2) {
      const s1 = ctx.attending[i];
      const s2 = ctx.attending[i + 1] || null;
      pages.push(`
        <div style="display:flex; flex-direction:column; flex:1; justify-content:space-between;">
          <div class="consent-half">${buildConsentBlockHtml(ctx, s1, true)}</div>
          <div class="consent-cut-line"><span class="consent-cut-label">✂ અહીંથી કાપવું</span></div>
          <div class="consent-half">${s2 ? buildConsentBlockHtml(ctx, s2, true) : buildConsentBlockHtml(ctx, null, true)}</div>
        </div>
      `);
    }
  } else {
    for (const st of ctx.attending) {
      pages.push(`
        ${renderLetterhead(ctx, false)}
        <div style="flex:1; display:flex; flex-direction:column; margin-top:8px;">
          ${buildConsentBlockHtml(ctx, st, false)}
        </div>
      `);
    }
  }
  return pages;
}

// 10. Medical / Allergy / Special Care List
function renderMedicalList(ctx) {
  const medStudents = ctx.attending.filter((s) => Boolean(s.medicalNote) || Boolean(s.bloodGroup));

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">વિદ્યાર્થી આરોગ્ય, બ્લડ ગ્રુપ અને વિશેષ કાળજી યાદી</div>

    <p class="pdf-para">
      પ્રવાસ દરમિયાન પ્રાથમિક સારવાર (First-Aid) જવાબદાર શિક્ષક માટે ખાસ ધ્યાન રાખવાની વિદ્યાર્થી આરોગ્ય, એલર્જી, બસ મુસાફરી (Motion Sickness) અને બ્લડ ગ્રુપની વિગત :
    </p>

    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:40px;">ક્રમ</th>
          <th class="pdf-td-left">વિદ્યાર્થીનું નામ</th>
          <th style="width:68px;">ધોરણ</th>
          <th style="width:68px;">બ્લડ ગ્રુપ</th>
          <th class="pdf-td-left">આરોગ્ય / એલર્જી / દવાની નોંધ</th>
          <th style="width:94px;">વાલી મોબાઈલ</th>
        </tr>
      </thead>
      <tbody>
        ${medStudents.length === 0 ? `
          <tr><td colspan="6" class="pdf-td-center" style="padding:18px; color:#15803D; font-weight:600;">ભાગ લેનાર કોઈપણ વિદ્યાર્થી માટે કોઈ વિશેષ આરોગ્ય/એલર્જી નોંધ દાખલ થયેલ નથી.</td></tr>
        ` : medStudents.map((st, idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(idx + 1)}</td>
            <td style="font-weight:600;">${escapeHtml(st.name)}</td>
            <td class="pdf-td-center">${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</td>
            <td class="pdf-td-center" style="font-weight:700; color:#B91C1C;">${escapeHtml(st.bloodGroup || '—')}</td>
            <td>${escapeHtml(st.medicalNote || 'સામાન્ય')}</td>
            <td class="pdf-td-center">${escapeHtml(st.parentMobile || '—')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="background:#FEF4E2; border:1px solid #F4D299; border-radius:6px; padding:8px 12px; font-size:12px;">
      <strong>કટોકટી હેલ્પલાઇન :</strong> ૧૦૮ (એમ્બ્યુલન્સ) · ૧૧૨ (ઈમરજન્સી) · ૧૦૦ (પોલીસ) · ૧૦૯૮ (ચાઈલ્ડ હેલ્પલાઇન)
    </div>

    ${principalSignBlock(ctx, 'પ્રાથમિક સારવાર જવાબદાર શિક્ષક')}
  `;
  return [inner];
}

// 11. First-Aid & Emergency Kit Checklist
function renderFirstAidKit(ctx) {
  const items = DEFAULT_FIRST_AID_ITEMS;

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">પ્રાથમિક સારવાર પેટી (First-Aid) અને કટોકટી કિટ ચેકલિસ્ટ</div>

    <p class="pdf-para">
      પ્રવાસ માટે બસ ઉપડતા પહેલા નીચે દર્શાવેલ પ્રાથમિક સારવારની વસ્તુઓ તથા આવશ્યક સામગ્રી તપાસીને જવાબદાર શિક્ષક પાસે સુરક્ષિત રાખવાની રહેશે :
    </p>

    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:44px;">ક્રમ</th>
          <th class="pdf-td-left">સામગ્રી / દવાની વિગત</th>
          <th style="width:90px;">ઉપલબ્ધ (✓)</th>
          <th style="width:130px;">નોંધ / મુદત</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
            <td>${escapeHtml(item)}</td>
            <td class="pdf-td-center" style="font-size:16px;">☐</td>
            <td></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="pdf-section-title">વિદ્યાર્થીઓએ સાથે લાવવાની વસ્તુઓ</div>
    <ul class="pdf-list">
      ${(ctx.trip?.itemsToCarry || []).map((it) => `<li>${escapeHtml(it)}</li>`).join('')}
    </ul>

    ${principalSignBlock(ctx, 'કિટ ચકાસણી કરનાર શિક્ષક')}
  `;
  return [inner];
}

// 12. Police Station Intimation Letter
function renderPoliceLetter(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const addrHtml = String(pm.policeStation || '').split('\n').map((l) => escapeHtml(l)).join('<br />');

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">નજીકના પોલીસ સ્ટેશનને શૈક્ષણિક પ્રવાસની આગોતરી જાણ</div>

    <div style="font-size:13px; font-weight:600; margin-bottom:10px; line-height:1.5;">પ્રતિ,<br />${addrHtml}</div>

    <div style="font-size:13.2px; margin-bottom:10px;">
      <strong>વિષય :</strong> શાળાના શૈક્ષણિક પ્રવાસ "${escapeHtml(trip.title || '')}" અંગે આગોતરી જાણ કરવા બાબત.
    </div>

    <p class="pdf-para">મહોદયશ્રી,</p>
    <p class="pdf-para">
      સવિનય જણાવવાનું કે અમારી શાળાના વિદ્યાર્થીઓનો શૈક્ષણિક પ્રવાસ તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong>${trip.endDate && trip.endDate !== trip.startDate ? ` થી તા. <strong>${escapeHtml(formatDateIN(trip.endDate))}</strong>` : ''} દરમિયાન <strong>${escapeHtml(venuesStr)}</strong> ખાતે યોજવામાં આવેલ છે. વિદ્યાર્થીઓની સુરક્ષા અને કટોકટીના સમયે સંકલન હેતુ પ્રવાસની મુખ્ય વિગતો નીચે મુજબ જાણ સારુ રજૂ કરીએ છીએ :
    </p>

    <table class="pdf-table">
      <tbody>
        <tr><td style="width:36%; font-weight:700; background:#F8FAFC;">પ્રવાસ તારીખ અને સમય</td><td>તા. ${escapeHtml(formatDateIN(trip.startDate))} | પ્રસ્થાન: ${escapeHtml(trip.departTime || '—')} | પરત: ${escapeHtml(trip.returnTime || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસના સ્થળો / રૂટ</td><td>${escapeHtml(venuesStr)}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">કુલ વિદ્યાર્થી અને સ્ટાફ</td><td>વિદ્યાર્થી: ${toGuDigits(ctx.attending.length)} (કુમાર ${toGuDigits(ctx.boysCount)}, કન્યા ${toGuDigits(ctx.girlsCount)}) | શિક્ષક: ${toGuDigits(ctx.dutiesExpanded.length)}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">વાહન નંબર અને ડ્રાઇવર</td><td>${escapeHtml(ctx.buses.map((b) => `${b.regNo} (${b.driverName || '—'}, મો. ${b.driverMobile || '—'})`).join(' ; ') || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસ ઇન્ચાર્જ સંપર્ક</td><td>${escapeHtml(ctx.leadTeacher?.name || ctx.school?.principalName || '—')} — મો. ${escapeHtml(ctx.leadTeacher?.mobile || ctx.school?.phone || '—')}</td></tr>
      </tbody>
    </table>

    <p class="pdf-para">
      આપશ્રીની કચેરીની જાણ અને જરૂર પડે ત્યારે યોગ્ય સુરક્ષા સહયોગ મળી રહે તે માટે આ પત્ર પાઠવવામાં આવે છે.
    </p>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

// 13. RTO Intimation & Vehicle Validity Summary Letter
function renderRtoLetter(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const addrHtml = String(pm.rtoOffice || '').split('\n').map((l) => escapeHtml(l)).join('<br />');

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">પ્રાદેશિક વાહન વ્યવહાર કચેરી (RTO) ને પ્રવાસ વાહન અંગે જાણ પત્ર</div>

    <div style="font-size:13px; font-weight:600; margin-bottom:10px; line-height:1.5;">પ્રતિ,<br />${addrHtml}</div>

    <div style="font-size:13.2px; margin-bottom:10px;">
      <strong>વિષય :</strong> શાળાના શૈક્ષણિક પ્રવાસમાં વપરાનાર વાહનની વિગતો જાણ સારુ રજૂ કરવા બાબત.
    </div>

    <p class="pdf-para">
      મહોદયશ્રી, અમારી શાળા દ્વારા તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ આયોજિત શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> માટે નીચે મુજબના વાહનની પસંદગી કરવામાં આવેલ છે. વાહનના જરૂરી કાગળોની માન્યતા વિગત આપની જાણ સારુ રજૂ છે :
    </p>

    <table class="pdf-table" style="font-size:11.2px;">
      <thead>
        <tr>
          <th class="pdf-td-left">વાહન નંબર અને માલિક</th>
          <th style="width:52px;">ક્ષમતા</th>
          <th style="width:76px;">RC મુદત</th>
          <th style="width:76px;">વીમો</th>
          <th style="width:76px;">ફિટનેસ</th>
          <th style="width:76px;">પરમિટ</th>
          <th style="width:76px;">PUC</th>
        </tr>
      </thead>
      <tbody>
        ${ctx.buses.length === 0 ? `
          <tr><td colspan="7" class="pdf-td-center" style="padding:16px; color:#64748B;">આ પ્રવાસ માટે હજુ કોઈ વાહન પસંદ થયું નથી.</td></tr>
        ` : ctx.buses.map((b, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td><strong>${escapeHtml(b.regNo)}</strong><div style="font-size:10.5px; color:#475569;">${escapeHtml(b.operatorName || b.label)}</div></td>
            <td class="pdf-td-center">${toGuDigits(b.capacity || 0)}</td>
            <td class="pdf-td-center">${escapeHtml(formatDateIN(b.docs?.rcExpiry))}</td>
            <td class="pdf-td-center">${escapeHtml(formatDateIN(b.docs?.insExpiry))}</td>
            <td class="pdf-td-center">${escapeHtml(formatDateIN(b.docs?.fitnessExpiry))}</td>
            <td class="pdf-td-center">${escapeHtml(formatDateIN(b.docs?.permitExpiry))}</td>
            <td class="pdf-td-center">${escapeHtml(formatDateIN(b.docs?.pucExpiry))}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <p class="pdf-para">
      ઉપરોક્ત વાહનમાં નક્કી કરેલ ક્ષમતા મુજબ જ વિદ્યાર્થીઓ (કુલ ${toGuDigits(ctx.attending.length)}) તથા સ્ટાફ (${toGuDigits(ctx.dutiesExpanded.length)}) મુસાફરી કરશે અને ટ્રાફિક નિયમોનું સંપૂર્ણ પાલન કરવામાં આવશે.
    </p>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

// 14. Vehicle & Driver Details + Driver Safety Undertaking
function renderDriverUndertaking(ctx) {
  const trip = ctx.trip || {};
  const bus = ctx.buses[0] || {};

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">વાહન અને ડ્રાઇવરની વિગત તથા સલામતી બાંહેધરી પત્રક</div>

    <table class="pdf-table">
      <tbody>
        ${ctx.buses.length > 0 ? ctx.buses.map((b, i) => `
          <tr>
            <td style="width:28%; font-weight:700; background:#F8FAFC;">વાહન ${toGuDigits(i + 1)} અને નંબર</td>
            <td><strong>${escapeHtml(b.regNo)}</strong> — ${escapeHtml(b.label)} ${b.operatorName ? `(${escapeHtml(b.operatorName)})` : ''} | ક્ષમતા: ${toGuDigits(b.capacity)} સીટ</td>
          </tr>
          <tr>
            <td style="font-weight:700; background:#F8FAFC;">ડ્રાઇવરનું નામ અને લાયસન્સ</td>
            <td>${escapeHtml(b.driverName || '________________')} | લાયસન્સ નં.: <strong>${escapeHtml(b.driverLicenceNo || '________________')}</strong> | મો.: ${escapeHtml(b.driverMobile || '____________')}</td>
          </tr>
        `).join('') : `
          <tr><td colspan="2" class="pdf-td-center">વાહન અને ડ્રાઇવરની વિગત ઉમેરવાની બાકી છે.</td></tr>
        `}
      </tbody>
    </table>

    <div class="pdf-section-title">ડ્રાઇવરશ્રીનું લેખિત બાંહેધરી પત્રક</div>
    <p class="pdf-para">
      હું નીચે સહી કરનાર ડ્રાઇવર <strong>${escapeHtml(bus.driverName || '________________________')}</strong> આથી ખાતરી અને બાંહેધરી આપું છું કે, તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ <strong>${escapeHtml(ctx.school?.name || '')}</strong> ના શૈક્ષણિક પ્રવાસમાં મારી ફરજ દરમિયાન :
    </p>

    <ol class="pdf-list">
      <li>હું માન્ય હેવી/ટ્રાન્સપોર્ટ ડ્રાઇવિંગ લાયસન્સ ધરાવું છું તથા વાહનના તમામ અસલ કાગળો (RC, વીમો, ફિટનેસ, પરમિટ, PUC) બસમાં સાથે રાખીશ.</li>
      <li>પ્રવાસ દરમિયાન કોઈપણ પ્રકારના નશાકારક પદાર્થનું સેવન કરીશ નહીં અને વાહન ચલાવતી વખતે મોબાઈલ ફોનનો ઉપયોગ કરીશ નહીં.</li>
      <li>હાઇવે તથા ગ્રામ્ય રસ્તાઓ પર નિર્ધારિત ગતિ મર્યાદા અને ટ્રાફિક નિયમોનું સંપૂર્ણ પાલન કરીશ.</li>
      <li>બસમાં અગ્નિશામક યંત્ર (Fire Extinguisher), ફર્સ્ટ-એઇડ બોક્સ અને ઇમરજન્સી એક્ઝિટ કાર્યરત સ્થિતિમાં રાખીશ.</li>
      <li>વિદ્યાર્થીઓને સુરક્ષિત સ્થળે જ ચઢાવીશ અને ઉતારીશ તથા શિક્ષકશ્રીની ગણતરી પૂર્ણ થયા બાદ જ બસ ઉપાડીશ.</li>
    </ol>

    <div class="pdf-sign-row">
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">ડ્રાઇવરની સહી અને મોબાઈલ નં.</div>
        <div style="font-size:11px; color:#475569;">${escapeHtml(bus.driverName || '')}</div>
      </div>
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">ટ્રાવેલ્સ માલિક / સંચાલકની સહી</div>
        <div style="font-size:11px; color:#475569;">${escapeHtml(bus.operatorName || '')}</div>
      </div>
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">આચાર્યશ્રીની સહી</div>
      </div>
    </div>
  `;
  return [inner];
}

// 16. Post-Trip Completion Report (Part D)
function renderCompletionReport(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const sentCnt = ctx.attending.length;
  const returnedCnt = pm.compReturned !== '' && pm.compReturned !== undefined ? Number(pm.compReturned) : sentCnt;

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ પૂર્ણતા અહેવાલ (Tour Completion Report)</div>

    <table class="pdf-table">
      <tbody>
        <tr><td style="width:36%; font-weight:700; background:#F8FAFC;">પ્રવાસનું નામ અને વર્ષ</td><td>${escapeHtml(trip.title || '')} (${escapeHtml(trip.academicYear || '—')})</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસ તારીખ</td><td>તા. ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">મુલાકાત લીધેલ સ્થળો</td><td>${escapeHtml((trip.venues || []).join(', ') || (trip.routeStops || []).map((s) => s.place).join(', ') || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસમાં ગયેલ / પરત આવેલ વિદ્યાર્થીઓ</td><td>ગયેલ: <strong>${toGuDigits(sentCnt)}</strong> (કુમાર ${toGuDigits(ctx.boysCount)}, કન્યા ${toGuDigits(ctx.girlsCount)}) | સુરક્ષિત પરત: <strong>${toGuDigits(returnedCnt)}</strong></td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">સાથે ગયેલ શિક્ષકો</td><td>${toGuDigits(ctx.dutiesExpanded.length)} (${escapeHtml(ctx.dutiesExpanded.map((d) => d.teacher?.name).filter(Boolean).join(', ') || '—')})</td></tr>
      </tbody>
    </table>

    <div class="pdf-section-title">પ્રવાસ પૂર્ણતા સારાંશ અને શૈક્ષણિક ફળશ્રુતિ</div>
    <p class="pdf-para">${escapeHtml(pm.compSummary || '')}</p>

    <div class="pdf-section-title">અનિચ્છનીય બનાવ / વિશેષ નોંધ</div>
    <p class="pdf-para">${escapeHtml(pm.compIncident || 'કોઈ અનિચ્છનીય બનાવ બનેલ નથી.')}</p>

    ${principalSignBlock(ctx, 'પ્રવાસ ઇન્ચાર્જની સહી')}
  `;
  return [inner];
}

// 17. Final Income-Expense Accounts Sheet (Part D)
function renderFinalAccounts(ctx) {
  const pm = ctx.packetMeta || {};
  const trip = ctx.trip || {};
  const ledger = ctx.ledger || [];

  const collectedFees = ctx.attending.reduce((sum, s) => {
    const p = ctx.participantMap.get(s.id);
    return sum + (Number(p?.feePaid) || 0);
  }, 0);

  const extraIncome = ledger.filter((x) => x.kind === 'income');
  const expenseItems = ledger.filter((x) => x.kind === 'expense');

  const incomeRows = [
    { head: `વિદ્યાર્થી પ્રવાસ ફાળો (${toGuDigits(ctx.attending.length)} વિદ્યાર્થી)`, amt: collectedFees },
    ...(Number(pm.budgetGrant) > 0 && extraIncome.length === 0 ? [{ head: 'શાળા ગ્રાન્ટ / દાન', amt: Number(pm.budgetGrant) }] : []),
    ...extraIncome.map((x) => ({ head: x.head || 'અન્ય આવક', amt: Number(x.actualAmount) || 0 }))
  ];

  const expRows = expenseItems.length > 0
    ? expenseItems.map((x) => ({ head: x.head || 'ખર્ચ', voucher: x.voucherNo || '—', amt: Number(x.actualAmount) || 0 }))
    : [
        { head: 'બસ ભાડું / ટ્રાન્સપોર્ટ', voucher: '—', amt: Number(pm.budgetBus) || 0 },
        { head: 'ભોજન, નાસ્તો અને પાણી', voucher: '—', amt: Number(pm.budgetFood) || 0 },
        { head: 'પ્રવેશ ટિકિટ / ગાઈડ', voucher: '—', amt: Number(pm.budgetEntry) || 0 },
        { head: 'રાત્રિરોકાણ (જો હોય તો)', voucher: '—', amt: Number(pm.budgetStay) || 0 },
        { head: 'પ્રાથમિક સારવાર અને પરચુરણ', voucher: '—', amt: Number(pm.budgetOther) || 0 }
      ].filter((r) => r.amt > 0);

  const totalInc = incomeRows.reduce((a, r) => a + r.amt, 0);
  const totalExp = expRows.reduce((a, r) => a + r.amt, 0);
  const balance = totalInc - totalExp;
  const perHead = ctx.attending.length > 0 ? Math.round(totalExp / ctx.attending.length) : 0;

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ — આખરી આવક-જાવક હિસાબ પત્રક</div>

    <div class="pdf-section-title">અ. કુલ આવકની વિગત</div>
    <table class="pdf-table">
      <thead>
        <tr><th style="width:44px;">ક્રમ</th><th class="pdf-td-left">આવકનું સદર</th><th style="width:130px;">રકમ (₹)</th></tr>
      </thead>
      <tbody>
        ${incomeRows.map((r, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
            <td>${escapeHtml(r.head)}</td>
            <td class="pdf-td-right">${escapeHtml(formatINR(r.amt))}</td>
          </tr>
        `).join('')}
        <tr class="total-row"><td colspan="2" class="pdf-td-right">કુલ આવક</td><td class="pdf-td-right">${escapeHtml(formatINR(totalInc))}</td></tr>
      </tbody>
    </table>

    <div class="pdf-section-title">બ. કુલ ખર્ચ (જાવક) ની વિગત</div>
    <table class="pdf-table">
      <thead>
        <tr><th style="width:44px;">ક્રમ</th><th class="pdf-td-left">ખર્ચની વિગત</th><th style="width:86px;">વાઉચર નં.</th><th style="width:130px;">રકમ (₹)</th></tr>
      </thead>
      <tbody>
        ${expRows.length === 0 ? `
          <tr><td colspan="4" class="pdf-td-center" style="padding:14px; color:#64748B;">ખર્ચની વિગતો દાખલ કરવાની બાકી છે.</td></tr>
        ` : expRows.map((r, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
            <td>${escapeHtml(r.head)}</td>
            <td class="pdf-td-center">${escapeHtml(r.voucher)}</td>
            <td class="pdf-td-right">${escapeHtml(formatINR(r.amt))}</td>
          </tr>
        `).join('')}
        <tr class="total-row"><td colspan="3" class="pdf-td-right">કુલ ખર્ચ (વિદ્યાર્થી દીઠ: ${escapeHtml(formatINR(perHead))})</td><td class="pdf-td-right">${escapeHtml(formatINR(totalExp))}</td></tr>
      </tbody>
    </table>

    <div style="background:#EEF3F9; border:1.2px solid #1E3A5F; border-radius:6px; padding:8px 14px; display:flex; justify-content:space-between; font-size:13px; font-weight:700; color:#1E3A5F;">
      <span>આખરી બચત / ઘટ (આવક - ખર્ચ)</span>
      <span style="color:${balance >= 0 ? '#15803D' : '#B91C1C'};">${balance >= 0 ? 'બચત' : 'ઘટ'}: ${escapeHtml(formatINR(Math.abs(balance)))}</span>
    </div>

    ${principalSignBlock(ctx, 'હિસાબ તૈયાર કરનાર શિક્ષક')}
  `;
  return [inner];
}

// 18. Tour Photo Sheet (Part D — 4 to 6 Photos on 1 clean A4 page)
function renderPhotoSheet(ctx) {
  const photos = (ctx.tourPhotos || []).slice(0, 6);
  const gridClass = photos.length > 4 ? 'photo-sheet-grid grid-6' : 'photo-sheet-grid';

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ — ફોટોગ્રાફ્સ રેકોર્ડ શીટ</div>

    <div style="text-align:center; font-size:12px; color:#475569; margin-bottom:6px;">
      ${escapeHtml(ctx.trip?.title || '')} | તા. ${escapeHtml(formatDateIN(ctx.trip?.startDate))}
    </div>

    ${photos.length === 0 ? `
      <div style="flex:1; display:flex; align-items:center; justify-content:center; border:1.5px dashed #94A3B8; border-radius:10px; color:#64748B;">
        પ્રવાસ ફોટો શીટ વિભાગમાં ૪ થી ૬ ફોટો અપલોડ કરો.
      </div>
    ` : `
      <div class="${gridClass}">
        ${photos.map((ph, idx) => `
          <div class="photo-sheet-card">
            <img class="photo-sheet-img" src="${ph.dataUrl}" alt="" />
            <div class="photo-sheet-cap">${escapeHtml(ph.label || `પ્રવાસ સ્મૃતિ ${toGuDigits(idx + 1)}`)}</div>
          </div>
        `).join('')}
      </div>
    `}
  `;
  return [inner];
}

/* ==================== DISPATCHER ==================== */
const RENDERERS = {
  cover_index: renderCoverIndex,
  deo_proposal: renderDeoProposal,
  smc_tharaav: renderSmcTharaav,
  route_schedule: renderRouteSchedule,
  student_list: renderStudentList,
  teacher_duties: renderTeacherDuties,
  principal_undertaking: renderPrincipalUndertaking,
  budget_estimate: renderBudgetEstimate,
  parent_consent: renderParentConsent,
  medical_list: renderMedicalList,
  first_aid_kit: renderFirstAidKit,
  police_letter: renderPoliceLetter,
  rto_letter: renderRtoLetter,
  driver_undertaking: renderDriverUndertaking,
  completion_report: renderCompletionReport,
  final_accounts: renderFinalAccounts,
  photo_sheet: renderPhotoSheet
};

export function renderTemplateInnerPages(docId, ctx) {
  const fn = RENDERERS[docId];
  if (!fn) return [];
  return fn(ctx);
}

export function renderTemplateWrappedPages(docId, ctx, startPage = 1, totalPages = null) {
  const inners = renderTemplateInnerPages(docId, ctx);
  return inners.map((inner, idx) => wrapA4Page(ctx, inner, startPage + idx, totalPages));
}
