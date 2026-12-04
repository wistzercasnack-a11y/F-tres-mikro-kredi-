import {
  PERIOD_SLOTS,
  type BlockedSavingsReservation,
  type DebitCardTransaction,
  type DigitalReceipt,
  type InsuranceClaim,
  type LoanApplication,
  type LoanPayment,
  type OfficeExpense,
  type PartnerBusiness,
  type PeriodSlot,
  type TournamentRegistration,
} from '../types/fotres';

export interface DynamicCashFlowEvent {
  id: string;
  dateKey: string;
  periodSlot: PeriodSlot;
  ms: number;
  direction: 'inflow' | 'outflow';
  caisse: 'depo' | 'operasyon';
  category: string;
  amount: number;
  agentName: string;
  label: string;
}

export interface DynamicSlotLedger {
  dateKey: string;
  periodSlot: PeriodSlot;
  carriedOverBalance: number;
  totalInflows: number;
  totalOutflows: number;
  expectedOfficeBalance: number;
  // Split in current 8h window
  slotDepoInflows: number;
  slotDepoOutflows: number;
  slotOperasyonInflows: number;
  slotOperasyonOutflows: number;
  // Cumulative dynamic balances up through end of this 8h window (starting strictly at 0.00 Goud)
  cumulativeDepoBalance: number;
  cumulativeOperasyonBalance: number;
  // Granular inflows & outflows within this 8h window
  kanneDepositsAmount: number;
  blockedSavingsDepositsAmount: number;
  feesAmount: number;
  loanRegAmount: number;
  tourneyAmount: number;
  loanRepaymentsAmount: number;
  insuranceAmount: number;
  withdrawalsAmount: number;
  loanDisbursementsAmount: number;
  insuranceDisbursementsAmount: number;
  expensesAmount: number;
  partnerCashPayoutsAmount: number;
}

export interface AgentShiftActivitySummary {
  agentName: string;
  operationsCount: number;
  inflowsGoud: number;
  outflowsGoud: number;
  netCashHandledGoud: number;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

function resolveSlotFromTimestamp(val: unknown): {
  dateKey: string;
  periodSlot: PeriodSlot;
  ms: number;
} | null {
  let ms = 0;
  if (val && typeof val === 'object') {
    if ('toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
      ms = (val as { toMillis: () => number }).toMillis();
    } else if ('seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
      ms = (val as { seconds: number }).seconds * 1000;
    }
  } else if (typeof val === 'number' && Number.isFinite(val)) {
    ms = val;
  }
  if (!ms) return null;

  const d = new Date(ms);
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Port-au-Prince',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);

  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Port-au-Prince',
    hour: '2-digit',
    hour12: false,
  }).format(d);
  const hour = Number(hourStr) % 24;
  const periodSlot: PeriodSlot =
    hour < 8 ? '00:00 - 08:00' : hour < 16 ? '08:00 - 16:00' : '16:00 - 00:00';

  return { dateKey, periodSlot, ms };
}

function resolveSlotFromDateLabel(
  dateLabel?: string,
  timeLabel?: string
): { dateKey: string; periodSlot: PeriodSlot; ms: number } | null {
  if (!dateLabel) return null;
  const parts = dateLabel.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!parts) return null;
  const [, dd, mm, yyyy] = parts;
  const dateKey = `${yyyy}-${mm}-${dd}`;
  let periodSlot: PeriodSlot = '08:00 - 16:00';
  let hour24 = 12;
  if (timeLabel) {
    const tMatch = timeLabel.trim().match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (tMatch) {
      let h = Number(tMatch[1]);
      const mer = (tMatch[3] || '').toUpperCase();
      if (mer === 'PM' && h < 12) h += 12;
      if (mer === 'AM' && h === 12) h = 0;
      hour24 = h % 24;
      periodSlot = hour24 < 8 ? '00:00 - 08:00' : hour24 < 16 ? '08:00 - 16:00' : '16:00 - 00:00';
    }
  }
  const ms = Date.parse(`${dateKey}T${String(hour24).padStart(2, '0')}:00:00-05:00`) || 0;
  return { dateKey, periodSlot, ms };
}

