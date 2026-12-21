/* Shala Pravas PWA — Post-Trip Accounts, Estimated vs Actual Ledger, Voucher Register & PDF/Excel Export */

import { dbPut, dbDelete } from './db.js';
import {
  state,
  getActiveTrip,
  refreshLedger,
  setActiveTab,
  setRosterSubTab
} from './state.js';
import { t } from './i18n.js';
import {
  escapeHtml,
  uid,
  formatDateIN,
  formatINR,
  toGuDigits,
  downloadBlob,
  showToast,
  openModal,
  confirmDialog
} from './utils.js';

const EXPENSE_HEAD_SUGGESTIONS = [
  'બસ ભાડું / ટ્રાન્સપોર્ટ અને ટોલ',
  'વિદ્યાર્થી અને સ્ટાફ ભોજન (બપોર / રાત્રિ)',
  'સવારનો નાસ્તો, ચા અને પીવાનું પાણી',
  'પ્રવેશ ટિકિટ, મ્યુઝિયમ અને ગાઈડ',
  'રાત્રિરોકાણ / હોલ ભાડું',
  'પ્રાથમિક સારવાર (First-Aid) અને દવા',
  'ID કાર્ડ પ્રિન્ટિંગ, લેમિનેશન અને સ્ટેશનરી',
  'પરચુરણ / અન્ય ખર્ચ'
];

const INCOME_HEAD_SUGGESTIONS = [
  'શાળા પ્રવાસ ગ્રાન્ટ',
  'SMC / ગ્રામ્ય લોકફાળો / દાન',
  'સ્ટાફ ફાળો',
  'અન્ય આવક'
];

let exportingAccountsPdf = false;

function computeTripFinancials(trip) {
  const pMap = new Map(state.tripParticipants.map((p) => [p.studentId, p]));
  const attending = state.students.filter((s) => pMap.get(s.id)?.attending);

  let expectedFees = 0;
  let collectedFees = 0;
  let cashFees = 0;
  let upiFees = 0;
  let otherFees = 0;
  let pendingFeeCount = 0;

  for (const st of attending) {
    const p = pMap.get(st.id);
    const req = Number(p?.feeRequired ?? trip.defaultFee) || 0;
    const paid = Number(p?.feePaid) || 0;
    expectedFees += req;
    collectedFees += paid;
    if (paid < req) pendingFeeCount++;
    if (paid > 0) {
      if (p?.feeMode === 'upi') upiFees += paid;
      else if (p?.feeMode === 'other') otherFees += paid;
      else cashFees += paid;
    }
  }

  const pendingFees = Math.max(0, expectedFees - collectedFees);
  const ledgerRows = [...(state.ledger || [])].sort((a, b) =>
    String(a.date || a.createdAt || '').localeCompare(String(b.date || b.createdAt || ''))
  );

  const incomeRows = ledgerRows.filter((r) => r.kind === 'income');
  const expenseRows = ledgerRows.filter((r) => r.kind !== 'income');

  const extraEstIncome = incomeRows.reduce((a, r) => a + (Number(r.estimatedAmount) || 0), 0);
  const extraActIncome = incomeRows.reduce((a, r) => a + (Number(r.actualAmount) || 0), 0);
  const totalEstExpense = expenseRows.reduce((a, r) => a + (Number(r.estimatedAmount) || 0), 0);
  const totalActExpense = expenseRows.reduce((a, r) => a + (Number(r.actualAmount) || 0), 0);

  const totalEstIncome = expectedFees + extraEstIncome;
  const totalActIncome = collectedFees + extraActIncome;
  const netBalance = totalActIncome - totalActExpense;
  const expenseVariance = totalActExpense - totalEstExpense; // negative = saved, positive = over budget
  const stuCount = attending.length;
  const costPerStudent = stuCount > 0 ? Math.round(totalActExpense / stuCount) : 0;
  const refundPerStudent = (stuCount > 0 && netBalance > 0) ? Math.floor(netBalance / stuCount) : 0;

  return {
    pMap,
    attending,
    stuCount,
    expectedFees,
    collectedFees,
    pendingFees,
    pendingFeeCount,
    cashFees,
    upiFees,
    otherFees,
    incomeRows,
    expenseRows,
    extraEstIncome,
    extraActIncome,
    totalEstIncome,
    totalActIncome,
    totalEstExpense,
    totalActExpense,
    expenseVariance,
    netBalance,
    costPerStudent,
    refundPerStudent
  };
}

