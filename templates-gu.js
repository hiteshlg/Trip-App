/* Shala Pravas PWA — Formal Gujarati Approval & Completion Document Templates (v2.0)
   Aligned with Gujarat Education Dept. GR ED/Miss/e-file/3/2024/4381/CHH (24/10/2024)
   ALL generated output stays strictly in Gujarati, respecting formalFont & letterhead margins. */

import {
  APP_CREDIT,
  escapeHtml,
  formatDateIN,
  formatINR,
  toGuDigits,
  calculateTripDays,
  summarizeAgeBrackets
} from './utils.js';

export const STATE_GR_REF = 'ED/Miss/e-file/3/2024/4381/CHH, તા.૨૪/૧૦/૨૦૨૪';
export const COMMISSIONER_REF = 'માધ્ય/ઘ-૩/૨૦૨૪/૧૦૪૧૨-૪૪૭, તા.૨૪/૧૦/૨૦૨૪';

export const PACKET_DOC_CATALOG = [
  // ==================== OFFICIAL 19-POINT DEO FILE (CIRCULAR SEQUENCE) ====================
  { id: 'forwarding_letter',     part: '1',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૧. શાળાનો ફોરવર્ડીંગ લેટર (૧૪ મુદ્દાની સારાંશ વિગત)' },
  { id: 'parishisht_1',          part: '2',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૨. પરિશિષ્ટ-૧ : શિ.વિ. તા.૨૪/૧૦/૨૦૨૪ મુજબનું ચેકલિસ્ટ' },
  { id: 'student_list',          part: '3',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૩. ભાગ લેનાર વિદ્યાર્થીઓની યાદી (ધોરણવાર સારાંશ + GR નં.)' },
  { id: 'teacher_duties',        part: '4',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૪. શૈક્ષણિક સ્ટાફની વિગત દર્શાવતું પત્રક (૧૫:૧ પ્રમાણ)' },
  { id: 'cert_parent_consent',   part: '5',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૫. પ્રમાણપત્ર — વાલી બેઠક અને સંમતિ પત્રક શાળા કક્ષાએ છે' },
  { id: 'cert_gr_compliance',    part: '6',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૬. પ્રમાણપત્ર — તા.૨૪/૧૦/૨૦૨૪ ના પરિપત્રના પાલનની બાંહેધરી' },
  { id: 'smc_tharaav',           part: '7',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૭. શાળા મંડળ / SMDC / SMC ઠરાવ નમૂનો (ઠરાવ બુક ફોર્મેટ)' },
  { id: 'route_schedule',        part: '8',   preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૮. શૈક્ષણિક પ્રવાસનો પ્રતિદિન (Day To Day) કાર્યક્રમ' },
  // Items 9–15 are merged uploaded vehicle/ST/driver proofs automatically placed here!
  { id: 'police_letter',         part: '16',  preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૧૬. સ્થાનિક પોલીસ સ્ટેશનને જાણ પત્ર' },
  { id: 'rto_letter',            part: '17',  preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૧૭. આર.ટી.ઓ. (RTO) કચેરીને જાણ પત્ર' },
  { id: 'cert_id_cards',         part: '18',  preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૧૮. પ્રમાણપત્ર — તમામ સ્ટાફ તથા વિદ્યાર્થીઓ પાસે ઓળખકાર્ડ છે' },
  { id: 'cert_fire_safety',      part: '19',  preset: 'approval',   official: true,  defaultOn: true,  titleGu: '૧૯. પ્રમાણપત્ર — વાહનમાં ફાયર સેફ્ટીના સાધનો ઉપલબ્ધ છે' },

  // ==================== OPTIONAL / SCHOOL-LEVEL EXTRA FORMS ====================
  { id: 'ticket_age_list',       part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'ટિકિટ કાઉન્ટર — ઉંમર મુજબ વિદ્યાર્થી યાદી (Auto Age)' },
  { id: 'cover_index',           part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'આવરણ પૃષ્ઠ અને અનુક્રમણિકા (Cover & Index)' },
  { id: 'parent_consent',        part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'વાલી સંમતિ અને બાંહેધરી પત્ર (શાળા કક્ષાએ રાખવા માટે)' },
  { id: 'budget_estimate',       part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'અંદાજિત ખર્ચ, ફાળો અને ગ્રાન્ટ પત્રક' },
  { id: 'medical_list',          part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'આરોગ્ય / એલર્જી / વિશેષ કાળજી યાદી' },
  { id: 'first_aid_kit',         part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'પ્રાથમિક સારવાર અને કિટ ચેકલિસ્ટ' },
  { id: 'driver_undertaking',    part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'વાહન અને ડ્રાઇવર વિગત તથા બાંહેધરી પત્રક' },
  { id: 'principal_undertaking', part: 'OPT', preset: 'approval',   official: false, defaultOn: false, titleGu: 'આચાર્યશ્રીનું વિસ્તૃત ૧૦-મુદ્દા બાંહેધરી પત્રક' },

  // ==================== PRESET 2: POST-TRIP COMPLETION PACKET ====================
  { id: 'completion_report',     part: 'D',   preset: 'completion', official: true,  defaultOn: true,  titleGu: 'પ્રવાસ પૂર્ણતા અહેવાલ' },
  { id: 'final_accounts',        part: 'D',   preset: 'completion', official: true,  defaultOn: true,  titleGu: 'આખરી આવક-જાવક હિસાબ પત્રક' },
  { id: 'photo_sheet',           part: 'D',   preset: 'completion', official: true,  defaultOn: true,  titleGu: 'પ્રવાસ ફોટો શીટ (૪–૬ ફોટો)' }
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

export function getTourScopeLabelGu(scope) {
  if (scope === 'out-of-state') return 'રાજ્ય બહારનો પ્રવાસ';
  if (scope === 'foreign') return 'વિદેશ પ્રવાસ';
  return 'રાજ્યમાં (ગુજરાત અંદર)';
}

export function getTransportModeLabelGu(mode) {
  if (mode === 'govt-bus') return 'સરકારી બસ (ST)';
  if (mode === 'rail') return 'રેલવે';
  if (mode === 'air') return 'વિમાન';
  if (mode === 'water') return 'જળમાર્ગ';
  return 'ખાનગી બસ (ટ્રાવેલ્સ)';
}

export function getGovBodyNames(govBodyType = 'smdc') {
  if (govBodyType === 'smc') {
    return {
      short: 'SMC',
      full: 'શાળા વ્યવસ્થાપન સમિતિ (SMC)',
      chair: 'અધ્યક્ષશ્રી, SMC'
    };
  }
  if (govBodyType === 'trust') {
    return {
      short: 'શાળા મંડળ',
      full: 'શાળા સંચાલક મંડળ',
      chair: 'પ્રમુખ / મંત્રીશ્રી, શાળા મંડળ'
    };
  }
  return {
    short: 'SMDC',
    full: 'શાળા વ્યવસ્થાપન અને વિકાસ સમિતિ (SMDC)',
    chair: 'અધ્યક્ષશ્રી, SMDC'
  };
}

export function getDefaultAddresseeByScope(tourScope, district) {
  const dist = district || '________';
  if (tourScope === 'out-of-state') {
    return 'કમિશ્નરશ્રી શાળાઓની કચેરી,\nવિદ્યા સમીક્ષા કેન્દ્ર, બીજો માળ,\nસેક્ટર-૧૯, ગાંધીનગર';
  }
  if (tourScope === 'foreign') {
    return 'શિક્ષણ વિભાગ,\nસચિવાલય,\nગાંધીનગર';
  }
  return `જિલ્લા શિક્ષણાધિકારીશ્રી,\nજિલ્લા શિક્ષણાધિકારીની કચેરી,\nજિલ્લો: ${dist}`;
}

export function getDefaultPacketMeta(trip, sp = {}) {
  const district = sp.district || '________';
  const taluka = sp.taluka || '________';
  const todayIso = new Date().toISOString().slice(0, 10);
  const venuesStr = (trip?.venues || []).join(', ') || trip?.title || 'શૈક્ષણિક પ્રવાસ સ્થળ';
  const scope = trip?.tourScope || 'state';
  const isPrimary = String(sp.schoolType || '').includes('પ્રાથમિક');
  const defaultGovBody = isPrimary ? 'smc' : 'smdc';
  const gov = getGovBodyNames(defaultGovBody);

  return {
    outwardNo: '',
    outwardDate: todayIso,
    deoCircularRef: '',
    deoAddressee: `પ્રતિ,\n${getDefaultAddresseeByScope(scope, district)}`,
    deoExtraNote: '',
    policeStation: `પોલીસ ઇન્સ્પેક્ટરશ્રી,\nપોલીસ સ્ટેશન: ${taluka},\nજિલ્લો: ${district}`,
    rtoOffice: `પ્રાદેશિક વાહન વ્યવહાર અધિકારીશ્રી (RTO),\nજિલ્લો: ${district}`,
    govBodyType: defaultGovBody,
    smcDate: todayIso,
    smcTime: '11:00',
    smcResNo: '૦૧',
    smcMembersPresent: '૧૧',
    smcMode: 'સર્વાનુમતે',
    smcChairman: '',
    smcMemberNames: '',
    smcText: `આજરોજ ${gov.full} ની બેઠકમાં શૈક્ષણિક વર્ષ ${trip?.academicYear || ''} અંતર્ગત વિદ્યાર્થીઓના સર્વાંગી વિકાસ અને પ્રત્યક્ષ શિક્ષણ હેતુ "${trip?.title || ''}" (સ્થળ: ${venuesStr}) નો શૈક્ષણિક પ્રવાસ તા. ${formatDateIN(trip?.startDate)} ના રોજ આયોજિત કરવા અંગે વિગતવાર ચર્ચા-વિચારણા કરવામાં આવી. શિક્ષણ વિભાગના તા.૨૪/૧૦/૨૦૨૪ ના ઠરાવ મુજબ વિદ્યાર્થીઓની સંપૂર્ણ સુરક્ષા, વાલી બેઠક તથા સંમતિ પત્રક, મહિલા એસ્કોર્ટ અને માન્ય GPS/ફાયર સેફ્ટી યુક્ત વાહનની શરતોને આધીન પ્રવાસની મંજૂરી મેળવવા દરખાસ્ત મોકલવાનું સર્વાનુમતે ઠરાવવામાં આવે છે.`,
    smcImpl: 'આચાર્યશ્રી દ્વારા પ્રવાસ મંજૂરી ફાઈલ, વાલી સંમતિ પત્રકો અને સુરક્ષા વ્યવસ્થાની કાર્યવાહી પૂર્ણ કરવી.',
    smcRemarks: 'મંજૂર / નોંધ લેવાઈ.',
    budgetBus: 0,
    budgetFood: 0,
    budgetEntry: 0,
    budgetStay: 0,
    budgetOther: 0,
    budgetGrant: 0,
    consentLayout: '2-per-a4',
    consentMode: 'blank',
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
  const metaParts = [
    sp.dise ? `U-DISE: ${sp.dise}` : '',
    sp.schoolType || '',
    sp.phone ? `ફોન: ${sp.phone}` : ''
  ].filter(Boolean);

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
  const credit = APP_CREDIT;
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
        <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
        <div style="font-size:11px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
        <div style="font-size:10.5px; color:#64748B;">${escapeHtml(sp.name || '')}</div>
      </div>
    </div>
  `;
}

function formatPageRangeGu(rangeObj) {
  if (!rangeObj || !rangeObj.start) return '—';
  if (rangeObj.start === rangeObj.end) return toGuDigits(rangeObj.start);
  return `${toGuDigits(rangeObj.start)} થી ${toGuDigits(rangeObj.end)}`;
}

/* ==================== 1. OFFICIAL FORWARDING LETTER (14-ROW TABLE) ==================== */
function renderForwardingLetter(ctx) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const totalDays = calculateTripDays(trip.startDate, trip.endDate);
  const scopeGu = getTourScopeLabelGu(trip.tourScope || 'state');
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const convenerStr = ctx.leadTeacher
    ? `${ctx.leadTeacher.name}${ctx.leadTeacher.mobile ? ` (મો. ${ctx.leadTeacher.mobile})` : ''}`
    : `${sp.principalName || '—'}${sp.phone ? ` (મો. ${sp.phone})` : ''}`;
  const principalStr = `${sp.principalName || '—'}${sp.phone ? ` (મો. ${sp.phone})` : ''}`;
  const busModeStr = ctx.buses.length
    ? Array.from(new Set(ctx.buses.map((b) => getTransportModeLabelGu(b.transportMode)))).join(', ')
    : 'ખાનગી બસ (ટ્રાવેલ્સ)';
  const totalCap = ctx.buses.reduce((acc, b) => acc + (Number(b.capacity) || 0), 0);
  const capStr = ctx.buses.length
    ? `${toGuDigits(totalCap)} સીટ (${ctx.buses.map((b) => `${b.regNo}: ${toGuDigits(b.capacity)}`).join(', ')})`
    : '—';

  const addrText = pm.deoAddressee || `પ્રતિ,\n${getDefaultAddresseeByScope(trip.tourScope || 'state', sp.district)}`;
  const addrLines = String(addrText).split('\n').map((l) => escapeHtml(l)).join('<br />');

  const rows = [
    ['૧', 'શાળાનું નામ', sp.name || '—'],
    ['૨', 'તાલુકો / જિલ્લો', [sp.taluka ? `તા. ${sp.taluka}` : '', sp.district ? `જિ. ${sp.district}` : ''].filter(Boolean).join(', ') || '—'],
    ['૩', 'શાળાનો યુ-ડાયસ કોડ (U-DISE)', sp.dise || '—'],
    ['૪', 'શાળાનો પ્રકાર', sp.schoolType || 'સરકારી માધ્યમિક શાળા'],
    ['૫', 'પ્રવાસનો પ્રકાર (રાજ્યમાં / રાજ્ય બહાર / વિદેશ)', scopeGu],
    ['૬', 'પ્રવાસની તારીખ', `${formatDateIN(trip.startDate)}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${formatDateIN(trip.endDate)}` : ''}`],
    ['૭', 'પ્રવાસના કુલ દિવસો', `${toGuDigits(totalDays)} દિવસ (${trip.type === 'overnight' ? 'રાત્રિરોકાણ' : 'એકદિવસીય'})`],
    ['૮', 'પ્રવાસના સ્થળો', venuesStr],
    ['૯', 'પ્રવાસ કન્વીનરનું નામ, મોબાઈલ નંબર', convenerStr],
    ['૧૦', 'આચાર્યનું નામ, મોબાઈલ નંબર', principalStr],
    ['૧૧', 'પ્રવાસમાં જનાર બાળકોની સંખ્યા', `કુલ: ${toGuDigits(ctx.attending.length)} (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})`],
    ['૧૨', 'પ્રવાસમાં જનાર શિક્ષકોની સંખ્યા', `કુલ: ${toGuDigits(ctx.uniqueTeachersCount)} (મહિલા શિક્ષક: ${toGuDigits(ctx.femaleTeachersCount)})`],
    ['૧૩', 'પ્રવાસમાં કરેલ બસ (સરકારી / ખાનગી)', busModeStr],
    ['૧૪', 'પ્રવાસમાં જનાર બસની સીટીંગ કેપેસીટી', capStr]
  ];

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div style="font-size:12.5px; font-weight:600; margin-bottom:7px; line-height:1.42;">${addrLines}</div>

    <div style="font-size:12.5px; margin-bottom:7px; line-height:1.45;">
      <strong>વિષય :</strong> શૈક્ષણિક પ્રવાસની મંજૂરી આપવા બાબત.<br />
      <strong>સંદર્ભ :</strong> (૧) શિક્ષણ વિભાગ સચિવાલય, ગાંધીનગરનો ઠરાવ ક્રમાંક: ${STATE_GR_REF}<br />
      &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(૨) કમિશ્નરશ્રી શાળાઓની કચેરીનો પત્ર ક્રમાંક: ${COMMISSIONER_REF}
      ${pm.deoCircularRef ? `<br />&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(૩) ${escapeHtml(pm.deoCircularRef)}` : ''}
    </div>

    <p class="pdf-para" style="font-size:12.3px; margin-bottom:7px; line-height:1.48;">
      મે. સાહેબશ્રી, સવિનય ઉપરોક્ત વિષયના અનુસંધાને જણાવવાનું કે, શૈક્ષણિક પ્રવાસમાં જવા અંગેની અમારી શાળાની નીચેની વિગતે નિયત નમૂનાની દરખાસ્ત આ સાથે સામેલ રાખી સાદર કરવામાં આવે છે. જે ધ્યાને લઈ સદર પ્રવાસમાં જવા અંગેની મંજૂરી આપવા આપ સાહેબશ્રીને નમ્ર વિનંતી છે.
    </p>
    ${pm.deoExtraNote ? `<p class="pdf-para" style="font-size:12px; margin-bottom:6px;">${escapeHtml(pm.deoExtraNote)}</p>` : ''}

    <table class="pdf-table" style="font-size:11.3px; margin-bottom:8px;">
      <thead>
        <tr>
          <th style="width:42px;">ક્રમ</th>
          <th class="pdf-td-left" style="width:44%;">વિગત</th>
          <th class="pdf-td-left">માહિતી</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(([no, lbl, val], idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center" style="font-weight:700;">${no}</td>
            <td style="font-weight:600;">${escapeHtml(lbl)}</td>
            <td style="font-weight:${idx === 4 || idx === 5 || idx === 10 ? '700' : '500'}; color:${idx === 4 || idx === 10 ? '#1E3A5F' : '#1A2433'};">${escapeHtml(val)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="font-size:11.8px; margin-top:2px;"><strong>બિડાણ :</strong> નિયત નમૂનાની દરખાસ્ત અને પરિશિષ્ટ-૧ મુજબના તમામ આધાર-પુરાવા.</div>
    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

/* ==================== 2. OFFICIAL પરિશિષ્ટ - ૧ (14-POINT CHECKLIST WITH AUTO PAGE NOS.) ==================== */
function renderParishisht1(ctx) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const pageMap = ctx.pageRanges || {};
  const attRanges = ctx.attRanges || {};
  const gov = getGovBodyNames(pm.govBodyType || 'smdc');

  const vehRange = (() => {
    const cats = ['rc', 'permit', 'insurance', 'fitness', 'puc'];
    const found = cats.map((c) => attRanges[c]).filter(Boolean);
    if (!found.length) return null;
    return {
      start: Math.min(...found.map((x) => x.start)),
      end: Math.max(...found.map((x) => x.end))
    };
  })();

  const busModes = ctx.buses.length
    ? Array.from(new Set(ctx.buses.map((b) => getTransportModeLabelGu(b.transportMode)))).join(', ')
    : 'ખાનગી બસ (ટ્રાવેલ્સ)';

  const pucDates = ctx.buses.map((b) => b.docs?.pucExpiry).filter(Boolean).map(formatDateIN).join(', ');
  const driverInfo = ctx.buses
    .map((b) => [b.driverName, b.driverLicenceNo ? `DL: ${b.driverLicenceNo}` : '', b.driverBadgeNo ? `Badge: ${b.driverBadgeNo}` : ''].filter(Boolean).join(', '))
    .filter(Boolean)
    .join(' ; ');

  const riskyDetail = trip.riskyVenue === 'yes'
    ? `હા — ${trip.riskyVenueNote || 'વયજૂથ મુજબ સુરક્ષા આયોજન સાથે'}`
    : 'ના (સુરક્ષિત શૈક્ષણિક સ્થળ છે)';

  const policePage = attRanges.police_receipt
    ? formatPageRangeGu({ start: Math.min(pageMap.police_letter?.start || attRanges.police_receipt.start, attRanges.police_receipt.start), end: Math.max(pageMap.police_letter?.end || attRanges.police_receipt.end, attRanges.police_receipt.end) })
    : formatPageRangeGu(pageMap.police_letter);

  const rtoPage = attRanges.rto_receipt
    ? formatPageRangeGu({ start: Math.min(pageMap.rto_letter?.start || attRanges.rto_receipt.start, attRanges.rto_receipt.start), end: Math.max(pageMap.rto_letter?.end || attRanges.rto_receipt.end, attRanges.rto_receipt.end) })
    : formatPageRangeGu(pageMap.rto_letter);

  const checklistRows = [
    ['૧', 'પ્રવાસનો પ્રકાર (રાજ્યમાં / રાજ્ય બહાર / વિદેશ પ્રવાસ)', getTourScopeLabelGu(trip.tourScope || 'state'), formatPageRangeGu(pageMap.forwarding_letter)],
    ['૨', 'પ્રવાસમાં જનાર વિદ્યાર્થીઓની સંખ્યા (ધોરણવાર / કુમાર-કન્યા = કુલ પત્રક સામેલ રાખવું)', `કુલ ${toGuDigits(ctx.attending.length)} (કુ. ${toGuDigits(ctx.boysCount)}, ક. ${toGuDigits(ctx.girlsCount)})`, formatPageRangeGu(pageMap.student_list)],
    ['૩', 'પ્રવાસમાં જનાર અધિકારી / શિક્ષકની સંખ્યા (નામ અને હોદ્દો સહિતની વિગત પત્રક સામેલ રાખવું)', `કુલ ${toGuDigits(ctx.uniqueTeachersCount)} (મહિલા: ${toGuDigits(ctx.femaleTeachersCount)})`, formatPageRangeGu(pageMap.teacher_duties)],
    ['૪', 'પ્રવાસમાં જનાર તમામ વિદ્યાર્થીઓના વાલીના સંમતિપત્રક મેળવેલ છે કે કેમ? (આચાર્યનું પ્રમાણપત્ર રજૂ કરવું)', 'હા, પ્રમાણપત્ર સામેલ છે', formatPageRangeGu(pageMap.cert_parent_consent)],
    ['૫', 'પ્રવાસમાં જે સ્થળની મુલાકાત લેવાની છે તે સ્થળ જોખમી છે કે કેમ? (એડવેન્ચર કેમ્પ, રોપ-વે, નાઈટ ટ્રેકિંગ, બોટિંગ વગેરે વયજૂથ મુજબ)', riskyDetail, formatPageRangeGu(pageMap.route_schedule)],
    ['૬', 'શૈક્ષણિક પ્રવાસના આયોજન અંતર્ગત શાળા મંડળનો ઠરાવ / SMDC / SMC નો ઠરાવ', `${gov.short} ઠરાવ નં. ${pm.smcResNo || '૦૧'}`, formatPageRangeGu(pageMap.smc_tharaav)],
    ['૭', 'પ્રવાસમાં જવા માટેનો વાહનનો પ્રકાર (સરકારી બસ, ખાનગી બસ, રેલવે, વિમાન, જળમાર્ગ)', busModes, formatPageRangeGu(attRanges.st_depot)],
    ['૮', 'ખાનગી બસ હોય તો વાહનની આચાર્યના સહી-સિક્કા સહિતની વિગત: ૧. RC બુક, ૨. RTO બસ પરમીટ, ૩. વીમો, ૪. ફિટનેસ, ૫. PUC (અપડેટ તારીખ)', `${vehRange ? 'પ્રમાણિત નકલો સામેલ' : 'જોડાણ બાકી'}${pucDates ? ` (PUC: ${pucDates})` : ''}`, formatPageRangeGu(vehRange)],
    ['૯', 'પ્રવાસના આયોજનની જાણ પોલીસ સ્ટેશનને કર્યા બદલની પત્ર / પહોંચની નકલ', pageMap.police_letter || attRanges.police_receipt ? 'સામેલ છે' : 'બાકી', policePage],
    ['૧૦', 'પ્રવાસના આયોજનની જાણ સ્થાનિક પ્રાદેશિક વાહન વ્યવહાર કચેરી (RTO) ને કર્યા બદલની પત્ર / પહોંચની નકલ', pageMap.rto_letter || attRanges.rto_receipt ? 'સામેલ છે' : 'બાકી', rtoPage],
    ['૧૧', 'વાહનનો ડ્રાઇવર અધિકૃત ડ્રાઇવિંગ લાયસન્સ તથા બેઝ ધરાવે છે (લાયસન્સ, આધારકાર્ડ આચાર્ય દ્વારા પ્રમાણિત)', driverInfo || (attRanges.licence ? 'પ્રમાણિત નકલ સામેલ' : 'વિગત સામેલ'), formatPageRangeGu(attRanges.licence)],
    ['૧૨', 'પ્રવાસમાં મુસાફરી કરનાર તમામ સ્ટાફ તથા વિદ્યાર્થીઓ પાસે ઓળખકાર્ડ છે તે અંગેનું શાળાનું પ્રમાણપત્ર', 'હા, પ્રમાણપત્ર સામેલ છે', formatPageRangeGu(pageMap.cert_id_cards)],
    ['૧૩', 'પ્રવાસ અંગે ઉપયોગમાં લેનાર વાહનમાં ફાયર સેફ્ટીના સાધનોની ઉપલબ્ધતા બદલનું શાળાનું પ્રમાણપત્ર', 'હા, પ્રમાણપત્ર સામેલ છે', formatPageRangeGu(pageMap.cert_fire_safety)],
    ['૧૪', 'શિ.વિ.ના તા.૨૪/૧૦/૨૦૨૪ ના પરિપત્રમાં સૂચવેલ સૂચનાઓનું ચુસ્તપણે પાલન કરવાની બાંહેધરીનું પ્રમાણપત્ર', 'હા, પ્રમાણપત્ર સામેલ છે', formatPageRangeGu(pageMap.cert_gr_compliance)]
  ];

  const inner = `
    <div class="pdf-doc-banner" style="margin-bottom:8px;">પરિશિષ્ટ - ૧ : શૈક્ષણિક પ્રવાસ દરખાસ્ત ચેકલિસ્ટ (શિ.વિ. ઠરાવ તા.૨૪/૧૦/૨૦૨૪)</div>

    <div class="pdf-info-grid" style="margin-bottom:8px; padding:6px 12px 9px; font-size:11.5px;">
      <div><strong>શાળાનું નામ:</strong> ${escapeHtml(sp.name || '—')}</div>
      <div><strong>U-DISE કોડ:</strong> ${escapeHtml(sp.dise || '—')}</div>
      <div><strong>તાલુકો:</strong> ${escapeHtml(sp.taluka || '—')}</div>
      <div><strong>જિલ્લો:</strong> ${escapeHtml(sp.district || '—')}</div>
    </div>

    <table class="pdf-table" style="font-size:10.3px; line-height:1.22; margin-bottom:8px;">
      <thead>
        <tr>
          <th style="width:34px;">ક્રમ</th>
          <th class="pdf-td-left">ચેકલિસ્ટ વિગત</th>
          <th class="pdf-td-left" style="width:27%;">વિગત / સ્થિતિ</th>
          <th style="width:68px;">પેજ નં.</th>
        </tr>
      </thead>
      <tbody>
        ${checklistRows.map(([no, item, detail, pg], idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center" style="font-weight:700;">${no}</td>
            <td style="padding:4px 6px 6px;">${escapeHtml(item)}</td>
            <td style="padding:4px 6px 6px; font-weight:600; color:#1E3A5F;">${escapeHtml(detail)}</td>
            <td class="pdf-td-center" style="font-weight:700;">${escapeHtml(pg)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:auto; padding-top:12px; font-size:11.8px;">
      <div>
        <div><strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')}</div>
        <div style="margin-top:3px;"><strong>તારીખ :</strong> ${escapeHtml(formatDateIN(pm.outwardDate))}</div>
      </div>
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
        <div style="font-size:10.5px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
      </div>
    </div>
  `;
  return [inner];
}

/* ==================== 3. OFFICIAL STUDENT LIST (CLASS-WISE SUMMARY + 5 OFFICIAL COLUMNS) ==================== */
function renderStudentList(ctx) {
  const sp = ctx.school || {};
  const list = ctx.attending || [];

  // Build Standard-wise Boys / Girls / Total summary table
  const stdMap = new Map();
  for (const st of list) {
    const k = String(st.std || 'અન્ય').trim();
    if (!stdMap.has(k)) stdMap.set(k, { std: k, boys: 0, girls: 0, total: 0 });
    const row = stdMap.get(k);
    if (st.gender === 'F') row.girls++;
    else row.boys++;
    row.total++;
  }
  const stdSummary = Array.from(stdMap.values()).sort((a, b) => a.std.localeCompare(b.std, 'en', { numeric: true }));

  const firstPageCap = stdSummary.length <= 4 ? 17 : 14;
  const nextPageCap = 24;
  const chunks = [];
  if (list.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(list.slice(0, firstPageCap));
    for (let i = firstPageCap; i < list.length; i += nextPageCap) {
      chunks.push(list.slice(i, i + nextPageCap));
    }
  }

  let runningIndex = 0;
  return chunks.map((chunk, cIdx) => {
    const isFirst = cIdx === 0;
    const isLast = cIdx === chunks.length - 1;
    const startNo = runningIndex;
    runningIndex += chunk.length;

    return `
      ${renderLetterhead(ctx, false)}
      <div class="pdf-doc-banner" style="margin-bottom:8px;">
        શૈક્ષણિક પ્રવાસમાં જોડાનાર વિદ્યાર્થીઓની યાદી દર્શાવતું પત્રક ${chunks.length > 1 ? `(ભાગ ${toGuDigits(cIdx + 1)} / ${toGuDigits(chunks.length)})` : ''}
      </div>

      ${isFirst ? `
        <div class="pdf-callout-box" style="font-size:11.5px; background:#F8FAFC; border:1px solid #CBD5E1; margin-bottom:7px;">
          <span><strong>શાળાનો પ્રકાર:</strong> ${escapeHtml(sp.schoolType || 'સરકારી માધ્યમિક શાળા')}</span>
          <span><strong>કુલ વિદ્યાર્થી:</strong> ${toGuDigits(list.length)} (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})</span>
        </div>

        ${stdSummary.length > 0 ? `
          <table class="pdf-table" style="font-size:11px; margin-bottom:8px;">
            <thead>
              <tr>
                <th>ધોરણવાર સારાંશ</th>
                <th style="width:90px;">કુમાર</th>
                <th style="width:90px;">કન્યા</th>
                <th style="width:90px;">કુલ</th>
              </tr>
            </thead>
            <tbody>
              ${stdSummary.map((r, i) => `
                <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
                  <td class="pdf-td-center" style="font-weight:700;">ધોરણ ${escapeHtml(r.std)}</td>
                  <td class="pdf-td-center">${toGuDigits(r.boys)}</td>
                  <td class="pdf-td-center">${toGuDigits(r.girls)}</td>
                  <td class="pdf-td-center" style="font-weight:700;">${toGuDigits(r.total)}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td class="pdf-td-center">કુલ સરવાળો</td>
                <td class="pdf-td-center">${toGuDigits(ctx.boysCount)}</td>
                <td class="pdf-td-center">${toGuDigits(ctx.girlsCount)}</td>
                <td class="pdf-td-center">${toGuDigits(list.length)}</td>
              </tr>
            </tbody>
          </table>
        ` : ''}
      ` : ''}

      <table class="pdf-table" style="font-size:11.4px;">
        <thead>
          <tr>
            <th style="width:44px;">ક્રમ</th>
            <th class="pdf-td-left">વિદ્યાર્થીનું નામ</th>
            <th style="width:88px;">કુમાર-કન્યા</th>
            <th style="width:96px;">જી.આર. નંબર</th>
            <th style="width:82px;">ધોરણ</th>
          </tr>
        </thead>
        <tbody>
          ${chunk.length === 0 ? `
            <tr><td colspan="5" class="pdf-td-center" style="padding:18px; color:#64748B;">હજુ કોઈ વિદ્યાર્થી ભાગ લેનાર તરીકે પસંદ થયા નથી.</td></tr>
          ` : chunk.map((st, idx) => `
            <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
              <td class="pdf-td-center">${toGuDigits(startNo + idx + 1)}</td>
              <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(st.name)}</td>
              <td class="pdf-td-center">${st.gender === 'F' ? 'કન્યા' : 'કુમાર'}</td>
              <td class="pdf-td-center">${escapeHtml(st.rollOrGr || '—')}</td>
              <td class="pdf-td-center">${escapeHtml(st.std || '—')}${st.div ? `-${escapeHtml(st.div)}` : ''}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      ${isLast ? `
        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:auto; padding-top:16px; font-size:12px;">
          <div>
            <div><strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')}</div>
            <div style="margin-top:3px;"><strong>તારીખ :</strong> ${escapeHtml(formatDateIN(ctx.packetMeta?.outwardDate))}</div>
          </div>
          <div class="pdf-sign-box">
            <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
            <div style="font-size:10.5px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
          </div>
        </div>
      ` : ''}
    `;
  });
}

/* ==================== 4. OFFICIAL STAFF SHEET (CONVENER + 15:1 NOTE) ==================== */
function renderTeacherDuties(ctx) {
  const sp = ctx.school || {};
  const list = ctx.dutiesExpanded || [];
  const convener = ctx.leadTeacher;

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસમાં જોડાનાર શૈક્ષણિક સ્ટાફની વિગત દર્શાવતું પત્રક</div>

    <div class="pdf-info-grid" style="margin-bottom:10px; font-size:12px;">
      <div><strong>શાળાનું નામ:</strong> ${escapeHtml(sp.name || '—')}</div>
      <div><strong>શાળાનો પ્રકાર:</strong> ${escapeHtml(sp.schoolType || 'સરકારી માધ્યમિક શાળા')}</div>
      <div><strong>પ્રવાસ કન્વીનરનું નામ:</strong> ${escapeHtml(convener?.name || sp.principalName || '—')}</div>
      <div><strong>મોબાઈલ નંબર:</strong> ${escapeHtml(convener?.mobile || sp.phone || '—')}</div>
      <div><strong>તાલુકો:</strong> ${escapeHtml(sp.taluka || '—')}</div>
      <div><strong>જિલ્લો:</strong> ${escapeHtml(sp.district || '—')}</div>
    </div>

    <table class="pdf-table">
      <thead>
        <tr>
          <th style="width:44px;">ક્રમ</th>
          <th class="pdf-td-left">પ્રવાસમાં જોડાનાર સ્ટાફ કર્મચારીનું નામ</th>
          <th style="width:125px;">હોદ્દો</th>
          <th style="width:105px;">મોબાઈલ નંબર</th>
          <th class="pdf-td-left" style="width:155px;">જવાબદારી / બસ</th>
        </tr>
      </thead>
      <tbody>
        ${list.length === 0 ? `
          <tr><td colspan="5" class="pdf-td-center" style="padding:18px; color:#64748B;">હજુ કોઈ શિક્ષકને જવાબદારી સોંપાઈ નથી.</td></tr>
        ` : list.map((item, idx) => `
          <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
            <td class="pdf-td-center">${toGuDigits(idx + 1)}</td>
            <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(item.teacher?.name || '—')} ${item.teacher?.gender === 'F' ? '<span style="font-size:10.5px; color:#0F766E;">(મહિલા)</span>' : ''}</td>
            <td class="pdf-td-center">${escapeHtml(item.teacher?.designation || '—')}</td>
            <td class="pdf-td-center">${escapeHtml(item.teacher?.mobile || '—')}</td>
            <td class="pdf-td-left">
              <strong>${escapeHtml(item.role || '—')}</strong>
              ${item.bus ? `<div style="font-size:10px; color:#475569;">${escapeHtml(item.bus.regNo)}</div>` : ''}
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="pdf-callout-box" style="background:#F0F4F8; border:1px solid #CBD5E1; font-size:12px; margin-top:6px;">
      <span><strong>નોંધ :- ૧૫ વિદ્યાર્થી દીઠ ૧ શૈક્ષણિક સ્ટાફ</strong> (વિદ્યાર્થી: ${toGuDigits(ctx.attending.length)} | સ્ટાફ: ${toGuDigits(ctx.uniqueTeachersCount)})</span>
      <span>${ctx.girlsCount > 0 ? `મહિલા એસ્કોર્ટ: <strong>${toGuDigits(ctx.femaleTeachersCount)}</strong>` : ''}</span>
    </div>

    <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:auto; padding-top:20px; font-size:12px;">
      <div>
        <div><strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')}</div>
        <div style="margin-top:3px;"><strong>તારીખ :</strong> ${escapeHtml(formatDateIN(ctx.packetMeta?.outwardDate))}</div>
      </div>
      <div class="pdf-sign-box">
        <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
        <div style="font-size:11px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
      </div>
    </div>
  `;
  return [inner];
}

/* ==================== 5, 6, 18, 19. FOUR SEPARATE-PAGE OFFICIAL CERTIFICATES (પ્રમાણપત્ર) ==================== */
function renderOfficialCertificatePage(ctx, { subTitle, bodyHtml, metaLines = [] }) {
  const sp = ctx.school || {};
  const pm = ctx.packetMeta || {};

  const inner = `
    <div class="pdf-cert-frame">
      <div>
        ${renderLetterhead(ctx, false)}
        <div class="pdf-cert-title">પ્રમાણપત્ર</div>
        <div class="pdf-cert-sub">${escapeHtml(subTitle)}</div>

        <p class="pdf-cert-body">${bodyHtml}</p>

        ${metaLines.length > 0 ? `
          <div class="pdf-cert-meta-strip">
            ${metaLines.map((line) => `<div>${line}</div>`).join('')}
          </div>
        ` : ''}
      </div>

      <div class="pdf-cert-sign-grid">
        <div style="font-size:13px; line-height:1.7;">
          <div><strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')}</div>
          <div><strong>તારીખ :</strong> ${escapeHtml(formatDateIN(pm.outwardDate))}</div>
        </div>

        <div class="pdf-round-seal">શાળાનો<br />રાઉન્ડ સીલ</div>

        <div class="pdf-sign-box">
          <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
          <div style="font-size:11.5px; color:#475569; margin-top:3px;">${escapeHtml(sp.principalName || '')}</div>
          <div style="font-size:10.5px; color:#64748B;">${escapeHtml(sp.name || '')}</div>
        </div>
      </div>
    </div>
  `;
  return [inner];
}

// Certificate 1 (Circular Item 5 — Page 7)
function renderCertParentConsent(ctx) {
  const trip = ctx.trip || {};
  const meetDateText = trip.parentMeetingDate ? ` (બેઠક તા. <strong>${escapeHtml(formatDateIN(trip.parentMeetingDate))}</strong>)` : '';
  return renderOfficialCertificatePage(ctx, {
    subTitle: '(વાલી બેઠક તથા સંમતિ પત્રક અંગેનું પ્રમાણપત્ર — ક્રમ નં. ૫)',
    bodyHtml: `આથી પ્રમાણપત્ર આપવામાં આવે છે કે, શાળા દ્વારા શિક્ષણ વિભાગના ઠરાવ ક્રમાંક: <strong>${STATE_GR_REF}</strong> માં સૂચવેલ સૂચનાઓ મુજબ જે વિદ્યાર્થીઓ શૈક્ષણિક પ્રવાસમાં સામેલ છે તેમના વાલીઓ સાથે બેઠક (Meeting)${meetDateText} યોજીને તેમને સૂચિત શૈક્ષણિક પ્રવાસ આયોજનથી અવગત કરેલ છે તથા પ્રવાસમાં જોડાનાર બાળકોના વાલી પાસેથી લેખિત સંમતિ તથા આઇ.ડી. પ્રુફ મેળવી શાળા કક્ષાએ રાખવામાં આવેલ છે.`,
    metaLines: [
      `<strong>પ્રવાસનું નામ :</strong> ${escapeHtml(trip.title || '—')} | <strong>પ્રવાસ તારીખ :</strong> ${escapeHtml(formatDateIN(trip.startDate))}`,
      `<strong>ભાગ લેનાર વિદ્યાર્થીઓ :</strong> કુલ ${toGuDigits(ctx.attending.length)} (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})`
    ]
  });
}

// Certificate 2 (Circular Item 6 — Page 8)
function renderCertGrCompliance(ctx) {
  const trip = ctx.trip || {};
  return renderOfficialCertificatePage(ctx, {
    subTitle: '(તા.૨૪/૧૦/૨૦૨૪ ના ઠરાવની સૂચનાઓના પાલનની બાંહેધરી — ક્રમ નં. ૬)',
    bodyHtml: `આથી પ્રમાણપત્ર આપવામાં આવે છે કે, શાળા દ્વારા શિક્ષણ વિભાગના ઠરાવ ક્રમાંક: <strong>${STATE_GR_REF}</strong> માં સૂચવેલ તમામ સૂચનાઓ તેમજ કાર્યપદ્ધતિનો ચુસ્તપણે પાલન કરવાની સંપૂર્ણ બાંહેધરી આપવામાં આવે છે.`,
    metaLines: [
      `<strong>પ્રવાસનું નામ :</strong> ${escapeHtml(trip.title || '—')} | <strong>સ્થળ :</strong> ${escapeHtml((trip.venues || []).join(', ') || '—')}`,
      `<strong>શિક્ષક-વિદ્યાર્થી પ્રમાણ :</strong> ${toGuDigits(ctx.attending.length)} વિદ્યાર્થી સામે ${toGuDigits(ctx.uniqueTeachersCount)} સ્ટાફ (મહિલા એસ્કોર્ટ: ${toGuDigits(ctx.femaleTeachersCount)})`
    ]
  });
}

// Certificate 3 (Circular Item 18 — Page 10)
function renderCertIdCards(ctx) {
  const trip = ctx.trip || {};
  return renderOfficialCertificatePage(ctx, {
    subTitle: '(તમામ સ્ટાફ તથા વિદ્યાર્થીઓના ઓળખકાર્ડ અંગેનું પ્રમાણપત્ર — ક્રમ નં. ૧૮)',
    bodyHtml: `આથી પ્રમાણપત્ર આપવામાં આવે છે કે, શાળા દ્વારા શિક્ષણ વિભાગના ઠરાવ ક્રમાંક: <strong>${STATE_GR_REF}</strong> માં સૂચવેલ સૂચનાઓ મુજબ શૈક્ષણિક પ્રવાસમાં જોડાનાર તમામ સ્ટાફ, વાહન ચાલક-સહાયક તથા વિદ્યાર્થીઓ પાસે જરૂરી માહિતી સાથેના ઓળખકાર્ડ (ID Card) ઉપલબ્ધ છે અને પ્રવાસ દરમિયાન અચૂકપણે સાથે રાખવામાં આવશે.`,
    metaLines: [
      `<strong>પ્રવાસનું નામ :</strong> ${escapeHtml(trip.title || '—')} | <strong>તારીખ :</strong> ${escapeHtml(formatDateIN(trip.startDate))}`,
      `<strong>કુલ ઓળખકાર્ડ :</strong> વિદ્યાર્થીઓ (${toGuDigits(ctx.attending.length)}) + શૈક્ષણિક સ્ટાફ (${toGuDigits(ctx.uniqueTeachersCount)}) + વાહન સ્ટાફ`
    ]
  });
}

// Certificate 4 (Circular Item 19 — Page 9)
function renderCertFireSafety(ctx) {
  const trip = ctx.trip || {};
  const busDesc = ctx.buses.length
    ? ctx.buses.map((b) => `${b.regNo} (${b.operatorName || b.label}${b.hasGps !== false ? ', GPS યુક્ત' : ''})`).join(' ; ')
    : '—';
  return renderOfficialCertificatePage(ctx, {
    subTitle: '(વાહનમાં ફાયર સેફ્ટીના સાધનોની ઉપલબ્ધતા અંગેનું પ્રમાણપત્ર — ક્રમ નં. ૧૯)',
    bodyHtml: `આથી પ્રમાણપત્ર આપવામાં આવે છે કે, શાળા દ્વારા શિક્ષણ વિભાગના ઠરાવ ક્રમાંક: <strong>${STATE_GR_REF}</strong> માં સૂચવેલ સૂચનાઓ મુજબ શૈક્ષણિક પ્રવાસમાં ઉપયોગમાં લેનાર વાહનમાં ફાયર સેફ્ટીના સાધનો (Fire Extinguisher) પૂરતા પ્રમાણમાં અને કાર્યરત સ્થિતિમાં ઉપલબ્ધ છે તથા તેના ઉપયોગ અંગે સ્ટાફ અને વિદ્યાર્થીઓને પ્રાથમિક જાણકારી આપવામાં આવેલ છે.`,
    metaLines: [
      `<strong>પ્રવાસનું નામ :</strong> ${escapeHtml(trip.title || '—')} | <strong>તારીખ :</strong> ${escapeHtml(formatDateIN(trip.startDate))}`,
      `<strong>વાહન વિગત :</strong> ${escapeHtml(busDesc)}`
    ]
  });
}

/* ==================== 7. SMDC / SMC / SCHOOL MANAGEMENT THARAAV BOOK REGISTER ==================== */
function renderSmcTharaav(ctx) {
  const pm = ctx.packetMeta || {};
  const trip = ctx.trip || {};
  const gov = getGovBodyNames(pm.govBodyType || 'smdc');
  const membersList = String(pm.smcMemberNames || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const signSlots = membersList.length >= 4
    ? membersList.slice(0, 8)
    : [gov.chair, 'આચાર્યશ્રી (સભ્ય સચિવ)', 'વાલી સભ્ય ૧', 'વાલી સભ્ય ૨', 'મહિલા સભ્ય', 'શિક્ષક પ્રતિનિધિ'];

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">${escapeHtml(gov.full)} — ઠરાવ બુકની પ્રમાણિત નકલ</div>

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
                <strong>શિક્ષક:</strong> ${toGuDigits(ctx.uniqueTeachersCount)} |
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

    <div class="pdf-section-title" style="margin-top:14px;">બેઠકમાં હાજર રહેલ ${escapeHtml(gov.short)} સભ્યોની સહી</div>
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
      પ્રમાણિત કરવામાં આવે છે કે ઉપરોક્ત નકલ અમારી શાળાના અસલ ${escapeHtml(gov.short)} ઠરાવ બુક મુજબ ખરી નકલ છે.
    </div>

    ${principalSignBlock(ctx, pm.smcChairman ? `${gov.chair} (${pm.smcChairman})` : `${gov.chair} ની સહી`)}
  `;
  return [inner];
}

/* ==================== 8. DAY-TO-DAY ROUTE & TIMING SCHEDULE ==================== */
function renderRouteSchedule(ctx) {
  const trip = ctx.trip || {};
  const stops = trip.routeStops || [];

  const inner = `
    ${renderLetterhead(ctx, false)}
    <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસનો પ્રતિદિન (Day To Day) કાર્યક્રમની રૂપરેખા</div>

    <div class="pdf-info-grid">
      <div><strong>પ્રવાસનું નામ:</strong> ${escapeHtml(trip.title || '—')}</div>
      <div><strong>તારીખ:</strong> ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''} (${toGuDigits(calculateTripDays(trip.startDate, trip.endDate))} દિવસ)</div>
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

    ${trip.type === 'overnight' ? `
      <div class="pdf-callout-box" style="background:#EEF3F9; border:1px solid #CBD5E1; font-size:11.5px;">
        <span><strong>રાત્રિરોકાણ નોંધ :</strong> શિક્ષણ વિભાગના તા.૨૪/૧૦/૨૦૨૪ ના ઠરાવ મુજબ મોડામાં મોડા રાત્રિના ૧૦:૦૦ કલાક સુધીમાં સુરક્ષિત રોકાણના સ્થળે પહોંચી જવાનું રહેશે.</span>
      </div>
    ` : ''}

    ${principalSignBlock(ctx, 'પ્રવાસ કન્વીનરની સહી')}
  `;
  return [inner];
}

/* ==================== 16. POLICE STATION INTIMATION LETTER ==================== */
function renderPoliceLetter(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '—';
  const addrHtml = String(pm.policeStation || '').split('\n').map((l) => escapeHtml(l)).join('<br />');

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">સ્થાનિક પોલીસ સ્ટેશનને શૈક્ષણિક પ્રવાસની આગોતરી જાણ</div>

    <div style="font-size:13px; font-weight:600; margin-bottom:10px; line-height:1.5;">પ્રતિ,<br />${addrHtml}</div>

    <div style="font-size:13px; margin-bottom:10px;">
      <strong>વિષય :</strong> શાળાના શૈક્ષણિક પ્રવાસ "${escapeHtml(trip.title || '')}" અંગે દિન-૧૫ અગાઉ આગોતરી જાણ કરવા બાબત.<br />
      <strong>સંદર્ભ :</strong> શિક્ષણ વિભાગનો ઠરાવ ક્રમાંક: ${STATE_GR_REF}.
    </div>

    <p class="pdf-para">મહોદયશ્રી,</p>
    <p class="pdf-para">
      સવિનય જણાવવાનું કે અમારી શાળાના વિદ્યાર્થીઓનો શૈક્ષણિક પ્રવાસ તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong>${trip.endDate && trip.endDate !== trip.startDate ? ` થી તા. <strong>${escapeHtml(formatDateIN(trip.endDate))}</strong>` : ''} દરમિયાન <strong>${escapeHtml(venuesStr)}</strong> ખાતે યોજવામાં આવેલ છે. શિક્ષણ વિભાગની સૂચના અન્વયે વિદ્યાર્થીઓની સુરક્ષા અને કટોકટીના સમયે સંકલન હેતુ પ્રવાસની મુખ્ય વિગતો નીચે મુજબ જાણ સારુ રજૂ કરીએ છીએ :
    </p>

    <table class="pdf-table">
      <tbody>
        <tr><td style="width:36%; font-weight:700; background:#F8FAFC;">પ્રવાસ તારીખ અને સમય</td><td>તા. ${escapeHtml(formatDateIN(trip.startDate))} | પ્રસ્થાન: ${escapeHtml(trip.departTime || '—')} | પરત: ${escapeHtml(trip.returnTime || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસના સ્થળો / રૂટ</td><td>${escapeHtml(venuesStr)}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">કુલ વિદ્યાર્થી અને સ્ટાફ</td><td>વિદ્યાર્થી: ${toGuDigits(ctx.attending.length)} (કુમાર ${toGuDigits(ctx.boysCount)}, કન્યા ${toGuDigits(ctx.girlsCount)}) | શિક્ષક: ${toGuDigits(ctx.uniqueTeachersCount)}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">વાહન નંબર અને ડ્રાઇવર</td><td>${escapeHtml(ctx.buses.map((b) => `${b.regNo} (${b.driverName || '—'}, મો. ${b.driverMobile || '—'})`).join(' ; ') || '—')}</td></tr>
        <tr><td style="font-weight:700; background:#F8FAFC;">પ્રવાસ કન્વીનર સંપર્ક</td><td>${escapeHtml(ctx.leadTeacher?.name || ctx.school?.principalName || '—')} — મો. ${escapeHtml(ctx.leadTeacher?.mobile || ctx.school?.phone || '—')}</td></tr>
      </tbody>
    </table>

    <p class="pdf-para">
      આપશ્રીની કચેરીની જાણ અને જરૂર પડે ત્યારે યોગ્ય સુરક્ષા સહયોગ મળી રહે તે માટે આ પત્ર પાઠવવામાં આવે છે.
    </p>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

/* ==================== 17. RTO INTIMATION LETTER ==================== */
function renderRtoLetter(ctx) {
  const trip = ctx.trip || {};
  const pm = ctx.packetMeta || {};
  const addrHtml = String(pm.rtoOffice || '').split('\n').map((l) => escapeHtml(l)).join('<br />');

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">પ્રાદેશિક વાહન વ્યવહાર કચેરી (RTO) ને પ્રવાસ વાહન અંગે જાણ પત્ર</div>

    <div style="font-size:13px; font-weight:600; margin-bottom:10px; line-height:1.5;">પ્રતિ,<br />${addrHtml}</div>

    <div style="font-size:13px; margin-bottom:10px;">
      <strong>વિષય :</strong> શાળાના શૈક્ષણિક પ્રવાસમાં વપરાનાર વાહનની વિગતો દિન-૧૫ અગાઉ જાણ સારુ રજૂ કરવા બાબત.<br />
      <strong>સંદર્ભ :</strong> શિક્ષણ વિભાગનો ઠરાવ ક્રમાંક: ${STATE_GR_REF}.
    </div>

    <p class="pdf-para">
      મહોદયશ્રી, અમારી શાળા દ્વારા તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ આયોજિત શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> માટે નીચે મુજબના વાહનની પસંદગી કરવામાં આવેલ છે. વાહનના જરૂરી કાગળોની માન્યતા વિગત આપની જાણ સારુ રજૂ છે :
    </p>

    <table class="pdf-table" style="font-size:11px;">
      <thead>
        <tr>
          <th class="pdf-td-left">વાહન નંબર અને માલિક</th>
          <th style="width:48px;">ક્ષમતા</th>
          <th style="width:74px;">RC મુદત</th>
          <th style="width:74px;">વીમો</th>
          <th style="width:74px;">ફિટનેસ</th>
          <th style="width:74px;">પરમીટ</th>
          <th style="width:74px;">PUC</th>
        </tr>
      </thead>
      <tbody>
        ${ctx.buses.length === 0 ? `
          <tr><td colspan="7" class="pdf-td-center" style="padding:16px; color:#64748B;">આ પ્રવાસ માટે હજુ કોઈ વાહન પસંદ થયું નથી.</td></tr>
        ` : ctx.buses.map((b, i) => `
          <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
            <td><strong>${escapeHtml(b.regNo)}</strong><div style="font-size:10px; color:#475569;">${escapeHtml(b.operatorName || b.label)}${b.hasGps !== false ? ' · GPS' : ''}${b.hasFireSafety !== false ? ' · Fire Safety' : ''}</div></td>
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
      ઉપરોક્ત વાહનમાં નક્કી કરેલ પરમીટ ક્ષમતા મુજબ જ વિદ્યાર્થીઓ (કુલ ${toGuDigits(ctx.attending.length)}) તથા સ્ટાફ (${toGuDigits(ctx.uniqueTeachersCount)}) મુસાફરી કરશે અને ટ્રાફિક નિયમોનું સંપૂર્ણ પાલન કરવામાં આવશે.
    </p>

    ${principalSignBlock(ctx, '')}
  `;
  return [inner];
}

/* ==================== NEW: TICKET COUNTER — AUTO AGE-WISE STUDENT LIST ==================== */
function renderTicketAgeList(ctx) {
  const trip = ctx.trip || {};
  const ageInfo = summarizeAgeBrackets(ctx.attending || [], trip.startDate);
  const staffCnt = ctx.uniqueTeachersCount || 0;
  const totalTravellers = ctx.attending.length + staffCnt;

  const list = ageInfo.enriched;
  const firstCap = 14;
  const nextCap = 24;
  const chunks = [];
  if (list.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(list.slice(0, firstCap));
    for (let i = firstCap; i < list.length; i += nextCap) {
      chunks.push(list.slice(i, i + nextCap));
    }
  }

  let running = 0;
  return chunks.map((chunk, cIdx) => {
    const isFirst = cIdx === 0;
    const isLast = cIdx === chunks.length - 1;
    const startNo = running;
    running += chunk.length;

    return `
      ${renderLetterhead(ctx, false)}
      <div class="pdf-doc-banner" style="margin-bottom:8px;">
        ટિકિટ કાઉન્ટર — ઉંમર મુજબ વિદ્યાર્થી અને સ્ટાફ યાદી ${chunks.length > 1 ? `(ભાગ ${toGuDigits(cIdx + 1)} / ${toGuDigits(chunks.length)})` : ''}
      </div>

      ${isFirst ? `
        <div class="pdf-callout-box" style="font-size:11.5px; background:#F8FAFC; border:1px solid #CBD5E1; margin-bottom:7px;">
          <span><strong>પ્રવાસ:</strong> ${escapeHtml(trip.title || '')}</span>
          <span><strong>ઉંમર ગણતરી તારીખ:</strong> ${escapeHtml(formatDateIN(trip.startDate))} | <strong>કુલ પ્રવાસી:</strong> ${toGuDigits(totalTravellers)}</span>
        </div>

        <table class="pdf-table" style="font-size:11px; margin-bottom:7px;">
          <thead>
            <tr>
              <th class="pdf-td-left">ટિકિટ વય-જૂથ સારાંશ (Ticket Slabs)</th>
              <th style="width:76px;">કુમાર</th>
              <th style="width:76px;">કન્યા</th>
              <th style="width:82px;">કુલ સંખ્યા</th>
            </tr>
          </thead>
          <tbody>
            ${ageInfo.slabs.below5.total > 0 ? `<tr><td>૫ વર્ષથી નાના (&lt; 5)</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.below5.boys)}</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.below5.girls)}</td><td class="pdf-td-center" style="font-weight:700;">${toGuDigits(ageInfo.slabs.below5.total)}</td></tr>` : ''}
            <tr><td>૫ થી ૧૨ વર્ષ (5–12 yrs)</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.age5to12.boys)}</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.age5to12.girls)}</td><td class="pdf-td-center" style="font-weight:700;">${toGuDigits(ageInfo.slabs.age5to12.total)}</td></tr>
            <tr class="alt-row"><td>૧૩ થી ૧૫ વર્ષ (13–15 yrs)</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.age13to15.boys)}</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.age13to15.girls)}</td><td class="pdf-td-center" style="font-weight:700;">${toGuDigits(ageInfo.slabs.age13to15.total)}</td></tr>
            <tr><td>૧૫ વર્ષથી મોટા (&gt; 15 yrs)</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.above15.boys)}</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.above15.girls)}</td><td class="pdf-td-center" style="font-weight:700;">${toGuDigits(ageInfo.slabs.above15.total)}</td></tr>
            ${ageInfo.slabs.unknown.total > 0 ? `<tr class="alt-row"><td>જન્મ તારીખ બાકી (DOB Missing)</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.unknown.boys)}</td><td class="pdf-td-center">${toGuDigits(ageInfo.slabs.unknown.girls)}</td><td class="pdf-td-center" style="font-weight:700; color:#B45309;">${toGuDigits(ageInfo.slabs.unknown.total)}</td></tr>` : ''}
            <tr class="total-row">
              <td>કુલ વિદ્યાર્થીઓ (${toGuDigits(ctx.attending.length)}) + શૈક્ષણિક સ્ટાફ / પુખ્ત (${toGuDigits(staffCnt)})</td>
              <td class="pdf-td-center">${toGuDigits(ctx.boysCount)}</td>
              <td class="pdf-td-center">${toGuDigits(ctx.girlsCount)}</td>
              <td class="pdf-td-center">${toGuDigits(totalTravellers)}</td>
            </tr>
          </tbody>
        </table>

        ${ageInfo.byExactAge.length > 0 ? `
          <div class="pdf-callout-box" style="font-size:11px; background:#EEF3F9; border:1px solid #B4C8E0; margin-bottom:8px; justify-content:flex-start;">
            <strong>ચોક્કસ ઉંમર મુજબ:</strong>
            ${ageInfo.byExactAge.map((r) => `<span>${toGuDigits(r.age)} વર્ષ: <strong>${toGuDigits(r.total)}</strong> (કુ.${toGuDigits(r.boys)}/ક.${toGuDigits(r.girls)})</span>`).join(' &nbsp;|&nbsp; ')}
          </div>
        ` : ''}
      ` : ''}

      <table class="pdf-table" style="font-size:11.2px;">
        <thead>
          <tr>
            <th style="width:40px;">ક્રમ</th>
            <th class="pdf-td-left">વિદ્યાર્થીનું નામ</th>
            <th style="width:68px;">જાતિ</th>
            <th style="width:64px;">ધોરણ</th>
            <th style="width:70px;">GR નં.</th>
            <th style="width:88px;">જન્મ તારીખ</th>
            <th style="width:76px;">ઉંમર (વર્ષ)</th>
          </tr>
        </thead>
        <tbody>
          ${chunk.length === 0 ? `
            <tr><td colspan="7" class="pdf-td-center" style="padding:18px; color:#64748B;">કોઈ ભાગ લેનાર વિદ્યાર્થી નથી.</td></tr>
          ` : chunk.map((item, idx) => `
            <tr class="${idx % 2 === 1 ? 'alt-row' : ''}">
              <td class="pdf-td-center">${toGuDigits(startNo + idx + 1)}</td>
              <td class="pdf-td-left" style="font-weight:600;">${escapeHtml(item.student.name)}</td>
              <td class="pdf-td-center">${item.student.gender === 'F' ? 'કન્યા' : 'કુમાર'}</td>
              <td class="pdf-td-center">${escapeHtml(item.student.std || '—')}${item.student.div ? `-${escapeHtml(item.student.div)}` : ''}</td>
              <td class="pdf-td-center">${escapeHtml(item.student.rollOrGr || '—')}</td>
              <td class="pdf-td-center">${escapeHtml(formatDateIN(item.student.dob))}</td>
              <td class="pdf-td-center" style="font-weight:700; color:#1E3A5F;">${item.age !== null ? `${toGuDigits(item.age)} વર્ષ` : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      ${isLast ? principalSignBlock(ctx, 'પ્રવાસ કન્વીનરની સહી') : ''}
    `;
  });
}

/* ==================== OPTIONAL / SCHOOL-LEVEL FORMS (KEPT INTACT) ==================== */
function renderCoverIndex(ctx) {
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
        <div><strong>પ્રવાસ પ્રકાર:</strong> ${escapeHtml(getTourScopeLabelGu(trip.tourScope || 'state'))}</div>
        <div><strong>મુખ્ય સ્થળો:</strong> ${escapeHtml((trip.venues || []).join(', ') || '—')}</div>
        <div><strong>કુલ વિદ્યાર્થીઓ:</strong> ${toGuDigits(ctx.attending.length)} (કુમાર: ${toGuDigits(ctx.boysCount)}, કન્યા: ${toGuDigits(ctx.girlsCount)})</div>
        <div><strong>સાથે જનાર સ્ટાફ:</strong> ${toGuDigits(ctx.uniqueTeachersCount)} (મહિલા શિક્ષક: ${toGuDigits(ctx.femaleTeachersCount)})</div>
        <div><strong>વાહન વિગત:</strong> ${escapeHtml(busSummary)}</div>
      </div>

      <div class="pdf-section-title" style="margin-top:2px;">ફાઈલ અનુક્રમણિકા અને ચેકલિસ્ટ (Index)</div>
      <table class="pdf-table" style="font-size:10.8px;">
        <thead>
          <tr>
            <th style="width:40px;">ક્રમ</th>
            <th class="pdf-td-left">દસ્તાવેજ / પત્રકની વિગત</th>
            <th style="width:58px;">પાનાં</th>
            <th style="width:88px;">પૃષ્ઠ નં.</th>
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

      ${principalSignBlock(ctx, 'પ્રવાસ કન્વીનરની સહી')}
    </div>
  `;
  return [inner];
}

function renderPrincipalUndertaking(ctx) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};

  const inner = `
    ${renderLetterhead(ctx, true)}
    <div class="pdf-doc-banner">આચાર્યશ્રીનું સુરક્ષા અને શિસ્ત અંગેનું વિસ્તૃત બાંહેધરી પત્રક</div>

    <p class="pdf-para">
      હું, <strong>${escapeHtml(sp.principalName || '________________')}</strong>, આચાર્ય / ઇન્ચાર્જ આચાર્ય, <strong>${escapeHtml(sp.name || '________________')}</strong>, આથી શિક્ષણ વિભાગના ઠરાવ ક્રમાંક: <strong>${STATE_GR_REF}</strong> અન્વયે લેખિત બાંહેધરી આપું છું કે તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના શૈક્ષણિક પ્રવાસ <strong>"${escapeHtml(trip.title || '')}"</strong> દરમિયાન નીચેની તમામ સુરક્ષા શરતોનું ચુસ્તપણે પાલન કરવામાં આવશે :
    </p>

    <ol class="pdf-list">
      <li>પ્રવાસમાં ભાગ લેનાર દરેક વિદ્યાર્થીના વાલી સાથે બેઠક યોજી લેખિત સંમતિ પત્રક તથા વાલીનું આઇ.ડી. પ્રુફ શાળા કક્ષાએ રાખવામાં આવેલ છે.</li>
      <li>પ્રવાસ મરજિયાત રાખવામાં આવેલ છે તથા કોઈ વિદ્યાર્થી કે વાલીને ફરજ પાડવામાં આવેલ નથી.</li>
      <li>પ્રવાસમાં માન્ય RTO પરમીટ, ફિટનેસ, વીમો, PUC, GPS ટ્રેકિંગ અને ફાયર સેફ્ટી સાધનો ધરાવતા વાહનની જ સેવા લેવામાં આવશે.</li>
      <li>વાહનની નક્કી કરેલ પરમીટ ક્ષમતા કરતા વધારે વિદ્યાર્થીઓને બેસાડવામાં આવશે નહીં અને ગતિ મર્યાદા જાળવવામાં આવશે.</li>
      <li>નદી, તળાવ, ડેમ કે જોખમી જળાશયોમાં બોટિંગ-રાઇડિંગ તથા તરણ સ્પર્ધા જેવી જોખમી પ્રવૃત્તિઓ ટાળવામાં આવશે.</li>
      <li>દરેક સ્ટોપ પર QR કોડ / હાજરી પત્રકથી તમામ વિદ્યાર્થીઓની ચોકસાઈપૂર્વક ગણતરી કર્યા બાદ જ બસ ઉપાડવામાં આવશે.</li>
      <li>તમામ વિદ્યાર્થીઓ, શિક્ષકો તથા વાહન સ્ટાફ પાસે ઓળખકાર્ડ (ID Card) અચૂકપણે રહેશે.</li>
      <li>૧૫ વિદ્યાર્થી દીઠ ઓછામાં ઓછા ૧ શિક્ષક તથા કન્યાઓ માટે મહિલા કર્મચારી (એસ્કોર્ટ) સતત સાથે રહેશે.</li>
      <li>બસમાં સંપૂર્ણ પ્રાથમિક સારવાર પેટી (First-Aid Box), પીવાનું સ્વચ્છ પાણી અને ૧૦૮ / ૧૧૨ કટોકટી સંપર્ક ઉપલબ્ધ રહેશે.</li>
      <li>રાત્રિરોકાણના કિસ્સામાં મોડામાં મોડા રાત્રિના ૧૦:૦૦ કલાક સુધીમાં સુરક્ષિત સ્થળે પહોંચી જવામાં આવશે અને સ્વચ્છ ભોજનની તકેદારી રાખવામાં આવશે.</li>
    </ol>

    <div style="font-size:12px; margin-top:6px;">
      <strong>સ્થળ :</strong> ${escapeHtml(sp.address || sp.taluka || '________')} &nbsp;&nbsp;|&nbsp;&nbsp;
      <strong>તારીખ :</strong> ${escapeHtml(formatDateIN(ctx.packetMeta?.outwardDate))}
    </div>

    ${principalSignBlock(ctx, 'પ્રવાસ કન્વીનરની સહી')}
  `;
  return [inner];
}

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
      નોંધ: નાણાકીય હિસાબ સ્પષ્ટ અને પારદર્શક રાખી પ્રવાસ પૂર્ણ થયેથી વિદ્યાર્થીઓ તથા વાલીઓને અવગત કરવામાં આવશે.
    </p>

    ${principalSignBlock(ctx, 'હિસાબ જવાબદાર શિક્ષક')}
  `;
  return [inner];
}

function buildConsentBlockHtml(ctx, student = null, compact = false) {
  const sp = ctx.school || {};
  const trip = ctx.trip || {};
  const venuesStr = (trip.venues || []).join(', ') || trip.title || '________';
  const stName = student ? student.name : '________________________________________';
  const stClass = student ? `${student.std || ''}${student.div ? `-${student.div}` : ''}` : '________';
  const stRoll = student ? (student.rollOrGr || '____') : '________';
  const stMob = student ? (student.parentMobile || '____________') : '__________________';
  const stMed = student?.medicalNote || 'કોઈ નહીં / સામાન્ય';
  const feeStr = trip.defaultFee ? formatINR(trip.defaultFee) : '₹ ______';

  const fs = compact ? '11.2px' : '12.8px';
  const lh = compact ? '1.44' : '1.62';

  return `
    <div style="font-size:${fs}; line-height:${lh}; display:flex; flex-direction:column; height:100%; justify-content:space-between;">
      <div>
        <div style="text-align:center; border-bottom:1.5px solid #1E3A5F; padding-bottom:4px; margin-bottom:6px;">
          <div style="font-size:${compact ? '13.8px' : '17px'}; font-weight:700; color:#1E3A5F;">${escapeHtml(sp.name || 'શાળાનું નામ')}</div>
          <div style="font-size:${compact ? '12.2px' : '14.5px'}; font-weight:700; color:#0F766E;">વાલી સંમતિ અને બાંહેધરી પત્ર (શિ.વિ. ઠરાવ તા.૨૪/૧૦/૨૦૨૪)</div>
        </div>

        <div style="margin-bottom:4px;">
          <strong>પ્રતિ, આચાર્યશ્રી,</strong> ${escapeHtml(sp.name || '________________________')}
        </div>

        <p style="margin:0 0 5px; text-align:justify;">
          હું નીચે સહી કરનાર વાલી આથી મારી રાજીખુશીથી (મરજિયાત) સંમતિ આપું છું કે મારા પુત્ર / પુત્રી <strong>${escapeHtml(stName)}</strong> (ધોરણ/વર્ગ: <strong>${escapeHtml(stClass)}</strong>, જી.આર./રોલ નં.: <strong>${escapeHtml(stRoll)}</strong>) ને શાળા દ્વારા તા. <strong>${escapeHtml(formatDateIN(trip.startDate))}</strong> ના રોજ આયોજિત <strong>${escapeHtml(trip.title || '')}</strong> (સ્થળ: ${escapeHtml(venuesStr)}) માં જોડાવાની મારી સંપૂર્ણ મંજૂરી છે.
        </p>

        <p style="margin:0 0 5px; text-align:justify;">
          મારું બાળક શારીરિક તથા માનસિક રીતે મુસાફરી કરવા સક્ષમ છે અને પ્રવાસ દરમિયાન શિક્ષકશ્રીઓની તમામ સૂચનાઓનું પાલન કરશે. પ્રવાસ ફાળો <strong>${escapeHtml(feeStr)}</strong> ભરવા તથા મારું ઓળખ પુરાવાનું પ્રુફ (ID Proof) આ સાથે જોડવા સંમત છું.
        </p>

        <div style="display:grid; grid-template-columns:1fr 1fr; align-items:center; gap:4px 12px; background:#F8FAFC; border:1px solid #CBD5E1; border-radius:6px; padding:4px 8px 7px; line-height:1.25; font-size:${compact ? '10.8px' : '12px'};">
          <div><strong>વાલીનો મોબાઈલ:</strong> ${escapeHtml(stMob)}</div>
          <div><strong>આરોગ્ય / એલર્જી નોંધ:</strong> ${escapeHtml(stMed)}</div>
          <div style="grid-column:1 / -1;"><strong>વાલીનું આઇ.ડી. પ્રુફ (આધાર/ચૂંટણીકાર્ડ/અન્ય) જોડેલ છે:</strong> ☐ હા &nbsp;&nbsp; ☐ ના</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:${compact ? '14px' : '32px'}; font-size:${compact ? '11px' : '12.5px'};">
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

    <div class="pdf-callout-box" style="background:#FEF4E2; border:1px solid #F4D299; font-size:12px;">
      <strong>કટોકટી હેલ્પલાઇન :</strong> ૧૦૮ (એમ્બ્યુલન્સ) · ૧૧૨ (ઈમરજન્સી) · ૧૦૦ (પોલીસ) · ૧૦૯૮ (ચાઈલ્ડ હેલ્પલાઇન)
    </div>

    ${principalSignBlock(ctx, 'પ્રાથમિક સારવાર જવાબદાર શિક્ષક')}
  `;
  return [inner];
}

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
            <td><strong>${escapeHtml(b.regNo)}</strong> — ${escapeHtml(b.label)} ${b.operatorName ? `(${escapeHtml(b.operatorName)})` : ''} | ક્ષમતા: ${toGuDigits(b.capacity)} સીટ | GPS: ${b.hasGps !== false ? 'હા' : 'ના'} | ફાયર સેફ્ટી: ${b.hasFireSafety !== false ? 'હા' : 'ના'}</td>
          </tr>
          <tr>
            <td style="font-weight:700; background:#F8FAFC;">ડ્રાઇવર અને સહાયક વિગત</td>
            <td>ડ્રાઇવર: ${escapeHtml(b.driverName || '________________')} | DL: <strong>${escapeHtml(b.driverLicenceNo || '________')}</strong>${b.driverBadgeNo ? ` | Badge: <strong>${escapeHtml(b.driverBadgeNo)}</strong>` : ''} | મો.: ${escapeHtml(b.driverMobile || '____________')}${b.helperName ? `<br />સહાયક: ${escapeHtml(b.helperName)}${b.helperMobile ? ` (${escapeHtml(b.helperMobile)})` : ''}` : ''}</td>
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
      <li>હું માન્ય હેવી/ટ્રાન્સપોર્ટ ડ્રાઇવિંગ લાયસન્સ તથા RTO બેઝ ધરાવું છું તથા વાહનના તમામ અસલ કાગળો (RC, વીમો, ફિટનેસ, પરમીટ, PUC) બસમાં સાથે રાખીશ.</li>
      <li>પ્રવાસ દરમિયાન કોઈપણ પ્રકારના કેફી પદાર્થ/આલ્કોહોલનું સેવન કરીશ નહીં અને વાહન ચલાવતી વખતે મોબાઈલ ફોનનો ઉપયોગ કરીશ નહીં.</li>
      <li>હાઇવે તથા ગ્રામ્ય રસ્તાઓ પર નિર્ધારિત ગતિ મર્યાદા (Speed Limit) અને ટ્રાફિક નિયમોનું સંપૂર્ણ પાલન કરીશ.</li>
      <li>બસમાં GPS ટ્રેકિંગ સિસ્ટમ, અગ્નિશામક યંત્ર (Fire Extinguisher), ફર્સ્ટ-એઇડ બોક્સ અને ઇમરજન્સી એક્ઝિટ કાર્યરત સ્થિતિમાં રાખીશ.</li>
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
        <div class="pdf-sign-line">આચાર્ય નો સહી સિક્કો</div>
      </div>
    </div>
  `;
  return [inner];
}

/* ==================== PRESET 2: POST-TRIP COMPLETION PACKET (PART D) ==================== */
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
        <tr><td style="font-weight:700; background:#F8FAFC;">સાથે ગયેલ શિક્ષકો</td><td>${toGuDigits(ctx.uniqueTeachersCount)} (${escapeHtml(ctx.dutiesExpanded.map((d) => d.teacher?.name).filter(Boolean).join(', ') || '—')})</td></tr>
      </tbody>
    </table>

    <div class="pdf-section-title">પ્રવાસ પૂર્ણતા સારાંશ અને શૈક્ષણિક ફળશ્રુતિ</div>
    <p class="pdf-para">${escapeHtml(pm.compSummary || '')}</p>

    <div class="pdf-section-title">અનિચ્છનીય બનાવ / વિશેષ નોંધ</div>
    <p class="pdf-para">${escapeHtml(pm.compIncident || 'કોઈ અનિચ્છનીય બનાવ બનેલ નથી.')}</p>

    ${principalSignBlock(ctx, 'પ્રવાસ કન્વીનરની સહી')}
  `;
  return [inner];
}

function renderFinalAccounts(ctx) {
  const pm = ctx.packetMeta || {};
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

    <div class="pdf-callout-box" style="background:#EEF3F9; border:1.2px solid #1E3A5F; padding:6px 14px 9px; font-size:13px; font-weight:700; color:#1E3A5F;">
      <span>આખરી બચત / ઘટ (આવક - ખર્ચ)</span>
      <span style="color:${balance >= 0 ? '#15803D' : '#B91C1C'};">${balance >= 0 ? 'બચત' : 'ઘટ'}: ${escapeHtml(formatINR(Math.abs(balance)))}</span>
    </div>

    ${principalSignBlock(ctx, 'હિસાબ તૈયાર કરનાર શિક્ષક')}
  `;
  return [inner];
}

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
  forwarding_letter: renderForwardingLetter,
  parishisht_1: renderParishisht1,
  student_list: renderStudentList,
  teacher_duties: renderTeacherDuties,
  cert_parent_consent: renderCertParentConsent,
  cert_gr_compliance: renderCertGrCompliance,
  smc_tharaav: renderSmcTharaav,
  route_schedule: renderRouteSchedule,
  police_letter: renderPoliceLetter,
  rto_letter: renderRtoLetter,
  cert_id_cards: renderCertIdCards,
  cert_fire_safety: renderCertFireSafety,
  ticket_age_list: renderTicketAgeList,
  cover_index: renderCoverIndex,
  deo_proposal: renderForwardingLetter, // backward-compatible alias
  principal_undertaking: renderPrincipalUndertaking,
  budget_estimate: renderBudgetEstimate,
  parent_consent: renderParentConsent,
  medical_list: renderMedicalList,
  first_aid_kit: renderFirstAidKit,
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