export function slotOrderIndex(dateKey: string, slot: PeriodSlot): number {
  const baseDay = Date.parse(`${dateKey}T00:00:00Z`) || 0;
  const idx = PERIOD_SLOTS.indexOf(slot);
  return baseDay + (idx >= 0 ? idx : 0) * 1000;
}

function parseKanneFeeFromNotes(notes?: string, maxAmount = 0): number {
  if (!notes) return 0;
  const m = notes.match(/Frè jesyon[^:]*:\s*-(\d+(?:\.\d+)?)\s*Goud/i);
  if (!m) return 0;
  const fee = Number(m[1]) || 0;
  return round2(Math.min(maxAmount, Math.max(0, fee)));
}

export interface BuildDynamicCashFlowInput {
  loanApplications: LoanApplication[];
  tournamentRegistrations: TournamentRegistration[];
  loanPayments: LoanPayment[];
  insuranceClaims: InsuranceClaim[];
  blockedSavings: BlockedSavingsReservation[];
  digitalReceipts: DigitalReceipt[];
  debitTransactions: DebitCardTransaction[];
  officeExpenses: OfficeExpense[];
  partnerBusinesses?: PartnerBusiness[];
}

export function buildDynamicCashFlowEvents(
  input: BuildDynamicCashFlowInput
): DynamicCashFlowEvent[] {
  const events: DynamicCashFlowEvent[] = [];

  // 1. Loan Applications: 157.50 G registration inflows + approved loan disbursements
  for (const app of input.loanApplications) {
    const regSlot = resolveSlotFromTimestamp(app.createdAt);
    if (regSlot) {
      events.push({
        id: `in-loanreg-${app.id}`,
        dateKey: regSlot.dateKey,
        periodSlot: regSlot.periodSlot,
        ms: regSlot.ms,
        direction: 'inflow',
        caisse: 'operasyon',
        category: 'Enskripsyon Prè/Ide (157.50 G)',
        amount: 157.5,
        agentName: app.createdByAgentName || 'Pòtay Kliyan / Biwo',
        label: `${app.fullName} · ${app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'}`,
      });
    }

    if (app.status === 'Apwouve' && Number(app.amount || 0) > 0) {
      const disbSlot = resolveSlotFromTimestamp(app.updatedAt || app.createdAt);
      if (disbSlot) {
        events.push({
          id: `out-loandisb-${app.id}`,
          dateKey: disbSlot.dateKey,
          periodSlot: disbSlot.periodSlot,
          ms: disbSlot.ms,
          direction: 'outflow',
          caisse: 'operasyon',
          category: 'Debousman Prè Apwouve',
          amount: round2(Number(app.amount)),
          agentName: app.testEvaluatedBy || app.createdByAgentName || 'Administrasyon',
          label: `Debousman Prè — ${app.fullName}`,
        });
      }
    }
  }

  // 2. Tournament Registrations (500 G each)
  for (const reg of input.tournamentRegistrations) {
    const slot = resolveSlotFromTimestamp(reg.createdAt);
    if (!slot) continue;
    events.push({
      id: `in-tourney-${reg.id}`,
      dateKey: slot.dateKey,
      periodSlot: slot.periodSlot,
      ms: slot.ms,
      direction: 'inflow',
      caisse: 'operasyon',
      category: 'Tournoi du Savoir (500 G)',
      amount: round2(Number(reg.feeAmount || 500)),
      agentName: reg.verifyingAgentName || 'Pòtay Tournoi',
      label: `${reg.firstName} ${reg.lastName}`.trim(),
    });
  }

  // 3. Loan Payments (repayments, 2% insurance, manual fees; avoid double-counting walk-in 157.50G)
  for (const p of input.loanPayments) {
    if (
      p.category === 'Enskripsyon 157.50 G' &&
      (p.note || '').startsWith('Enskripsyon Kach nan Biwo')
    ) {
      continue;
    }
    const tsSlot = resolveSlotFromTimestamp(p.createdAt);
    const dateKey = p.dateKey || tsSlot?.dateKey;
    const periodSlot = p.periodSlot || tsSlot?.periodSlot;
    if (!dateKey || !periodSlot) continue;

    events.push({
      id: `in-pay-${p.id}`,
      dateKey,
      periodSlot,
      ms: tsSlot?.ms || slotOrderIndex(dateKey, periodSlot),
      direction: 'inflow',
      caisse: 'operasyon',
      category: p.category,
      amount: round2(Number(p.amount || 0)),
      agentName: p.recordedBy || 'Administrasyon / Biwo',
      label: `${p.category} — ${p.userName}`,
    });
  }

  // 4. Digital Receipts (Kanè Sabotay deposits/withdrawals & split fees, plus Epay Bloke deposits)
  const kanneReceiptNumbers = new Set<string>();
  const blockedReceiptKeys = new Set<string>();

  for (const r of input.digitalReceipts) {
    const slot =
      resolveSlotFromTimestamp(r.createdAt) || resolveSlotFromDateLabel(r.dateLabel, r.timeLabel);
    if (!slot) continue;
    const amt = round2(Number(r.amount || 0));
    if (amt <= 0) continue;

    if (r.operationType === 'Depo Kanè Sabotay') {
      const fee = parseKanneFeeFromNotes(r.notes, amt);
      const netDeposit = round2(Math.max(0, amt - fee));
      if (netDeposit > 0) {
        events.push({
          id: `in-kanne-depo-${r.id}`,
          dateKey: slot.dateKey,
          periodSlot: slot.periodSlot,
          ms: slot.ms,
          direction: 'inflow',
          caisse: 'depo',
          category: 'Depo Kanè Sabotay',
          amount: netDeposit,
          agentName: r.agentName || 'Ajan Biwo',
          label: `Depo Kanè — ${r.clientName}`,
        });
      }
      if (fee > 0) {
        events.push({
          id: `in-kanne-fee-${r.id}`,
          dateKey: slot.dateKey,
          periodSlot: slot.periodSlot,
          ms: slot.ms,
          direction: 'inflow',
          caisse: 'operasyon',
          category: 'Frè Jesyon Kanè',
          amount: fee,
          agentName: r.agentName || 'Ajan Biwo',
          label: `Frè Jesyon Kanè — ${r.clientName}`,
        });
      }
    } else if (r.operationType === 'Retrè Epay') {
      if (r.receiptNumber) kanneReceiptNumbers.add(r.receiptNumber);
      events.push({
        id: `out-kanne-retrait-${r.id}`,
        dateKey: slot.dateKey,
        periodSlot: slot.periodSlot,
        ms: slot.ms,
        direction: 'outflow',
        caisse: 'depo',
        category: 'Retrè Epay',
        amount: amt,
        agentName: r.agentName || 'Ajan Biwo',
        label: `Retrè Kanè — ${r.clientName}`,
      });
    } else if (r.operationType === 'Epay Bloke') {
      if (r.receiptNumber) blockedReceiptKeys.add(r.receiptNumber);
      events.push({
        id: `in-epay-rcpt-${r.id}`,
        dateKey: slot.dateKey,
        periodSlot: slot.periodSlot,
        ms: slot.ms,
        direction: 'inflow',
        caisse: 'depo',
        category: 'Depo Epay Bloke',
        amount: amt,
        agentName: r.agentName || 'Ajan Biwo',
        label: `Depo Epay Bloke — ${r.clientName}`,
      });
    } else if (
      r.operationType === 'Bonus JÈN YO ANVAN 1,000G' &&
      (r.notes || '').includes('Kach nan Biwo')
    ) {
      events.push({
        id: `out-jya-bonus-${r.id}`,
        dateKey: slot.dateKey,
        periodSlot: slot.periodSlot,
        ms: slot.ms,
        direction: 'outflow',
        caisse: 'operasyon',
        category: 'Bonus JÈN YO ANVAN (1,000 G)',
        amount: amt,
        agentName: r.agentName || 'Ajan Biwo',
        label: `Bonus JÈN YO ANVAN — ${r.clientName}`,
      });
    }
  }

  // 5. Blocked Savings fallback for records created without a matching 'Epay Bloke' receipt + Withdrawals
  for (const blk of input.blockedSavings) {
    const receiptMissing =
      !blk.officeReceiptNumber || !blockedReceiptKeys.has(blk.officeReceiptNumber);
    const createdSlot = resolveSlotFromTimestamp(blk.createdAt);
    const isDepositedInOffice =
      blk.status === 'Kontra Siyen (Aktif)' || blk.status === 'Fini — Peye nan Biwo';
    if (receiptMissing && createdSlot && isDepositedInOffice && Number(blk.amount || 0) > 0) {
      events.push({
        id: `in-blk-${blk.id}`,
        dateKey: createdSlot.dateKey,
        periodSlot: createdSlot.periodSlot,
        ms: createdSlot.ms,
        direction: 'inflow',
        caisse: 'depo',
        category: 'Depo Epay Bloke',
        amount: round2(Number(blk.amount)),
        agentName: blk.createdByAgentName || 'Biwo Fòtres',
        label: `Epay Bloke — ${blk.fullName}`,
      });
    }

    if (blk.status === 'Fini — Peye nan Biwo') {
      const outSlot = resolveSlotFromTimestamp(blk.updatedAt || blk.createdAt);
      const payout = round2(Number(blk.totalReturn || blk.amount || 0));
      if (outSlot && payout > 0) {
        events.push({
          id: `out-blk-${blk.id}`,
          dateKey: outSlot.dateKey,
          periodSlot: outSlot.periodSlot,
          ms: outSlot.ms,
          direction: 'outflow',
          caisse: 'depo',
          category: 'Retrè Epay Bloke',
          amount: payout,
          agentName: blk.createdByAgentName || 'Biwo Fòtres',
          label: `Retrè Epay Bloke — ${blk.fullName}`,
        });
      }
    }
  }

  // 6. Debit Card Office Cash Withdrawals ('Retrè Kach nan Biwo')
  // Note: 'Peman Boutik Patnè' moves internal credit to partner payable balance; physical cash leaves on partner cash payout.
  for (const txn of input.debitTransactions) {
    if (txn.mode !== 'Retrè Kach nan Biwo') continue;
    const slot =
      resolveSlotFromTimestamp(txn.createdAt) || resolveSlotFromDateLabel(txn.dateLabel, txn.timeLabel);
    if (!slot || Number(txn.amount || 0) <= 0) continue;

    events.push({
      id: `out-debit-${txn.id}`,
      dateKey: slot.dateKey,
      periodSlot: slot.periodSlot,
      ms: slot.ms,
      direction: 'outflow',
      caisse: 'depo',
      category: 'Retrè Kat Debi Biwo',
      amount: round2(Number(txn.amount)),
      agentName: txn.agentName || 'Ajan Biwo',
      label: `Retrè Kat Debi — ${txn.clientName}`,
    });
  }

  // 7. Partner Cash Payouts (lastPaidOutAmount / totalPaidOutGoud when cash paid from safe)
  for (const partner of input.partnerBusinesses || []) {
    const paidOut = round2(Number(partner.totalPaidOutGoud || 0));
    if (paidOut <= 0) continue;
    const [dPart, tPart] = (partner.lastPaidOutAtLabel || '').split('·').map((s) => s.trim());
    const slot =
      resolveSlotFromTimestamp(partner.updatedAt || partner.createdAt) ||
      resolveSlotFromDateLabel(dPart, tPart);
    if (!slot) continue;

    events.push({
      id: `out-partner-${partner.partnerCode}`,
      dateKey: slot.dateKey,
      periodSlot: slot.periodSlot,
      ms: slot.ms,
      direction: 'outflow',
      caisse: 'depo',
      category: 'Peman Kach Patnè Biznis',
      amount: paidOut,
      agentName: 'Administrasyon',
      label: `Peman Patnè — ${partner.businessName} (${partner.partnerCode})`,
    });
  }

  // 8. Insurance Solidarity Approved Payouts
  for (const claim of input.insuranceClaims) {
    if (claim.status !== 'Apwouve Debousman' || Number(claim.approvedAmount || 0) <= 0) continue;
    const slot = resolveSlotFromTimestamp(claim.updatedAt || claim.createdAt);
    if (!slot) continue;

    events.push({
      id: `out-ins-${claim.id}`,
      dateKey: slot.dateKey,
      periodSlot: slot.periodSlot,
      ms: slot.ms,
      direction: 'outflow',
      caisse: 'operasyon',
      category: 'Debousman Asirans Ti Machann',
      amount: round2(Number(claim.approvedAmount)),
      agentName: claim.treatingAgentName || 'Administrasyon',
      label: `Asirans (${claim.hardshipType}) — ${claim.userName}`,
    });
  }

  // 9. Real Office Expenses (Rejis Depans Reyèl Biwo)
  for (const exp of input.officeExpenses) {
    const tsSlot = resolveSlotFromTimestamp(exp.createdAt);
    const dateKey = exp.dateKey || tsSlot?.dateKey;
    const periodSlot = exp.periodSlot || tsSlot?.periodSlot;
    if (!dateKey || !periodSlot || Number(exp.amountGoud || 0) <= 0) continue;

    events.push({
      id: `out-exp-${exp.id}`,
      dateKey,
      periodSlot,
      ms: tsSlot?.ms || slotOrderIndex(dateKey, periodSlot),
      direction: 'outflow',
      caisse: 'operasyon',
      category: `Depans Biwo: ${exp.category}`,
      amount: round2(Number(exp.amountGoud)),
      agentName: exp.recordedBy || 'Administrasyon',
      label: `${exp.category} — ${exp.description}`,
    });
  }

  return events.sort((a, b) => a.ms - b.ms);
}