function paymentModeLabel(mode) {
  if (mode === 'upi') return t('accUpiTag');
  if (mode === 'bank') return t('accModeBank');
  if (mode === 'other') return t('accOtherModeTag');
  return t('accCashTag');
}

export async function renderAccountsView(container) {
  const trip = getActiveTrip();
  if (!trip) {
    container.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="hero-icon-float" style="font-size:38px; margin-bottom:8px;">💰</div>
          <p class="empty-state-title">${escapeHtml(t('noTripsYetTitle'))}</p>
          <p class="empty-state-desc">${escapeHtml(t('noTripsYetDesc'))}</p>
          <button type="button" class="btn btn-primary btn-sm" id="acc-go-trips">${escapeHtml(t('tab_trips'))}</button>
        </div>
      </div>
    `;
    container.querySelector('#acc-go-trips').addEventListener('click', () => setActiveTab('trips'));
    return;
  }

  const fin = computeTripFinancials(trip);
  const balColor = fin.netBalance > 0 ? '#15803D' : fin.netBalance < 0 ? '#B91C1C' : '#1E3A5F';
  const balTag = fin.netBalance > 0 ? t('accSurplusTag') : fin.netBalance < 0 ? t('accDeficitTag') : t('accBalancedTag');

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">💰 ${escapeHtml(t('accTitle'))}</h2>
          <p class="card-subtitle">${escapeHtml(trip.title)} · ${escapeHtml(formatDateIN(trip.startDate))}</p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-accent btn-sm" id="btn-acc-pdf">📄 ${escapeHtml(t('accDownloadPdfBtn'))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-acc-xlsx">📊 ${escapeHtml(t('accDownloadExcelBtn'))}</button>
        </div>
      </div>

      <!-- KPI Financial Strip -->
      <div class="grid-4" style="margin-bottom:16px;">
        <div class="stat-card" style="padding:13px;">
          <div class="stat-label">${escapeHtml(t('accKpiIncome'))}</div>
          <div class="stat-value" style="font-size:21px; color:#15803D;">${escapeHtml(formatINR(fin.totalActIncome))}</div>
          <div class="stat-meta">${escapeHtml(t('accEstimatedLabel'))}: ${escapeHtml(formatINR(fin.totalEstIncome))}</div>
        </div>
        <div class="stat-card" style="padding:13px;">
          <div class="stat-label">${escapeHtml(t('accKpiExpense'))}</div>
          <div class="stat-value" style="font-size:21px; color:#1E3A5F;">${escapeHtml(formatINR(fin.totalActExpense))}</div>
          <div class="stat-meta">
            ${escapeHtml(t('accEstimatedLabel'))}: ${escapeHtml(formatINR(fin.totalEstExpense))}
            ${fin.totalEstExpense > 0 ? ` (${fin.expenseVariance <= 0 ? '' : '+'}${formatINR(fin.expenseVariance)})` : ''}
          </div>
        </div>
        <div class="stat-card" style="padding:13px;">
          <div class="stat-label">${escapeHtml(t('accKpiBalance'))}</div>
          <div class="stat-value" style="font-size:21px; color:${balColor};">${escapeHtml(formatINR(Math.abs(fin.netBalance)))}</div>
          <div class="stat-meta">${escapeHtml(balTag)}</div>
        </div>
        <div class="stat-card" style="padding:13px;">
          <div class="stat-label">${escapeHtml(t('accKpiPerStudent'))}</div>
          <div class="stat-value" style="font-size:21px;">${escapeHtml(formatINR(fin.costPerStudent))}</div>
          <div class="stat-meta">
            ${fin.refundPerStudent > 0 ? `${escapeHtml(t('accRefundHint'))}: ${formatINR(fin.refundPerStudent)}` : `${escapeHtml(t('attendingLabel'))}: ${fin.stuCount}`}
          </div>
        </div>
      </div>

      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-sm" id="btn-add-exp">${escapeHtml(t('accAddExpenseBtn'))}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-add-inc">${escapeHtml(t('accAddIncomeBtn'))}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-imp-budget">📥 ${escapeHtml(t('accImportBudgetBtn'))}</button>
      </div>
    </div>

    <!-- Auto-linked Student Fee Collection Card -->
    <div class="card">
      <div class="card-header" style="margin-bottom:10px;">
        <div>
          <h3 class="card-title">🎒 ${escapeHtml(t('accFeeSummaryTitle'))}</h3>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-acc-open-fees">✅ ${escapeHtml(t('accOpenFeeTrackerBtn'))}</button>
      </div>
      <div class="btn-row">
        <span class="badge badge-primary">${escapeHtml(t('attendingLabel'))}: ${fin.stuCount}</span>
        <span class="badge badge-neutral">${escapeHtml(t('accExpectedFees'))}: ${escapeHtml(formatINR(fin.expectedFees))}</span>
        <span class="badge badge-success">${escapeHtml(t('accCollectedFees'))}: ${escapeHtml(formatINR(fin.collectedFees))}</span>
        <span class="badge ${fin.pendingFees > 0 ? 'badge-warning' : 'badge-success'}">${escapeHtml(t('accPendingFees'))}: ${escapeHtml(formatINR(fin.pendingFees))}${fin.pendingFeeCount ? ` (${fin.pendingFeeCount})` : ''}</span>
        ${fin.cashFees > 0 ? `<span class="badge badge-neutral">${escapeHtml(t('accCashTag'))}: ${escapeHtml(formatINR(fin.cashFees))}</span>` : ''}
        ${fin.upiFees > 0 ? `<span class="badge badge-accent">${escapeHtml(t('accUpiTag'))}: ${escapeHtml(formatINR(fin.upiFees))}</span>` : ''}
        ${fin.otherFees > 0 ? `<span class="badge badge-neutral">${escapeHtml(t('accOtherModeTag'))}: ${escapeHtml(formatINR(fin.otherFees))}</span>` : ''}
      </div>
    </div>

    <!-- Expense & Voucher Register -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">🧾 ${escapeHtml(t('accExpenseSectionTitle'))} (${fin.expenseRows.length})</h3>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-add-exp-2">${escapeHtml(t('accAddExpenseBtn'))}</button>
      </div>

      ${fin.expenseRows.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-desc" style="margin:0;">${escapeHtml(t('accNoExpenseEntries'))}</p>
        </div>
      ` : `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${escapeHtml(t('accHeadLabel'))}</th>
                <th>${escapeHtml(t('accVoucherLabel'))}</th>
                <th>${escapeHtml(t('accPayModeLabel'))}</th>
                <th style="text-align:right;">${escapeHtml(t('accEstimatedLabel'))}</th>
                <th style="text-align:right;">${escapeHtml(t('accActualLabel'))}</th>
                <th style="text-align:right;">${escapeHtml(t('accVarianceLabel'))}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${fin.expenseRows.map((r, i) => {
                const est = Number(r.estimatedAmount) || 0;
                const act = Number(r.actualAmount) || 0;
                const diff = act - est;
                const diffColor = diff > 0 ? '#B91C1C' : diff < 0 ? '#15803D' : '#526277';
                return `
                  <tr>
                    <td>${i + 1}</td>
                    <td>
                      <strong>${escapeHtml(r.head)}</strong>
                      ${r.party || r.date ? `<div class="form-hint">${escapeHtml(r.party || '')}${r.party && r.date ? ' · ' : ''}${r.date ? escapeHtml(formatDateIN(r.date)) : ''}</div>` : ''}
                    </td>
                    <td>${escapeHtml(r.voucherNo || '—')}</td>
                    <td><span class="badge badge-neutral">${escapeHtml(paymentModeLabel(r.payMode))}</span></td>
                    <td style="text-align:right;">${escapeHtml(formatINR(est))}</td>
                    <td style="text-align:right; font-weight:700;">${escapeHtml(formatINR(act))}</td>
                    <td style="text-align:right; font-weight:600; color:${diffColor};">${est > 0 ? `${diff > 0 ? '+' : ''}${escapeHtml(formatINR(diff))}` : '—'}</td>
                    <td>
                      <div class="btn-row" style="flex-wrap:nowrap;">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-led="${escapeHtml(r.id)}">${escapeHtml(t('edit'))}</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-led="${escapeHtml(r.id)}">${escapeHtml(t('delete'))}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <!-- Extra Income / Grants Register -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">🏛️ ${escapeHtml(t('accIncomeSectionTitle'))} (${fin.incomeRows.length})</h3>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-add-inc-2">${escapeHtml(t('accAddIncomeBtn'))}</button>
      </div>

      ${fin.incomeRows.length === 0 ? `
        <div class="empty-state">
          <p class="empty-state-desc" style="margin:0;">${escapeHtml(t('accNoIncomeEntries'))}</p>
        </div>
      ` : `
        <div class="item-list">
          ${fin.incomeRows.map((r) => `
            <div class="list-card" style="align-items:center;">
              <div class="list-card-main">
                <div class="list-card-title">
                  <span>${escapeHtml(r.head)}</span>
                  <span class="badge badge-success">${escapeHtml(formatINR(r.actualAmount))}</span>
                  <span class="badge badge-neutral">${escapeHtml(paymentModeLabel(r.payMode))}</span>
                </div>
                <div class="list-card-meta">
                  ${r.party ? `<span>${escapeHtml(r.party)}</span>` : ''}
                  ${r.date ? `<span>📅 ${escapeHtml(formatDateIN(r.date))}</span>` : ''}
                  ${r.voucherNo ? `<span>રસીદ: ${escapeHtml(r.voucherNo)}</span>` : ''}
                  ${r.note ? `<span>• ${escapeHtml(r.note)}</span>` : ''}
                </div>
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-secondary btn-sm" data-edit-led="${escapeHtml(r.id)}">${escapeHtml(t('edit'))}</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-led="${escapeHtml(r.id)}">${escapeHtml(t('delete'))}</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;

  // Wire buttons
  container.querySelector('#btn-acc-open-fees').addEventListener('click', () => {
    setRosterSubTab('trip');
    setActiveTab('roster');
  });

  const openExp = () => openLedgerEntryModal(trip, 'expense', null);
  const openInc = () => openLedgerEntryModal(trip, 'income', null);
  container.querySelector('#btn-add-exp').addEventListener('click', openExp);
  container.querySelector('#btn-add-exp-2').addEventListener('click', openExp);
  container.querySelector('#btn-add-inc').addEventListener('click', openInc);
  container.querySelector('#btn-add-inc-2').addEventListener('click', openInc);

  container.querySelector('#btn-imp-budget').addEventListener('click', () => importFromEstimatedBudget(trip));
  container.querySelector('#btn-acc-pdf').addEventListener('click', () => exportAccountsPdf(trip, fin));
  container.querySelector('#btn-acc-xlsx').addEventListener('click', () => exportAccountsExcel(trip, fin));

  container.querySelectorAll('[data-edit-led]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.ledger.find((x) => x.id === btn.dataset.editLed);
      if (item) openLedgerEntryModal(trip, item.kind, item);
    });
  });

  container.querySelectorAll('[data-del-led]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: t('delete'),
        message: t('confirmDelete'),
        confirmLabel: t('delete'),
        cancelLabel: t('cancel')
      });
      if (!ok) return;
      await dbDelete('ledger', btn.dataset.delLed);
      await refreshLedger(trip.id);
      showToast(t('deletedOk'), 'info');
    });
  });
}

