import {
  formatGoud,
  getAppTimestampMs,
  getHaitiTimeInfo,
  LOAN_INTEREST_RATE,
  LOAN_LATE_PENALTY_GOUD_PER_DAY,
  LOAN_TOPUP_MIN_PAID_PERCENT,
  type BlacklistEntry,
  type LoanApplication,
  type LoanPayment,
  type UserProfile,
} from '../types/fotres';

export type InstallmentScheduleStatus =
  | 'Peye'
  | 'An Reta'
  | 'Jodi a'
  | 'Demen (24h)'
  | 'Pou Vini';

export interface LoanInstallmentScheduleItem {
  index: number;
  dueDateKey: string;
  dueDateLabel: string;
  expectedAmountGoud: number;
  paidAmountGoud: number;
  remainingAmountGoud: number;
  status: InstallmentScheduleStatus;
  daysUntilDue: number;
  overdueDays: number;
  latePenaltyGoud: number;
}

export interface LoanScheduleSummary {
  loan: LoanApplication;
  startDateKey: string;
  totalDueGoud: number;
  paidTowardLoanGoud: number;
  remainingGoud: number;
  paidPercent: number;
  installments: LoanInstallmentScheduleItem[];
  nextUnpaidInstallment: LoanInstallmentScheduleItem | null;
  overdueInstallmentsCount: number;
  maxOverdueDays: number;
  totalLatePenaltyGoud: number;
  hasLateStatus: boolean;
  topUpEligible: boolean;
  topUpBlockedReason: string;
}

export type ReminderUrgency = 'overdue' | 'today' | 'tomorrow_24h' | 'upcoming' | 'none';

export interface ClientPaymentReminderSummary {
  urgency: ReminderUrgency;
  alertCount: number;
  headline: string;
  message: string;
  dueDateKey: string;
  dueDateLabel: string;
  dueAmountGoud: number;
  overdueDays: number;
  penaltyGoud: number;
  loanId: string;
}

const HAITI_MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mas',
  'Avr',
  'Me',
  'Jen',
  'Jiy',
  'Out',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function isValidDateKey(val?: string | null): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  return { year: y || 2026, month: m || 1, day: d || 1 };
}

export function formatDateKeyReadable(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey || '—';
  const { year, month, day } = parseDateKeyParts(dateKey);
  const mLabel = HAITI_MONTHS_SHORT[Math.max(0, Math.min(11, month - 1))] || String(month);
  return `${String(day).padStart(2, '0')} ${mLabel} ${year}`;
}

export function addMonthsToDateKey(dateKey: string, monthsToAdd: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const zeroBasedMonth = month - 1 + monthsToAdd;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const targetMonthIndex = ((zeroBasedMonth % 12) + 12) % 12;
  const maxDayInMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDayInMonth);
  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function diffDaysBetweenDateKeys(fromDateKey: string, toDateKey: string): number {
  const a = parseDateKeyParts(fromDateKey);
  const b = parseDateKeyParts(toDateKey);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000));
}

export function resolveLoanStartDateKey(app: LoanApplication, fallbackDateKey: string): string {
  if (isValidDateKey(app.disbursementDate)) {
    return app.disbursementDate.trim();
  }
  const ms = getAppTimestampMs(app.createdAt) || getAppTimestampMs(app.updatedAt);
  if (ms > 0) {
    return getHaitiTimeInfo(new Date(ms)).dateKey;
  }
  return fallbackDateKey;
}