/**
 * Computes the 100% dynamic 8-hour shift ledger starting strictly from 0.00 Goud.
 * Formula:
 *   carriedOverBalance + totalInflows - totalOutflows = expectedOfficeBalance
 */
export function computeDynamicSlotLedger(
  events: DynamicCashFlowEvent[],
  targetDateKey: string,
  targetSlot: PeriodSlot
): DynamicSlotLedger {
  const targetIdx = slotOrderIndex(targetDateKey, targetSlot);

  let priorInflows = 0;
  let priorOutflows = 0;
  let cumDepo = 0;
  let cumOperasyon = 0;

  let slotInflows = 0;
  let slotOutflows = 0;
  let slotDepoIn = 0;
  let slotDepoOut = 0;
  let slotOpIn = 0;
  let slotOpOut = 0;

  let kanneDepositsAmount = 0;
  let blockedSavingsDepositsAmount = 0;
  let feesAmount = 0;
  let loanRegAmount = 0;
  let tourneyAmount = 0;
  let loanRepaymentsAmount = 0;
  let insuranceAmount = 0;
  let withdrawalsAmount = 0;
  let loanDisbursementsAmount = 0;
  let insuranceDisbursementsAmount = 0;
  let expensesAmount = 0;
  let partnerCashPayoutsAmount = 0;

  for (const ev of events) {
    const evIdx = slotOrderIndex(ev.dateKey, ev.periodSlot);
    if (evIdx > targetIdx) continue;

    const amt = round2(ev.amount);
    if (ev.direction === 'inflow') {
      if (ev.caisse === 'depo') cumDepo = round2(cumDepo + amt);
      else cumOperasyon = round2(cumOperasyon + amt);
    } else {
      if (ev.caisse === 'depo') cumDepo = round2(cumDepo - amt);
      else cumOperasyon = round2(cumOperasyon - amt);
    }

    if (evIdx < targetIdx) {
      if (ev.direction === 'inflow') priorInflows = round2(priorInflows + amt);
      else priorOutflows = round2(priorOutflows + amt);
    } else {
      // Exact current 8h slot
      if (ev.direction === 'inflow') {
        slotInflows = round2(slotInflows + amt);
        if (ev.caisse === 'depo') slotDepoIn = round2(slotDepoIn + amt);
        else slotOpIn = round2(slotOpIn + amt);

        if (ev.category === 'Depo Kanè Sabotay') {
          kanneDepositsAmount = round2(kanneDepositsAmount + amt);
        } else if (ev.category === 'Depo Epay Bloke') {
          blockedSavingsDepositsAmount = round2(blockedSavingsDepositsAmount + amt);
        } else if (ev.category === 'Frè Jesyon Kanè') {
          feesAmount = round2(feesAmount + amt);
        } else if (
          ev.category.startsWith('Enskripsyon') ||
          ev.category === 'Enskripsyon 157.50 G' ||
          ev.category === 'Enskripsyon 150 G'
        ) {
          loanRegAmount = round2(loanRegAmount + amt);
        } else if (ev.category.startsWith('Tournoi')) {
          tourneyAmount = round2(tourneyAmount + amt);
        } else if (ev.category === 'Peman Prè') {
          loanRepaymentsAmount = round2(loanRepaymentsAmount + amt);
        } else if (ev.category === 'Asirans 2%') {
          insuranceAmount = round2(insuranceAmount + amt);
        }
      } else {
        slotOutflows = round2(slotOutflows + amt);
        if (ev.caisse === 'depo') slotDepoOut = round2(slotDepoOut + amt);
        else slotOpOut = round2(slotOpOut + amt);

        if (
          ev.category === 'Retrè Epay' ||
          ev.category === 'Retrè Epay Bloke' ||
          ev.category === 'Retrè Kat Debi Biwo'
        ) {
          withdrawalsAmount = round2(withdrawalsAmount + amt);
        } else if (ev.category === 'Debousman Prè Apwouve') {
          loanDisbursementsAmount = round2(loanDisbursementsAmount + amt);
        } else if (ev.category === 'Debousman Asirans Ti Machann') {
          insuranceDisbursementsAmount = round2(insuranceDisbursementsAmount + amt);
        } else if (ev.category === 'Peman Kach Patnè Biznis') {
          partnerCashPayoutsAmount = round2(partnerCashPayoutsAmount + amt);
        } else if (ev.category.startsWith('Depans Biwo')) {
          expensesAmount = round2(expensesAmount + amt);
        }
      }
    }
  }

  const carriedOverBalance = round2(priorInflows - priorOutflows);
  const expectedOfficeBalance = round2(carriedOverBalance + slotInflows - slotOutflows);

  return {
    dateKey: targetDateKey,
    periodSlot: targetSlot,
    carriedOverBalance,
    totalInflows: slotInflows,
    totalOutflows: slotOutflows,
    expectedOfficeBalance,
    slotDepoInflows: slotDepoIn,
    slotDepoOutflows: slotDepoOut,
    slotOperasyonInflows: slotOpIn,
    slotOperasyonOutflows: slotOpOut,
    cumulativeDepoBalance: cumDepo,
    cumulativeOperasyonBalance: cumOperasyon,
    kanneDepositsAmount,
    blockedSavingsDepositsAmount,
    feesAmount,
    loanRegAmount,
    tourneyAmount,
    loanRepaymentsAmount,
    insuranceAmount,
    withdrawalsAmount,
    loanDisbursementsAmount,
    insuranceDisbursementsAmount,
    expensesAmount,
    partnerCashPayoutsAmount,
  };
}

export function computeAgentActivityByShift(
  events: DynamicCashFlowEvent[],
  dateKey: string,
  slotFilter?: PeriodSlot
): AgentShiftActivitySummary[] {
  const map = new Map<string, AgentShiftActivitySummary>();
  for (const ev of events) {
    if (ev.dateKey !== dateKey) continue;
    if (slotFilter && ev.periodSlot !== slotFilter) continue;
    const key = (ev.agentName || 'Biwo / Sistèm').trim();
    const cur = map.get(key) || {
      agentName: key,
      operationsCount: 0,
      inflowsGoud: 0,
      outflowsGoud: 0,
      netCashHandledGoud: 0,
    };
    cur.operationsCount += 1;
    if (ev.direction === 'inflow') {
      cur.inflowsGoud = round2(cur.inflowsGoud + ev.amount);
    } else {
      cur.outflowsGoud = round2(cur.outflowsGoud + ev.amount);
    }
    cur.netCashHandledGoud = round2(cur.inflowsGoud - cur.outflowsGoud);
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.operationsCount - a.operationsCount);
}