async function importFromEstimatedBudget(trip) {
  const pm = trip.packetMeta || {};
  const todayIso = new Date().toISOString().slice(0, 10);
  const candidates = [
    { kind: 'expense', head: 'બસ ભાડું / ટ્રાન્સપોર્ટ અને ટોલ', amt: Number(pm.budgetBus) || 0 },
    { kind: 'expense', head: 'વિદ્યાર્થી અને સ્ટાફ ભોજન, નાસ્તો અને પાણી', amt: Number(pm.budgetFood) || 0 },
    { kind: 'expense', head: 'પ્રવેશ ટિકિટ, મ્યુઝિયમ અને ગાઈડ', amt: Number(pm.budgetEntry) || 0 },
    { kind: 'expense', head: 'રાત્રિરોકાણ / હોલ ભાડું', amt: Number(pm.budgetStay) || 0 },
    { kind: 'expense', head: 'પ્રાથમિક સારવાર, ID કાર્ડ અને પરચુરણ', amt: Number(pm.budgetOther) || 0 },
    { kind: 'income',  head: 'શાળા પ્રવાસ ગ્રાન્ટ / દાન', amt: Number(pm.budgetGrant) || 0 }
  ].filter((c) => c.amt > 0);

  if (candidates.length === 0) {
    showToast(t('accNoBudgetToImport'), 'warning', 4200);
    return;
  }

  const existingHeads = new Set(state.ledger.map((l) => `${l.kind}::${String(l.head || '').trim()}`));
  let added = 0;
  for (const c of candidates) {
    if (existingHeads.has(`${c.kind}::${c.head}`)) continue;
    await dbPut('ledger', {
      id: uid('led'),
      tripId: trip.id,
      kind: c.kind,
      head: c.head,
      estimatedAmount: c.amt,
      actualAmount: c.amt,
      voucherNo: '',
      party: '',
      payMode: 'cash',
      date: trip.startDate || todayIso,
      note: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    added++;
  }

  await refreshLedger(trip.id);
  showToast(`${added} — ${t('accBudgetImportedOk')}`, 'success');
}

function openLedgerEntryModal(trip, kind, existing = null) {
  const isEdit = Boolean(existing);
  const isIncome = kind === 'income';
  const todayIso = new Date().toISOString().slice(0, 10);
  const rec = existing || {
    id: uid('led'),
    tripId: trip.id,
    kind,
    head: '',
    estimatedAmount: 0,
    actualAmount: 0,
    voucherNo: '',
    party: '',
    payMode: 'cash',
    date: trip.startDate || todayIso,
    note: ''
  };

  const title = isIncome
    ? (isEdit ? t('accModalEditInc') : t('accModalAddInc'))
    : (isEdit ? t('accModalEditExp') : t('accModalAddExp'));
  const suggestions = isIncome ? INCOME_HEAD_SUGGESTIONS : EXPENSE_HEAD_SUGGESTIONS;

  openModal({
    title,
    bodyHtml: `
      <form id="led-form" class="form-grid" novalidate>
        <div class="form-group full">
          <label class="form-label" for="lm-head">${escapeHtml(t('accHeadLabel'))} <span class="req">*</span></label>
          <input id="lm-head" class="input" list="led-head-list" type="text" value="${escapeHtml(rec.head)}" placeholder="${escapeHtml(t('accHeadPh'))}" required />
          <datalist id="led-head-list">
            ${suggestions.map((s) => `<option value="${escapeHtml(s)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-est">${escapeHtml(t('accEstAmountLabel'))}</label>
          <input id="lm-est" class="input" type="number" min="0" step="1" value="${Number(rec.estimatedAmount) || 0}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-act">${escapeHtml(t('accActAmountLabel'))} <span class="req">*</span></label>
          <input id="lm-act" class="input" type="number" min="0" step="1" value="${Number(rec.actualAmount) || 0}" required />
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-vouch">${escapeHtml(t('accVoucherLabel'))}</label>
          <input id="lm-vouch" class="input" type="text" value="${escapeHtml(rec.voucherNo || '')}" placeholder="V-01" />
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-mode">${escapeHtml(t('accPayModeLabel'))}</label>
          <select id="lm-mode" class="select">
            <option value="cash" ${(rec.payMode || 'cash') === 'cash' ? 'selected' : ''}>${escapeHtml(t('accCashTag'))}</option>
            <option value="upi" ${rec.payMode === 'upi' ? 'selected' : ''}>${escapeHtml(t('accUpiTag'))}</option>
            <option value="bank" ${rec.payMode === 'bank' ? 'selected' : ''}>${escapeHtml(t('accModeBank'))}</option>
            <option value="other" ${rec.payMode === 'other' ? 'selected' : ''}>${escapeHtml(t('accOtherModeTag'))}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-party">${escapeHtml(t('accPartyLabel'))}</label>
          <input id="lm-party" class="input" type="text" value="${escapeHtml(rec.party || '')}" />
        </div>

        <div class="form-group">
          <label class="form-label" for="lm-date">${escapeHtml(t('accEntryDateLabel'))}</label>
          <input id="lm-date" class="input" type="date" value="${escapeHtml(rec.date || todayIso)}" />
        </div>

        <div class="form-group full">
          <label class="form-label" for="lm-note">${escapeHtml(t('accNoteLabel'))}</label>
          <input id="lm-note" class="input" type="text" value="${escapeHtml(rec.note || '')}" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-secondary" id="lm-cancel">${escapeHtml(t('cancel'))}</button>
      <button type="button" class="btn btn-primary" id="lm-save">${escapeHtml(t('save'))}</button>
    `,
    onMount: (host, close) => {
      host.querySelector('#lm-cancel').addEventListener('click', close);
      host.querySelector('#lm-save').addEventListener('click', async () => {
        const head = host.querySelector('#lm-head').value.trim();
        if (!head) {
          showToast(t('reqFieldsError'), 'warning');
          host.querySelector('#lm-head').focus();
          return;
        }
        const entry = {
          id: rec.id,
          tripId: trip.id,
          kind,
          head,
          estimatedAmount: Math.max(0, Number(host.querySelector('#lm-est').value) || 0),
          actualAmount: Math.max(0, Number(host.querySelector('#lm-act').value) || 0),
          voucherNo: host.querySelector('#lm-vouch').value.trim(),
          party: host.querySelector('#lm-party').value.trim(),
          payMode: host.querySelector('#lm-mode').value,
          date: host.querySelector('#lm-date').value,
          note: host.querySelector('#lm-note').value.trim(),
          createdAt: rec.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await dbPut('ledger', entry);
        await refreshLedger(trip.id);
        close();
        showToast(t('savedOk'), 'success');
      });
      host.querySelector('#lm-head').focus();
    }
  });
}

/* ==================== DIRECT GUJARATI A4 ACCOUNTS PDF EXPORT ==================== */
async function exportAccountsPdf(trip, fin) {
  if (!window.html2canvas || !window.PDFLib?.PDFDocument) {
    showToast(t('pdfLibMissingErr'), 'warning', 4500);
    return;
  }
  if (exportingAccountsPdf) return;
  exportingAccountsPdf = true;

  try {
    showToast(t('generatingPdfMsg'), 'info', 2200);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    const sp = state.meta?.schoolProfile || {};
    const isSerif = state.meta?.formalFont === 'Noto Serif Gujarati';
    const credit = state.meta?.creditLine || 'Created by Hitesh L. Goswami';
    const addr = [sp.address, sp.taluka ? `તા. ${sp.taluka}` : '', sp.district ? `જિ. ${sp.district}` : ''].filter(Boolean).join(', ');

    const headerHtml = sp.usePreprintedLetterhead
      ? `<div style="height:${Math.max(10, Math.round((Number(sp.topMarginMm) || 35) * 3.1))}px;"></div>`
      : `
        <div class="pdf-lh-wrap">
          ${sp.logoDataUrl ? `<img class="pdf-lh-logo" src="${sp.logoDataUrl}" alt="" />` : ''}
          <div class="pdf-lh-center">
            <div class="pdf-lh-school">${escapeHtml(sp.name || 'શાળા પ્રવાસ આયોજન પ્રણાલી')}</div>
            ${addr ? `<div class="pdf-lh-sub">${escapeHtml(addr)}</div>` : ''}
          </div>
        </div>
      `;

    const allIncomeDisplay = [
      { head: `વિદ્યાર્થી પ્રવાસ ફાળો (${toGuDigits(fin.stuCount)} વિદ્યાર્થી)`, est: fin.expectedFees, act: fin.collectedFees, voucher: 'ફી રજિસ્ટર' },
      ...fin.incomeRows.map((r) => ({ head: r.head, est: Number(r.estimatedAmount) || 0, act: Number(r.actualAmount) || 0, voucher: r.voucherNo || '—' }))
    ];

    const pageHtml = `
      <div class="a4-page ${isSerif ? 'font-serif' : ''}">
        <div class="a4-body">
          ${headerHtml}
          <div class="pdf-doc-banner">શૈક્ષણિક પ્રવાસ — આખરી આવક-જાવક અને બજેટ હિસાબ પત્રક</div>

          <div class="pdf-info-grid">
            <div><strong>પ્રવાસનું નામ:</strong> ${escapeHtml(trip.title || '')}</div>
            <div><strong>તારીખ:</strong> ${escapeHtml(formatDateIN(trip.startDate))}${trip.endDate && trip.endDate !== trip.startDate ? ` થી ${escapeHtml(formatDateIN(trip.endDate))}` : ''}</div>
            <div><strong>કુલ વિદ્યાર્થી:</strong> ${toGuDigits(fin.stuCount)} | <strong>વિદ્યાર્થી દીઠ ખર્ચ:</strong> ${escapeHtml(formatINR(fin.costPerStudent))}</div>
            <div><strong>બાકી ફી:</strong> ${escapeHtml(formatINR(fin.pendingFees))} (રોકડ: ${escapeHtml(formatINR(fin.cashFees))}, UPI: ${escapeHtml(formatINR(fin.upiFees))})</div>
          </div>

          <div class="pdf-section-title">અ. કુલ આવકની વિગત (અંદાજિત વિરુદ્ધ ખરેખર)</div>
          <table class="pdf-table">
            <thead>
              <tr>
                <th style="width:38px;">ક્રમ</th>
                <th class="pdf-td-left">આવકનું સદર</th>
                <th style="width:92px;">સંદર્ભ/રસીદ</th>
                <th style="width:96px;">અંદાજિત (₹)</th>
                <th style="width:96px;">ખરેખર (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${allIncomeDisplay.map((r, i) => `
                <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
                  <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
                  <td>${escapeHtml(r.head)}</td>
                  <td class="pdf-td-center">${escapeHtml(r.voucher)}</td>
                  <td class="pdf-td-right">${escapeHtml(formatINR(r.est))}</td>
                  <td class="pdf-td-right" style="font-weight:700;">${escapeHtml(formatINR(r.act))}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td colspan="3" class="pdf-td-right">કુલ આવક</td>
                <td class="pdf-td-right">${escapeHtml(formatINR(fin.totalEstIncome))}</td>
                <td class="pdf-td-right">${escapeHtml(formatINR(fin.totalActIncome))}</td>
              </tr>
            </tbody>
          </table>

          <div class="pdf-section-title">બ. કુલ ખર્ચ અને વાઉચર રજિસ્ટર</div>
          <table class="pdf-table">
            <thead>
              <tr>
                <th style="width:38px;">ક્રમ</th>
                <th class="pdf-td-left">ખર્ચની વિગત / પાર્ટી</th>
                <th style="width:76px;">વાઉચર નં.</th>
                <th style="width:90px;">અંદાજિત (₹)</th>
                <th style="width:90px;">ખરેખર (₹)</th>
                <th style="width:80px;">તફાવત</th>
              </tr>
            </thead>
            <tbody>
              ${fin.expenseRows.length === 0 ? `
                <tr><td colspan="6" class="pdf-td-center" style="padding:14px; color:#64748B;">કોઈ ખર્ચ નોંધાયેલ નથી.</td></tr>
              ` : fin.expenseRows.map((r, i) => {
                const est = Number(r.estimatedAmount) || 0;
                const act = Number(r.actualAmount) || 0;
                const diff = act - est;
                return `
                  <tr class="${i % 2 === 1 ? 'alt-row' : ''}">
                    <td class="pdf-td-center">${toGuDigits(i + 1)}</td>
                    <td><strong>${escapeHtml(r.head)}</strong>${r.party ? ` — ${escapeHtml(r.party)}` : ''}</td>
                    <td class="pdf-td-center">${escapeHtml(r.voucherNo || '—')}</td>
                    <td class="pdf-td-right">${escapeHtml(formatINR(est))}</td>
                    <td class="pdf-td-right" style="font-weight:700;">${escapeHtml(formatINR(act))}</td>
                    <td class="pdf-td-right">${est > 0 ? `${diff > 0 ? '+' : ''}${escapeHtml(formatINR(diff))}` : '—'}</td>
                  </tr>
                `;
              }).join('')}
              <tr class="total-row">
                <td colspan="3" class="pdf-td-right">કુલ ખર્ચ</td>
                <td class="pdf-td-right">${escapeHtml(formatINR(fin.totalEstExpense))}</td>
                <td class="pdf-td-right">${escapeHtml(formatINR(fin.totalActExpense))}</td>
                <td class="pdf-td-right">${fin.totalEstExpense > 0 ? `${fin.expenseVariance > 0 ? '+' : ''}${escapeHtml(formatINR(fin.expenseVariance))}` : '—'}</td>
              </tr>
            </tbody>
          </table>

          <div style="background:#EEF3F9; border:1.5px solid #1E3A5F; border-radius:8px; padding:9px 14px; display:flex; justify-content:space-between; align-items:center; font-size:13px; font-weight:700; color:#1E3A5F;">
            <span>આખરી બચત / ઘટ (કુલ ખરેખર આવક − કુલ ખરેખર ખર્ચ)</span>
            <span style="color:${fin.netBalance >= 0 ? '#15803D' : '#B91C1C'};">
              ${fin.netBalance >= 0 ? 'બચત' : 'ઘટ'}: ${escapeHtml(formatINR(Math.abs(fin.netBalance)))}
              ${fin.refundPerStudent > 0 ? ` (વિદ્યાર્થી દીઠ પરત: ${escapeHtml(formatINR(fin.refundPerStudent))})` : ''}
            </span>
          </div>

          <div class="pdf-sign-row">
            <div class="pdf-sign-box">
              <div class="pdf-sign-line">હિસાબ તૈયાર કરનાર શિક્ષક</div>
            </div>
            <div class="pdf-sign-box">
              <div class="pdf-sign-line">પ્રવાસ ઇન્ચાર્જની સહી</div>
            </div>
            <div class="pdf-sign-box">
              <div class="pdf-sign-line">આચાર્યશ્રીની સહી અને સિક્કો</div>
              <div style="font-size:11px; color:#475569;">${escapeHtml(sp.principalName || '')}</div>
            </div>
          </div>
        </div>

        <div class="pdf-footer">
          <span>${escapeHtml(credit)}</span>
          <span>${escapeHtml(trip.title || '')}</span>
          <strong>પૃષ્ઠ ૧ / ૧</strong>
        </div>
      </div>
    `;

    const stage = document.getElementById('pdf-stage');
    stage.style.width = '794px';
    stage.innerHTML = pageHtml;
    stage.style.opacity = '1';
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const canvas = await window.html2canvas(stage.firstElementChild, {
      scale: window.innerWidth <= 768 ? 2 : 2.4,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      logging: false,
      width: 794,
      height: 1123
    });
    const res = await fetch(canvas.toDataURL('image/jpeg', 0.92));
    const jpgBytes = new Uint8Array(await res.arrayBuffer());

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    const img = await pdfDoc.embedJpg(jpgBytes);
    const pg = pdfDoc.addPage([595.28, 841.89]);
    pg.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });

    const outBytes = await pdfDoc.save();
    const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 26) || 'ShalaPravas';
    downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeTitle}_Hisab.pdf`);
    showToast(t('pdfReadyMsg'), 'success');
  } catch (err) {
    console.error('Accounts PDF error:', err);
    showToast('Accounts PDF export failed.', 'danger');
  } finally {
    const stage = document.getElementById('pdf-stage');
    stage.innerHTML = '';
    stage.style.opacity = '0';
    exportingAccountsPdf = false;
  }
}

/* ==================== MULTI-SHEET EXCEL / CSV EXPORT ==================== */
function exportAccountsExcel(trip, fin) {
  const summarySheet = [
    ['શાળા પ્રવાસ આખરી હિસાબ સારાંશ'],
    ['પ્રવાસનું નામ', trip.title || ''],
    ['તારીખ', formatDateIN(trip.startDate)],
    ['ભાગ લેનાર વિદ્યાર્થીઓ', fin.stuCount],
    [''],
    ['વિગત', 'અંદાજિત (₹)', 'ખરેખર (₹)'],
    ['વિદ્યાર્થી ફી કલેક્શન', fin.expectedFees, fin.collectedFees],
    ['અન્ય આવક / ગ્રાન્ટ', fin.extraEstIncome, fin.extraActIncome],
    ['કુલ આવક', fin.totalEstIncome, fin.totalActIncome],
    ['કુલ ખર્ચ', fin.totalEstExpense, fin.totalActExpense],
    ['આખરી બચત / ઘટ', fin.totalEstIncome - fin.totalEstExpense, fin.netBalance],
    ['વિદ્યાર્થી દીઠ ખરેખર ખર્ચ', '', fin.costPerStudent]
  ];

  const ledgerSheet = [
    ['પ્રકાર', 'સદર / વિગત', 'વાઉચર નં.', 'પાર્ટી', 'તારીખ', 'રીત', 'અંદાજિત (₹)', 'ખરેખર (₹)', 'તફાવત (₹)', 'નોંધ'],
    ...fin.incomeRows.map((r) => ['આવક', r.head, r.voucherNo || '', r.party || '', formatDateIN(r.date), paymentModeLabel(r.payMode), Number(r.estimatedAmount) || 0, Number(r.actualAmount) || 0, (Number(r.actualAmount) || 0) - (Number(r.estimatedAmount) || 0), r.note || '']),
    ...fin.expenseRows.map((r) => ['ખર્ચ', r.head, r.voucherNo || '', r.party || '', formatDateIN(r.date), paymentModeLabel(r.payMode), Number(r.estimatedAmount) || 0, Number(r.actualAmount) || 0, (Number(r.actualAmount) || 0) - (Number(r.estimatedAmount) || 0), r.note || ''])
  ];

  const feeSheet = [
    ['ક્રમ', 'વિદ્યાર્થીનું નામ', 'ધોરણ', 'રોલ/GR', 'નક્કી ફી (₹)', 'જમા ફી (₹)', 'બાકી (₹)', 'રીત', 'તારીખ'],
    ...fin.attending.map((st, idx) => {
      const p = fin.pMap.get(st.id);
      const req = Number(p?.feeRequired ?? trip.defaultFee) || 0;
      const paid = Number(p?.feePaid) || 0;
      return [idx + 1, st.name, `${st.std || ''}${st.div ? `-${st.div}` : ''}`, st.rollOrGr || '', req, paid, Math.max(0, req - paid), paymentModeLabel(p?.feeMode), formatDateIN(p?.feeDate)];
    })
  ];

  const safeTitle = String(trip.title || 'ShalaPravas').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 26) || 'ShalaPravas';
  if (window.XLSX) {
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(summarySheet), 'Summary');
    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(ledgerSheet), 'Ledger');
    window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(feeSheet), 'StudentFees');
    window.XLSX.writeFile(wb, `${safeTitle}_Hisab.xlsx`);
    showToast(t('savedOk'), 'success');
    return;
  }

  const csv = '\uFEFF' + ledgerSheet.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${safeTitle}_Hisab.csv`);
  showToast(t('savedOk'), 'success');
}
