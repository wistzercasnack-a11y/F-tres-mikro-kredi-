import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Rocket,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { buildClientLoanSchedules } from '../lib/loanRepaymentSchedule';
import { submitLoanTopUpRequestAtomic } from '../lib/loanTopUp';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import {
  formatGoudDecimal,
  LOAN_INTEREST_RATE,
  LOAN_LATE_PENALTY_GOUD_PER_DAY,
  LOAN_TOPUP_MAX_AMOUNT_GOUD,
  LOAN_TOPUP_MIN_AMOUNT_GOUD,
  LOAN_TOPUP_MIN_PAID_PERCENT,
  type BlacklistEntry,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type UserProfile,
} from '../types/fotres';

interface ClientLoanCalendarAndTopUpSectionProps {
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  topUpRequests: LoanTopUpRequest[];
  blacklistEntries: BlacklistEntry[];
  profile: UserProfile | null;
}

const QUICK_TOPUP_AMOUNTS = [5000, 7500, 10000, 12500, 15000];

export const ClientLoanCalendarAndTopUpSection: React.FC<
  ClientLoanCalendarAndTopUpSectionProps
> = ({ loanApplications, loanPayments, topUpRequests, blacklistEntries, profile }) => {
  const bundle = useMemo(
    () =>
      buildClientLoanSchedules({
        loanApplications,
        loanPayments,
        profile,
        blacklistEntries,
      }),
    [loanApplications, loanPayments, profile, blacklistEntries]
  );

  const [selectedLoanId, setSelectedLoanId] = useState<string>('');
  const [formOpen, setFormOpen] = useState(false);
  const [requestedAmount, setRequestedAmount] = useState<string>('10000');
  const [preferredBranch, setPreferredBranch] = useState<'Biwo Delmas 24' | 'Biwo Solino'>(
    profile?.zone === 'Solino' ? 'Biwo Solino' : 'Biwo Delmas 24'
  );
  const [clientNote, setClientNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);

  const activeSchedule =
    bundle.schedules.find((s) => s.loan.id === selectedLoanId) ||
    bundle.primaryActiveSchedule ||
    null;

  const activeLoanTopUps = activeSchedule
    ? topUpRequests.filter((r) => r.loanApplicationId === activeSchedule.loan.id)
    : [];
  const hasBlockingTopUp = activeLoanTopUps.some(
    (r) => r.status === 'Ankou' || r.status === 'Apwouve'
  );

  const parsedRequestedAmount = Math.round(Number(requestedAmount) || 0);
  const isRequestedAmountValid =
    parsedRequestedAmount >= LOAN_TOPUP_MIN_AMOUNT_GOUD &&
    parsedRequestedAmount <= LOAN_TOPUP_MAX_AMOUNT_GOUD;
  const previewTopUpTotalRepay = Math.round(parsedRequestedAmount * (1 + LOAN_INTEREST_RATE));

  const handleSubmitTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchedule) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      await runWithTrafficWaitingRoom(() =>
        submitLoanTopUpRequestAtomic({
          loan: activeSchedule.loan,
          paidAmountAtRequestGoud: activeSchedule.paidTowardLoanGoud,
          paidPercentAtRequest: activeSchedule.paidPercent,
          hasLateStatus: activeSchedule.hasLateStatus,
          existingRequests: topUpRequests,
          requestedAmountGoud: parsedRequestedAmount,
          preferredBranch,
          clientNote,
        })
      );
      setFeedback({
        kind: 'ok',
        text: `✅ Demann Ralonj Kapital (${formatGoudDecimal(parsedRequestedAmount)} Goud) anrejistre avèk siksè! Li voye dirèkteman bay Direksyon Administrasyon an (Espas Admin) pou apwobasyon.`,
      });
      setFormOpen(false);
      setClientNote('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: handleSubmissionError(
          err,
          'Pa t kapab soumèt demann Ralonj Kapital la kounye a.'
        ),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const { reminder } = bundle;

  return (
    <div id="wallet-kalandriye" className="scroll-mt-24 space-y-5 text-left">
      {/* 1. Notifikasyon & Alèt Rapèl Otomatik sou Sit la */}
      {reminder.urgency !== 'none' && (
        <div
          className={`rounded-3xl border-2 p-5 shadow-xs space-y-2.5 text-left ${
            reminder.urgency === 'overdue'
              ? 'bg-red-50 border-red-400 text-red-950'
              : reminder.urgency === 'today' || reminder.urgency === 'tomorrow_24h'
                ? 'bg-amber-50 border-amber-400 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  reminder.urgency === 'overdue'
                    ? 'bg-red-600 text-white'
                    : reminder.urgency === 'today' || reminder.urgency === 'tomorrow_24h'
                      ? 'bg-[#f39c12] text-[#0B2241]'
                      : 'bg-[#137A4B] text-white'
                }`}
              >
                {reminder.urgency === 'overdue' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Bell className="w-5 h-5" />
                )}
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider">
                  Notifikasyon Rapèl Peman Otomatik · 100% Anndan Sit la
                </p>
                <h2 className="text-sm sm:text-base font-extrabold">{reminder.headline}</h2>
              </div>
            </div>
            {reminder.urgency === 'overdue' && (
              <span className="px-3 py-1 rounded-xl bg-red-600 text-white text-xs font-extrabold tabular-nums">
                {reminder.overdueDays} Jou Reta · +{formatGoudDecimal(reminder.penaltyGoud)} Goud
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-semibold leading-relaxed">{reminder.message}</p>
        </div>
      )}

      {/* 2. Prè Renouvèlman Rapid (Ralonj Top-Up) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 text-left">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                Sèvis Fidèl · San Refè Tès ni Nouvo Ankèt
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                🚀 Prè Renouvèlman Rapid (Ralonj Kapital / Top-Up)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Peye omwen {LOAN_TOPUP_MIN_PAID_PERCENT}% nan prè w la san okenn reta pou w debloke
                yon sipleman lajan ant 5,000 Goud ak 15,000 Goud touswit.
              </p>
            </div>
          </div>
        </div>

        {!activeSchedule ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Ou poko gen yon prè aktif ki apwouve. Touswit Administrasyon an apwouve yon prè pou ou,
            pousantaj ranbousman an ak bouton <strong>Ralonj Kapital (Top-Up)</strong> la ap parèt
            la a otomatikman.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Progress bar to 75% */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0B2241]">
                  Pwogresyon Ranbousman Prè ({activeSchedule.loan.loanReferenceCode || activeSchedule.loan.id})
                </span>
                <span
                  className={`font-extrabold tabular-nums ${
                    activeSchedule.hasLateStatus
                      ? 'text-red-600'
                      : activeSchedule.paidPercent >= LOAN_TOPUP_MIN_PAID_PERCENT
                        ? 'text-[#137A4B]'
                        : 'text-[#0B2241]'
                  }`}
                >
                  {activeSchedule.paidPercent}% Peye (Objektif Deblokaj: {LOAN_TOPUP_MIN_PAID_PERCENT}%)
                </span>
              </div>

              <div className="relative h-3.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    activeSchedule.hasLateStatus
                      ? 'bg-red-500'
                      : activeSchedule.paidPercent >= LOAN_TOPUP_MIN_PAID_PERCENT
                        ? 'bg-[#137A4B]'
                        : 'bg-[#0B2241]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(2, activeSchedule.paidPercent))}%` }}
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500 block">Deja Peye (An Vèt)</span>
                  <strong className="text-sm font-extrabold text-[#137A4B]">
                    {formatGoudDecimal(activeSchedule.paidTowardLoanGoud)} Goud
                  </strong>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500 block">Ki Rete Pou Peye</span>
                  <strong className="text-sm font-extrabold text-[#0B2241]">
                    {formatGoudDecimal(activeSchedule.remainingGoud)} Goud
                  </strong>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500 block">Disiplin Peman</span>
                  <strong
                    className={`text-sm font-extrabold ${
                      activeSchedule.hasLateStatus ? 'text-red-600' : 'text-[#137A4B]'
                    }`}
                  >
                    {activeSchedule.hasLateStatus
                      ? `Reta (${activeSchedule.maxOverdueDays} jou)`
                      : '0 Reta (Kalifye)'}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {activeSchedule.topUpEligible && !hasBlockingTopUp ? (
                  <button
                    type="button"
                    onClick={() => setFormOpen((prev) => !prev)}
                    className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-[#FACC15]" />
                    <span>Mande Ralonj Kapital (Top-Up)</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700">
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>
                      {hasBlockingTopUp
                        ? 'Ou deja gen yon demann Ralonj an kous oswa apwouve pou prè sa a.'
                        : activeSchedule.topUpBlockedReason}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {feedback && (
              <div
                className={`p-3.5 rounded-2xl border text-xs font-bold ${
                  feedback.kind === 'ok'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-red-50 border-red-300 text-red-900'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Inline Request Form when Unlocked */}
            {formOpen && activeSchedule.topUpEligible && !hasBlockingTopUp && (
              <form
                onSubmit={(e) => void handleSubmitTopUp(e)}
                className="p-4 sm:p-5 rounded-2xl border-2 border-[#137A4B] bg-emerald-50/40 space-y-4"
              >
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                    Fòmilè Demann Ralonj Kapital (5,000 – 15,000 Goud)
                  </h3>
                  <p className="text-xs text-emerald-950 font-semibold">
                    ✅ Ou deja peye {activeSchedule.paidPercent}% san okenn reta! Ou pa bezwen refè
                    Tès Evalyasyon Kredi a ni tann yon nouvo Ankèt Teren. Demann sa a ap voye
                    dirèkteman bay Direksyon Administrasyon an.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-[#0B2241]">
                    Chwazi Montan Ralonj lan (5,000 Goud rive 15,000 Goud)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_TOPUP_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setRequestedAmount(String(amt))}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border tabular-nums ${
                          parsedRequestedAmount === amt
                            ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                            : 'bg-white text-[#0B2241] border-slate-200 hover:border-[#0B2241]'
                        }`}
                      >
                        {formatGoudDecimal(amt)} G
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={LOAN_TOPUP_MIN_AMOUNT_GOUD}
                    max={LOAN_TOPUP_MAX_AMOUNT_GOUD}
                    step={500}
                    value={requestedAmount}
                    onChange={(e) => setRequestedAmount(e.target.value)}
                    className="w-full sm:w-64 h-10 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0B2241]"
                    required
                  />
                  {isRequestedAmountValid ? (
                    <p className="text-[11px] font-bold text-[#137A4B] tabular-nums">
                      Total pou remèt sou ralonj lan (+30% enterè):{' '}
                      {formatGoudDecimal(previewTopUpTotalRepay)} Goud
                    </p>
                  ) : (
                    <p className="text-[11px] font-bold text-red-600">
                      Montan an dwe ant 5,000 Goud ak 15,000 Goud.
                    </p>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-extrabold text-[#0B2241] mb-1">
                      Biwo Kote w Vle Touche Kòb la
                    </label>
                    <select
                      value={preferredBranch}
                      onChange={(e) =>
                        setPreferredBranch(e.target.value as 'Biwo Delmas 24' | 'Biwo Solino')
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                    >
                      <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                      <option value="Biwo Solino">Biwo Solino</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-[#0B2241] mb-1">
                      Nòt Kout (Opsyonèl)
                    </label>
                    <input
                      type="text"
                      maxLength={250}
                      value={clientNote}
                      onChange={(e) => setClientNote(e.target.value)}
                      placeholder="Egzanp : Pou ranfòse machandiz jodi a..."
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={submitting || isWaitingRoomActive || !isRequestedAmountValid}
                    className="h-10 px-5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] disabled:opacity-50 text-[#FACC15] text-xs font-extrabold flex items-center gap-2"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>
                      {isWaitingRoomActive
                        ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                        : submitting
                          ? 'Ap voye bay Administrasyon...'
                          : 'Soumèt Demann Ralonj lan bay Administrasyon'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="h-10 px-4 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                  >
                    Anile
                  </button>
                </div>
              </form>
            )}

            {/* Client Top-Up Request History */}
            {topUpRequests.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Swivi Demann Ralonj Kapital Mwen Yo ({topUpRequests.length})
                </h3>
                <div className="space-y-2.5">
                  {topUpRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-[#0B2241] tabular-nums">
                            +{formatGoudDecimal(req.requestedAmountGoud)} Goud
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {req.loanReferenceCode}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold ${
                            req.status === 'Remèt'
                              ? 'bg-emerald-100 text-[#137A4B] border-emerald-300'
                              : req.status === 'Apwouve'
                                ? 'bg-emerald-50 text-[#137A4B] border-emerald-300'
                                : req.status === 'Rejte'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {req.status === 'Ankou'
                            ? '⏳ Ap Tann Desizyon Administrasyon'
                            : req.status === 'Apwouve'
                              ? '✅ Apwouve — Pare nan Biwo'
                              : req.status === 'Remèt'
                                ? `💵 Lajan Remèt (${req.receiptNumber || 'Resi'})`
                                : '❌ Pa Aksepte'}
                        </span>
                      </div>

                      <p className="text-slate-600">
                        Mande le {req.createdAtLabel} · Biwo chwazi: <strong>{req.preferredBranch}</strong>
                      </p>

                      {req.status === 'Apwouve' && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-1">
                          <p className="font-extrabold flex items-center gap-1.5 text-[#137A4B]">
                            <Building2 className="w-4 h-4 shrink-0" />
                            <span>
                              Direksyon Administrasyon Apwouve Ralonj lan! Pase nan{' '}
                              {req.disbursementBranch} jou ki {req.disbursementDate} a{' '}
                              {req.disbursementTime}.
                            </span>
                          </p>
                          <p className="text-[11px]">
                            Kesye biwo a ap remèt ou kòb la epi ba ou resi ofisyèl la dirèkteman sou sit la.
                          </p>
                        </div>
                      )}

                      {req.status === 'Remèt' && (
                        <div className="p-3 rounded-xl bg-white border border-emerald-200 text-emerald-950 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                          <span>
                            Kòb Ralonj lan remèt le <strong>{req.handedOutAtLabel}</strong> · Resi:{' '}
                            <strong className="font-mono">{req.receiptNumber}</strong>
                          </span>
                        </div>
                      )}

                      {req.status === 'Rejte' && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 flex items-center gap-2">
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          <span>{req.adminNote || 'Demann sa a pa t ka aksepte kounye a.'}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Kalandriye Ranbousman Pèsonèl */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 text-left">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                📅 Kalandriye Ranbousman Pèsonèl Mwen
              </h2>
              <p className="text-xs text-slate-500">
                Dat egzak tout vèsman yo, montan ki deja peye (an vèt), ak sa ki rete pou peye.
              </p>
            </div>
          </div>

          {bundle.schedules.length > 1 && (
            <select
              value={activeSchedule?.loan.id || ''}
              onChange={(e) => setSelectedLoanId(e.target.value)}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-[#0B2241]"
            >
              {bundle.schedules.map((sch) => (
                <option key={sch.loan.id} value={sch.loan.id}>
                  {sch.loan.loanReferenceCode || sch.loan.id} ({formatGoudDecimal(sch.loan.amount)} G)
                </option>
              ))}
            </select>
          )}
        </div>

        {!activeSchedule ? (
          <p className="text-xs sm:text-sm text-slate-500">
            Ou poko gen okenn kalandriye ranbousman aktif. Kalandriye a ap kreye otomatikman touswit
            Administrasyon an apwouve prè w la.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Total Pou Remèt</p>
                <p className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  {formatGoudDecimal(activeSchedule.totalDueGoud)} G
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] font-semibold text-[#137A4B]">Deja Peye (An Vèt)</p>
                <p className="text-sm sm:text-base font-extrabold text-[#137A4B]">
                  {formatGoudDecimal(activeSchedule.paidTowardLoanGoud)} G
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Ki Rete</p>
                <p className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  {formatGoudDecimal(activeSchedule.remainingGoud)} G
                </p>
              </div>
              <div
                className={`p-3.5 rounded-2xl border ${
                  activeSchedule.totalLatePenaltyGoud > 0
                    ? 'bg-red-50 border-red-300'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <p className="text-[11px] font-semibold text-slate-500">Penalite Reta (50 G/jou)</p>
                <p
                  className={`text-sm sm:text-base font-extrabold ${
                    activeSchedule.totalLatePenaltyGoud > 0 ? 'text-red-600' : 'text-[#137A4B]'
                  }`}
                >
                  {activeSchedule.totalLatePenaltyGoud > 0
                    ? `${formatGoudDecimal(activeSchedule.totalLatePenaltyGoud)} G (${activeSchedule.maxOverdueDays} j)`
                    : '0.00 G (A Jou)'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-extrabold">Vèsman</th>
                    <th className="py-2.5 px-3 font-extrabold">Dat Egzak</th>
                    <th className="py-2.5 px-3 font-extrabold">Montan Vèsman</th>
                    <th className="py-2.5 px-3 font-extrabold text-[#137A4B]">Deja Peye</th>
                    <th className="py-2.5 px-3 font-extrabold">Ki Rete</th>
                    <th className="py-2.5 px-3 font-extrabold">Penalite ({LOAN_LATE_PENALTY_GOUD_PER_DAY}G/j)</th>
                    <th className="py-2.5 px-3 font-extrabold">Estati</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {activeSchedule.installments.map((inst) => (
                    <tr
                      key={inst.index}
                      className={
                        inst.status === 'An Reta'
                          ? 'bg-red-50/60'
                          : inst.status === 'Jodi a' || inst.status === 'Demen (24h)'
                            ? 'bg-amber-50/60'
                            : inst.status === 'Peye'
                              ? 'bg-emerald-50/35'
                              : 'bg-white'
                      }
                    >
                      <td className="py-2.5 px-3 font-extrabold text-[#0B2241]">#{inst.index}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {inst.dueDateLabel}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-[#0B2241]">
                        {formatGoudDecimal(inst.expectedAmountGoud)} G
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-[#137A4B]">
                        {formatGoudDecimal(inst.paidAmountGoud)} G
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-700">
                        {formatGoudDecimal(inst.remainingAmountGoud)} G
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {inst.overdueDays > 0 ? (
                          <span className="text-red-600">
                            {formatGoudDecimal(inst.latePenaltyGoud)} G ({inst.overdueDays} j)
                          </span>
                        ) : (
                          <span className="text-slate-400">0.00 G</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                            inst.status === 'Peye'
                              ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                              : inst.status === 'An Reta'
                                ? 'bg-red-100 text-red-700 border-red-300'
                                : inst.status === 'Jodi a' || inst.status === 'Demen (24h)'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {inst.status === 'Peye' && <CheckCircle2 className="w-3 h-3" />}
                          {inst.status === 'An Reta' && <AlertTriangle className="w-3 h-3" />}
                          {(inst.status === 'Jodi a' || inst.status === 'Demen (24h)') && (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>{inst.status}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