export function buildClientLoanSchedules(params: {
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  profile?: UserProfile | null;
  blacklistEntries?: BlacklistEntry[];
  todayDateKey?: string;
}): {
  schedules: LoanScheduleSummary[];
  primaryActiveSchedule: LoanScheduleSummary | null;
  reminder: ClientPaymentReminderSummary;
} {
  const todayKey = params.todayDateKey || getHaitiTimeInfo().dateKey;
  const approvedLoans = params.loanApplications
    .filter((a) => a.status === 'Apwouve')
    .sort((a, b) => {
      const da = resolveLoanStartDateKey(a, todayKey);
      const db = resolveLoanStartDateKey(b, todayKey);
      if (da !== db) return da.localeCompare(db);
      return getAppTimestampMs(a.createdAt) - getAppTimestampMs(b.createdAt);
    });

  const totalPaidPoolInitial = params.loanPayments
    .filter((p) => p.category === 'Peman Prè')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  let remainingPaidPool = Math.max(0, Math.round(totalPaidPoolInitial * 100) / 100);
  const hasProfileLateFlag =
    params.profile?.clientStatus === '🟡 Reta' ||
    params.profile?.clientStatus === '🔴 Reta' ||
    params.profile?.clientStatus === '🔴 Lis Nwa';
  const hasActiveBlacklist = Boolean(
    params.blacklistEntries?.some(
      (e) => e.status === 'Aktif' && (!params.profile?.uid || e.userId === params.profile.uid)
    )
  );

  const schedules: LoanScheduleSummary[] = approvedLoans.map((loan) => {
    const startDateKey = resolveLoanStartDateKey(loan, todayKey);
    const totalDueGoud = Math.max(
      0,
      Math.round(
        (Number(loan.totalRepayment) || Number(loan.amount || 0) * (1 + LOAN_INTEREST_RATE)) * 100
      ) / 100
    );
    const months = Math.max(1, Math.round(Number(loan.months) || 1));
    const paidTowardLoanGoud = Math.min(totalDueGoud, remainingPaidPool);
    remainingPaidPool = Math.max(0, Math.round((remainingPaidPool - paidTowardLoanGoud) * 100) / 100);

    const remainingGoud = Math.max(0, Math.round((totalDueGoud - paidTowardLoanGoud) * 100) / 100);
    const paidPercent =
      totalDueGoud > 0
        ? Math.min(100, Math.round((paidTowardLoanGoud / totalDueGoud) * 1000) / 10)
        : 0;

    const baseInstallment = Math.round((totalDueGoud / months) * 100) / 100;
    let installmentPaidPool = paidTowardLoanGoud;
    let allocatedTotal = 0;

    const installments: LoanInstallmentScheduleItem[] = [];
    for (let i = 1; i <= months; i++) {
      const dueDateKey = addMonthsToDateKey(startDateKey, i);
      const dueDateLabel = formatDateKeyReadable(dueDateKey);
      const expectedAmountGoud =
        i === months
          ? Math.max(0, Math.round((totalDueGoud - allocatedTotal) * 100) / 100)
          : baseInstallment;
      allocatedTotal = Math.round((allocatedTotal + expectedAmountGoud) * 100) / 100;

      const paidAmountGoud = Math.min(expectedAmountGoud, installmentPaidPool);
      installmentPaidPool = Math.max(
        0,
        Math.round((installmentPaidPool - paidAmountGoud) * 100) / 100
      );
      const remainingAmountGoud = Math.max(
        0,
        Math.round((expectedAmountGoud - paidAmountGoud) * 100) / 100
      );

      const daysUntilDue = diffDaysBetweenDateKeys(todayKey, dueDateKey);
      const isPaid = remainingAmountGoud <= 0.01;
      const overdueDays = !isPaid && daysUntilDue < 0 ? Math.abs(daysUntilDue) : 0;
      const latePenaltyGoud = overdueDays * LOAN_LATE_PENALTY_GOUD_PER_DAY;

      let status: InstallmentScheduleStatus = 'Pou Vini';
      if (isPaid) {
        status = 'Peye';
      } else if (overdueDays > 0) {
        status = 'An Reta';
      } else if (daysUntilDue === 0) {
        status = 'Jodi a';
      } else if (daysUntilDue === 1) {
        status = 'Demen (24h)';
      }

      installments.push({
        index: i,
        dueDateKey,
        dueDateLabel,
        expectedAmountGoud,
        paidAmountGoud: Math.round(paidAmountGoud * 100) / 100,
        remainingAmountGoud,
        status,
        daysUntilDue,
        overdueDays,
        latePenaltyGoud,
      });
    }

    const nextUnpaidInstallment =
      installments.find((item) => item.remainingAmountGoud > 0.01) || null;
    const overdueInstallments = installments.filter((item) => item.overdueDays > 0);
    const maxOverdueDays = overdueInstallments.reduce(
      (max, item) => Math.max(max, item.overdueDays),
      0
    );
    const totalLatePenaltyGoud = maxOverdueDays * LOAN_LATE_PENALTY_GOUD_PER_DAY;
    const hasLateStatus =
      maxOverdueDays > 0 || hasProfileLateFlag || hasActiveBlacklist;

    let topUpEligible = false;
    let topUpBlockedReason = '';
    if (remainingGoud <= 0.01) {
      topUpBlockedReason = 'Prè sa a deja 100% fini peye.';
    } else if (hasLateStatus) {
      topUpBlockedReason =
        'Ou gen yon reta nan ranbousman an. Ralonj (Top-Up) debloke sèlman pou kliyan ki peye san okenn reta.';
    } else if (paidPercent < LOAN_TOPUP_MIN_PAID_PERCENT) {
      topUpBlockedReason = `Ou peye ${paidPercent}% sou prè a. Rive nan ${LOAN_TOPUP_MIN_PAID_PERCENT}% san reta pou w debloke Ralonj Kapital (Top-Up).`;
    } else {
      topUpEligible = true;
    }

    return {
      loan,
      startDateKey,
      totalDueGoud,
      paidTowardLoanGoud,
      remainingGoud,
      paidPercent,
      installments,
      nextUnpaidInstallment,
      overdueInstallmentsCount: overdueInstallments.length,
      maxOverdueDays,
      totalLatePenaltyGoud,
      hasLateStatus,
      topUpEligible,
      topUpBlockedReason,
    };
  });

  const primaryActiveSchedule =
    schedules.find((s) => s.remainingGoud > 0.01) ||
    schedules[schedules.length - 1] ||
    null;

  const clientName =
    params.profile?.displayName ||
    primaryActiveSchedule?.loan.fullName ||
    'Kliyan Fòtres';

  const reminder = buildReminderFromSchedules({
    schedules,
    clientName,
  });

  return { schedules, primaryActiveSchedule, reminder };
}

