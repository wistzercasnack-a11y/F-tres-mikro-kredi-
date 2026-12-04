import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  Rocket,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { buildClientLoanSchedules, type LoanScheduleSummary } from '../lib/loanRepaymentSchedule';
import { reviewLoanTopUpByAdminAtomic } from '../lib/loanTopUp';
import {
  formatGoudDecimal,
  getHaitiTimeInfo,
  LOAN_LATE_PENALTY_GOUD_PER_DAY,
  type BlacklistEntry,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type LoanTopUpStatus,
  type UserProfile,
} from '../types/fotres';

interface AdminRepaymentCalendarAndTopUpPanelProps {
  users: UserProfile[];
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  blacklistEntries: BlacklistEntry[];
  topUpRequests: LoanTopUpRequest[];
  onShowToast: (msg: string) => void;
}

interface TopUpDraft {
  branch: 'Biwo Delmas 24' | 'Biwo Solino';
  date: string;
  time: string;
  note: string;
}

type ScheduleFilter = 'urgent' | 'overdue' | 'due_soon' | 'all';

export const AdminRepaymentCalendarAndTopUpPanel: React.FC<
  AdminRepaymentCalendarAndTopUpPanelProps
> = ({ users, loanApplications, loanPayments, blacklistEntries, topUpRequests, onShowToast }) => {
  const defaultTodayKey = getHaitiTimeInfo().dateKey;

  const [topUpFilter, setTopUpFilter] = useState<'ALL' | LoanTopUpStatus>('Ankou');
  const [topUpDrafts, setTopUpDrafts] = useState<Record<string, TopUpDraft>>({});
  const [topUpBusyId, setTopUpBusyId] = useState<string | null>(null);
  const [topUpError, setTopUpError] = useState<string | null>(null);

  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('urgent');
  const [searchQuery, setSearchQuery] = useState('');

  const getDraftForReq = (req: LoanTopUpRequest): TopUpDraft =>
    topUpDrafts[req.id] || {
      branch: req.preferredBranch || 'Biwo Delmas 24',
      date: defaultTodayKey,
      time: '10:00 AM',
      note: '',
    };

  const setDraftField = (req: LoanTopUpRequest, patch: Partial<TopUpDraft>) => {
    const base = getDraftForReq(req);
    setTopUpDrafts((prev) => ({
      ...prev,
      [req.id]: { ...base, ...patch },
    }));
  };

  const handleDecision = async (req: LoanTopUpRequest, decision: 'Apwouve' | 'Rejte') => {
    setTopUpError(null);
    setTopUpBusyId(req.id);
    const draft = getDraftForReq(req);
    try {
      await reviewLoanTopUpByAdminAtomic({
        request: req,
        decision,
        disbursementBranch: draft.branch,
        disbursementDate: draft.date,
        disbursementTime: draft.time,
        adminNote: draft.note,
      });
      onShowToast(
        decision === 'Apwouve'
          ? `✅ Ralonj ${formatGoudDecimal(req.requestedAmountGoud)} Goud apwouve pou ${req.clientName}! Kesye Biwo a ka remèt kòb la kounye a.`
          : `❌ Demann Ralonj pou ${req.clientName} rejte.`
      );
    } catch (err) {
      setTopUpError(
        err instanceof Error ? err.message : 'Erè pandan tretman demann Ralonj lan.'
      );
    } finally {
      setTopUpBusyId(null);
    }
  };

  // Compute repayment schedule per approved loan client
  const clientScheduleRows = useMemo(() => {
    const approvedByUser = new Map<string, LoanApplication[]>();
    for (const app of loanApplications) {
      if (app.status !== 'Apwouve') continue;
      const list = approvedByUser.get(app.userId) || [];
      list.push(app);
      approvedByUser.set(app.userId, list);
    }

    const rows: Array<{
      uid: string;
      profile: UserProfile | null;
      schedule: LoanScheduleSummary;
      urgency: 'overdue' | 'today' | 'tomorrow_24h' | 'upcoming' | 'paid';
      overdueDays: number;
      penaltyGoud: number;
    }> = [];

    for (const [uid, apps] of approvedByUser.entries()) {
      const clientProfile = users.find((u) => u.uid === uid) || null;
      const clientPayments = loanPayments.filter((p) => p.userId === uid);
      const clientBlacklist = blacklistEntries.filter((b) => b.userId === uid);
      const bundle = buildClientLoanSchedules({
        loanApplications: apps,
        loanPayments: clientPayments,
        profile: clientProfile,
        blacklistEntries: clientBlacklist,
        todayDateKey: defaultTodayKey,
      });

      for (const sch of bundle.schedules) {
        const nextInst = sch.nextUnpaidInstallment;
        let urgency: 'overdue' | 'today' | 'tomorrow_24h' | 'upcoming' | 'paid' = 'paid';
        if (sch.remainingGoud > 0.01 && nextInst) {
          if (sch.maxOverdueDays > 0 || nextInst.overdueDays > 0) urgency = 'overdue';
          else if (nextInst.status === 'Jodi a') urgency = 'today';
          else if (nextInst.status === 'Demen (24h)') urgency = 'tomorrow_24h';
          else urgency = 'upcoming';
        }
        rows.push({
          uid,
          profile: clientProfile,
          schedule: sch,
          urgency,
          overdueDays: sch.maxOverdueDays,
          penaltyGoud: sch.totalLatePenaltyGoud,
        });
      }
    }

    const rank = { overdue: 0, today: 1, tomorrow_24h: 2, upcoming: 3, paid: 4 };
    return rows.sort((a, b) => {
      if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
      if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
      return (a.schedule.nextUnpaidInstallment?.dueDateKey || '9999').localeCompare(
        b.schedule.nextUnpaidInstallment?.dueDateKey || '9999'
      );
    });
  }, [loanApplications, loanPayments, users, blacklistEntries, defaultTodayKey]);

  const overdueRows = clientScheduleRows.filter((r) => r.urgency === 'overdue');
  const dueSoonRows = clientScheduleRows.filter(
    (r) => r.urgency === 'today' || r.urgency === 'tomorrow_24h'
  );
  const upToDateRows = clientScheduleRows.filter(
    (r) => r.urgency === 'upcoming' || r.urgency === 'paid'
  );
  const pendingTopUps = topUpRequests.filter((r) => r.status === 'Ankou');

  const filteredSchedules = clientScheduleRows.filter((row) => {
    if (scheduleFilter === 'overdue' && row.urgency !== 'overdue') return false;
    if (scheduleFilter === 'due_soon' && row.urgency !== 'today' && row.urgency !== 'tomorrow_24h')
      return false;
    if (
      scheduleFilter === 'urgent' &&
      row.urgency !== 'overdue' &&
      row.urgency !== 'today' &&
      row.urgency !== 'tomorrow_24h'
    ) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const hay = [
      row.schedule.loan.fullName,
      row.profile?.displayName,
      row.schedule.loan.clientCode,
      row.profile?.clientCode,
      row.schedule.loan.phone,
      row.schedule.loan.loanReferenceCode,
      row.schedule.loan.zone,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const filteredTopUps = topUpRequests.filter((r) =>
    topUpFilter === 'ALL' ? true : r.status === topUpFilter
  );

  return (
    <div className="space-y-6 text-left">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-4">
          <p className="text-[11px] font-extrabold text-red-700 uppercase">Kliyan An Reta</p>
          <p className="text-2xl font-extrabold text-red-700">{overdueRows.length}</p>
          <p className="text-[11px] text-red-900">
            Penalite {LOAN_LATE_PENALTY_GOUD_PER_DAY} Goud / jou aktif
          </p>
        </div>
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <p className="text-[11px] font-extrabold text-amber-800 uppercase">Vèsman Jodi a / 24h</p>
          <p className="text-2xl font-extrabold text-amber-900">{dueSoonRows.length}</p>
          <p className="text-[11px] text-amber-800">Notifikasyon otomatik voye sou sit la</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-[11px] font-extrabold text-[#137A4B] uppercase">Kliyan A Jou</p>
          <p className="text-2xl font-extrabold text-[#137A4B]">{upToDateRows.length}</p>
          <p className="text-[11px] text-emerald-900">Pa gen reta jiskaprezan</p>
        </div>
        <div className="rounded-2xl border border-[#0B2241]/20 bg-[#0B2241] text-white p-4">
          <p className="text-[11px] font-extrabold text-[#FACC15] uppercase">Ralonj (Top-Up) Ankou</p>
          <p className="text-2xl font-extrabold text-white">{pendingTopUps.length}</p>
          <p className="text-[11px] text-slate-300">Sèl Administrasyon ki apwouve</p>
        </div>
      </div>

      {/* Section 1: Admin-Only Top-Up Approval Queue */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                🚀 Apwobasyon Demann Ralonj Kapital (Top-Up) — Sèl Direksyon Administrasyon
              </h2>
              <p className="text-xs text-slate-600">
                Sekirite Strik : Se sèl Espas Admin ki gen dwa apwouve oswa rejte yon Ralonj
                (5,000–15,000 G). Gichè Ajan ka sèlman wè sa ki deja apwouve pou remèt lajan an.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['Ankou', 'Apwouve', 'Remèt', 'Rejte', 'ALL'] as const).map((st) => {
              const count =
                st === 'ALL'
                  ? topUpRequests.length
                  : topUpRequests.filter((r) => r.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTopUpFilter(st)}
                  className={`h-8 px-3 rounded-xl text-xs font-extrabold border transition-colors ${
                    topUpFilter === st
                      ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st === 'ALL' ? `Tout (${count})` : `${st} (${count})`}
                </button>
              );
            })}
          </div>
        </div>

        {topUpError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
            {topUpError}
          </div>
        )}

        {filteredTopUps.length === 0 ? (
          <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            Pa gen okenn demann Ralonj Kapital nan kategori sa a kounye a.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredTopUps.map((req) => {
              const draft = getDraftForReq(req);
              const isBusy = topUpBusyId === req.id;
              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0B2241]">
                          {req.clientName}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#137A4B]">
                          {req.clientCode}
                        </span>
                        <span className="text-slate-500">{req.clientPhone}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        Prè: <strong>{req.loanReferenceCode}</strong> · Peye nan moman demann lan:{' '}
                        <strong className="text-[#137A4B]">
                          {formatGoudDecimal(req.paidAmountAtRequestGoud)} G ({req.paidPercentAtRequest}%)
                        </strong>{' '}
                        · Mande le {req.createdAtLabel}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="px-3 py-1 rounded-xl bg-[#0B2241] text-[#FACC15] font-extrabold text-sm">
                        +{formatGoudDecimal(req.requestedAmountGoud)} Goud
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg border font-extrabold ${
                          req.status === 'Ankou'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : req.status === 'Apwouve'
                              ? 'bg-emerald-50 text-[#137A4B] border-emerald-300'
                              : req.status === 'Remèt'
                                ? 'bg-emerald-100 text-[#137A4B] border-emerald-300'
                                : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  </div>

                  {req.clientNote && (
                    <p className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700">
                      <strong>Nòt Kliyan:</strong> {req.clientNote}
                    </p>
                  )}

                  {req.status === 'Ankou' && (
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-3">
                      <p className="font-extrabold text-[#0B2241]">
                        Fikse Biwo, Dat &amp; Lè Pou Kliyan an Vin Touche Ralonj lan:
                      </p>
                      <div className="grid sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Biwo Retrè
                          </label>
                          <select
                            value={draft.branch}
                            onChange={(e) =>
                              setDraftField(req, {
                                branch: e.target.value as 'Biwo Delmas 24' | 'Biwo Solino',
                              })
                            }
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          >
                            <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                            <option value="Biwo Solino">Biwo Solino</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Dat Egzak
                          </label>
                          <input
                            type="date"
                            value={draft.date}
                            onChange={(e) => setDraftField(req, { date: e.target.value })}
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-bold text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Lè Egzak
                          </label>
                          <input
                            type="text"
                            value={draft.time}
                            onChange={(e) => setDraftField(req, { time: e.target.value })}
                            placeholder="10:00 AM"
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-300 text-xs font-bold text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Nòt Admin (Opsyonèl)
                          </label>
                          <input
                            type="text"
                            value={draft.note}
                            onChange={(e) => setDraftField(req, { note: e.target.value })}
                            placeholder="Nòt pou kliyan / kesye"
                            className="w-full h-9 px-2.5 rounded-xl border border-slate-300 text-xs text-[#0B2241]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(req, 'Apwouve')}
                          className="h-9 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
                          <span>✅ Apwouve Ralonj lan</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(req, 'Rejte')}
                          className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>❌ Rejte</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {req.status === 'Apwouve' && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                      <span>
                        Apwouve pou <strong>{req.disbursementBranch}</strong> le{' '}
                        <strong>{req.disbursementDate}</strong> a{' '}
                        <strong>{req.disbursementTime}</strong> — Pare nan Gichè Kesye a pou remèt
                        kòb la.
                      </span>
                    </div>
                  )}

                  {req.status === 'Remèt' && (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 text-emerald-950 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                      <span>
                        Remèt pa <strong>{req.handedOutByAgentCode}</strong> le{' '}
                        <strong>{req.handedOutAtLabel}</strong> · Resi:{' '}
                        <strong className="font-mono">{req.receiptNumber}</strong>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Suivi Kalandriye & Alèt Peman */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                📅 Suivi Kalandriye &amp; Alèt Peman (Peman Jodi a / 24h &amp; Kliyan An Reta)
              </h2>
              <p className="text-xs text-slate-600">
                Swiv tout kliyan ki dwe peye jodi a oswa nan 24 èdtan, ansanm ak kliyan ki gen
                reta ak penalite {LOAN_LATE_PENALTY_GOUD_PER_DAY} Goud pa jou.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'urgent', label: `Jodi a & An Reta (${overdueRows.length + dueSoonRows.length})` },
                { id: 'overdue', label: `🚨 An Reta (${overdueRows.length})` },
                { id: 'due_soon', label: `⏰ Jodi a / 24h (${dueSoonRows.length})` },
                { id: 'all', label: `Tout Prè Aktif (${clientScheduleRows.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScheduleFilter(tab.id)}
                className={`h-8 px-3 rounded-xl text-xs font-extrabold border transition-colors ${
                  scheduleFilter === tab.id
                    ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Chèche kliyan, FMK-..., telefòn..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-[#0B2241] focus:outline-none"
            />
          </div>
        </div>

        {filteredSchedules.length === 0 ? (
          <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            Pa gen okenn dosye ki koresponn ak filtè sa a kounye a.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse min-w-[780px]">
              <thead className="bg-[#0B2241] text-white">
                <tr>
                  <th className="py-2.5 px-3 font-extrabold">Kliyan &amp; Kòd</th>
                  <th className="py-2.5 px-3 font-extrabold">Prè &amp; % Peye</th>
                  <th className="py-2.5 px-3 font-extrabold">Dat Egzak Vèsman</th>
                  <th className="py-2.5 px-3 font-extrabold">Vèsman Atann</th>
                  <th className="py-2.5 px-3 font-extrabold">Deja Peye (Vèt)</th>
                  <th className="py-2.5 px-3 font-extrabold">Ki Rete</th>
                  <th className="py-2.5 px-3 font-extrabold">Penalite (50G/j)</th>
                  <th className="py-2.5 px-3 font-extrabold">Estati Alèt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums bg-white">
                {filteredSchedules.map((row) => {
                  const { schedule, urgency, overdueDays, penaltyGoud } = row;
                  const nextInst = schedule.nextUnpaidInstallment;
                  return (
                    <tr
                      key={schedule.loan.id}
                      className={
                        urgency === 'overdue'
                          ? 'bg-red-50/70'
                          : urgency === 'today' || urgency === 'tomorrow_24h'
                            ? 'bg-amber-50/70'
                            : 'hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">
                          {schedule.loan.fullName || row.profile?.displayName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-mono font-bold text-[#137A4B]">
                            {schedule.loan.clientCode}
                          </span>{' '}
                          · {schedule.loan.phone} · {schedule.loan.zone}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-[#0B2241]">
                          {formatGoudDecimal(schedule.loan.amount)} G ({schedule.paidPercent}%)
                        </p>
                        {schedule.topUpEligible && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-[#137A4B] text-[10px] font-extrabold">
                            🚀 ≥75% Top-Up Elijib
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-800">
                        {nextInst ? nextInst.dueDateLabel : '100% Peye'}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#0B2241]">
                        {nextInst ? `${formatGoudDecimal(nextInst.remainingAmountGoud)} G` : '0.00 G'}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-[#137A4B]">
                        {formatGoudDecimal(schedule.paidTowardLoanGoud)} G
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-700">
                        {formatGoudDecimal(schedule.remainingGoud)} G
                      </td>
                      <td className="py-2.5 px-3 font-extrabold">
                        {overdueDays > 0 ? (
                          <span className="text-red-600">
                            +{formatGoudDecimal(penaltyGoud)} G ({overdueDays} j)
                          </span>
                        ) : (
                          <span className="text-slate-400">0.00 G</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {urgency === 'overdue' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-100 border border-red-300 text-red-700 font-extrabold text-[11px]">
                            <AlertTriangle className="w-3 h-3" />
                            <span>An Reta ({overdueDays} j)</span>
                          </span>
                        ) : urgency === 'today' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-[11px]">
                            <Bell className="w-3 h-3" />
                            <span>Jodi a</span>
                          </span>
                        ) : urgency === 'tomorrow_24h' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 font-bold text-[11px]">
                            <Clock className="w-3 h-3" />
                            <span>Demen (24h)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#137A4B] font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{urgency === 'paid' ? 'Fini Peye' : 'A Jou'}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