function buildReminderFromSchedules(params: {
  schedules: LoanScheduleSummary[];
  clientName: string;
}): ClientPaymentReminderSummary {
  const { schedules, clientName } = params;
  const activeSchedules = schedules.filter((s) => s.remainingGoud > 0.01 && s.nextUnpaidInstallment);
  if (activeSchedules.length === 0) {
    return {
      urgency: 'none',
      alertCount: 0,
      headline: 'Pa gen vèsman prè ki an atant',
      message: '',
      dueDateKey: '',
      dueDateLabel: '',
      dueAmountGoud: 0,
      overdueDays: 0,
      penaltyGoud: 0,
      loanId: '',
    };
  }

  // Prioritize: 1. Overdue, 2. Due Today, 3. Due in 24h (Tomorrow), 4. Upcoming
  const overdueSch = activeSchedules.find((s) => s.maxOverdueDays > 0);
  if (overdueSch && overdueSch.nextUnpaidInstallment) {
    const inst = overdueSch.nextUnpaidInstallment;
    const penalty = inst.overdueDays * LOAN_LATE_PENALTY_GOUD_PER_DAY;
    return {
      urgency: 'overdue',
      alertCount: overdueSch.overdueInstallmentsCount,
      headline: `🚨 ALÈT RETA PEMAN : ${inst.overdueDays} Jou Reta (${formatGoud(penalty)} Goud Penalite)`,
      message: `Bonjou ${clientName}, dat vèsman prè w la (${inst.dueDateLabel} · ${formatGoud(inst.remainingAmountGoud)} Goud) pase depi ${inst.overdueDays} jou san peman. Penalite reta aktyèl la se ${formatGoud(penalty)} Goud (${LOAN_LATE_PENALTY_GOUD_PER_DAY} Goud pa jou). Tanpri pase nan biwo a (Delmas 24, Solino) touswit pou regilarize vèsman w lan!`,
      dueDateKey: inst.dueDateKey,
      dueDateLabel: inst.dueDateLabel,
      dueAmountGoud: inst.remainingAmountGoud,
      overdueDays: inst.overdueDays,
      penaltyGoud: penalty,
      loanId: overdueSch.loan.id,
    };
  }

  const todaySch = activeSchedules.find((s) => s.nextUnpaidInstallment?.status === 'Jodi a');
  if (todaySch && todaySch.nextUnpaidInstallment) {
    const inst = todaySch.nextUnpaidInstallment;
    return {
      urgency: 'today',
      alertCount: 1,
      headline: `⏰ Rapèl Vèsman Jodi a — ${formatGoud(inst.remainingAmountGoud)} Goud`,
      message: `Bonjou ${clientName}, Fòtrès Mikwo Kredi ap raple w ke jodi a se jou vèsman prè w la (${formatGoud(inst.remainingAmountGoud)} Goud). Pase nan biwo a (Delmas 24, Solino) anvan lè fèmen pou w evite penalite 50 Goud la. Mèsi pou konfyans ou!`,
      dueDateKey: inst.dueDateKey,
      dueDateLabel: inst.dueDateLabel,
      dueAmountGoud: inst.remainingAmountGoud,
      overdueDays: 0,
      penaltyGoud: 0,
      loanId: todaySch.loan.id,
    };
  }

  const tomorrowSch = activeSchedules.find(
    (s) => s.nextUnpaidInstallment?.status === 'Demen (24h)'
  );
  if (tomorrowSch && tomorrowSch.nextUnpaidInstallment) {
    const inst = tomorrowSch.nextUnpaidInstallment;
    return {
      urgency: 'tomorrow_24h',
      alertCount: 1,
      headline: `🔔 Rapèl 24 Èdtan Anvan Vèsman — ${formatGoud(inst.remainingAmountGoud)} Goud`,
      message: `Bonjou ${clientName}, Fòtrès Mikwo Kredi ap raple w ke nan 24 èdtan (demen ${inst.dueDateLabel}) se jou vèsman prè w la (${formatGoud(inst.remainingAmountGoud)} Goud). Pase nan biwo a (Delmas 24, Solino) anvan lè fèmen pou w evite penalite 50 Goud la. Mèsi pou konfyans ou!`,
      dueDateKey: inst.dueDateKey,
      dueDateLabel: inst.dueDateLabel,
      dueAmountGoud: inst.remainingAmountGoud,
      overdueDays: 0,
      penaltyGoud: 0,
      loanId: tomorrowSch.loan.id,
    };
  }

  const nextSch = activeSchedules[0];
  const nextInst = nextSch.nextUnpaidInstallment!;
  return {
    urgency: 'upcoming',
    alertCount: 0,
    headline: `📅 Pwochen Vèsman : ${nextInst.dueDateLabel} (${formatGoud(nextInst.remainingAmountGoud)} Goud)`,
    message: `Bonjou ${clientName}, pwochen dat vèsman prè w la fikse pou ${nextInst.dueDateLabel} pou yon montan ${formatGoud(nextInst.remainingAmountGoud)} Goud (nan biwo Delmas 24 oswa Solino).`,
    dueDateKey: nextInst.dueDateKey,
    dueDateLabel: nextInst.dueDateLabel,
    dueAmountGoud: nextInst.remainingAmountGoud,
    overdueDays: 0,
    penaltyGoud: 0,
    loanId: nextSch.loan.id,
  };
}
