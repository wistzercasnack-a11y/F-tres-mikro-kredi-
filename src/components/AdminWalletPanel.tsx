import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  CreditCard,
  Database,
  Landmark,
  LayoutGrid,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buildDynamicCashFlowEvents, computeDynamicSlotLedger } from '../lib/dynamicCaisse';
import { clearWalletCacheAndStaleSessions } from '../lib/sessionRecovery';
import {
  EMPTY_CAISSES_COUNTERS,
  formatGoud,
  formatGoudDecimal,
  getHaitiTimeInfo,
  type BlockedSavingsReservation,
  type CaissesCounters,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DigitalReceipt,
  type InsuranceClaim,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type OfficeExpense,
  type PartnerBusiness,
  type TournamentRegistration,
} from '../types/fotres';

export type AdminWalletTargetSection =
  | 'overview'
  | 'audit'
  | 'repayment_calendar'
  | 'debit_cards'
  | 'scalable'
  | 'loans'
  | 'savings';

interface AdminWalletPanelProps {
  caissesCounters?: CaissesCounters;
  loanApplications: LoanApplication[];
  tournamentRegistrations: TournamentRegistration[];
  loanPayments: LoanPayment[];
  insuranceClaims: InsuranceClaim[];
  blockedSavings: BlockedSavingsReservation[];
  digitalReceipts?: DigitalReceipt[];
  debitTransactions?: DebitCardTransaction[];
  officeExpenses?: OfficeExpense[];
  partnerBusinesses?: PartnerBusiness[];
  debitCards?: DebitCardRecord[];
  loanTopUpRequests?: LoanTopUpRequest[];
  onOpenAdminSection: (section: AdminWalletTargetSection) => void;
  onRefreshSession?: () => void;
}

export const AdminWalletPanel: React.FC<AdminWalletPanelProps> = ({
  caissesCounters = EMPTY_CAISSES_COUNTERS,
  loanApplications,
  tournamentRegistrations,
  loanPayments,
  insuranceClaims,
  blockedSavings,
  digitalReceipts = [],
  debitTransactions = [],
  officeExpenses = [],
  partnerBusinesses = [],
  debitCards = [],
  loanTopUpRequests = [],
  onOpenAdminSection,
  onRefreshSession,
}) => {
  const { user, isAdmin } = useAuth();
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [cleaningCache, setCleaningCache] = useState(false);

  const haitiNow = getHaitiTimeInfo();

  const dynamicLedger = useMemo(() => {
    const events = buildDynamicCashFlowEvents({
      loanApplications,
      tournamentRegistrations,
      loanPayments,
      insuranceClaims,
      blockedSavings,
      digitalReceipts,
      debitTransactions,
      officeExpenses,
      partnerBusinesses,
    });
    return computeDynamicSlotLedger(events, haitiNow.dateKey, haitiNow.periodSlot);
  }, [
    loanApplications,
    tournamentRegistrations,
    loanPayments,
    insuranceClaims,
    blockedSavings,
    digitalReceipts,
    debitTransactions,
    officeExpenses,
    partnerBusinesses,
    haitiNow.dateKey,
    haitiNow.periodSlot,
  ]);

  const depoBalance = Math.max(
    0,
    Number(dynamicLedger.cumulativeDepoBalance || caissesCounters.caisseEpayTournoiTotalGoud || 0)
  );
  const opsBalance = Number(
    dynamicLedger.cumulativeOperasyonBalance || caissesCounters.caissePreTotalGoud || 0
  );
  const officeExpectedBalance = Number(dynamicLedger.expectedOfficeBalance || 0);
  const pendingTopUps = loanTopUpRequests.filter((r) => r.status === 'Ankou').length;
  const pendingLoans = loanApplications.filter((a) => a.status === 'Ankou').length;
  const activeLoansCount = loanApplications.filter((a) => a.status === 'Apwouve').length;
  const activeDebitCardsCount = debitCards.filter((c) => c.status === 'Aktif').length;

  const handleClearCache = async () => {
    setCleaningCache(true);
    setCacheNotice(null);
    try {
      const removed = await clearWalletCacheAndStaleSessions({ clearAgentState: false });
      onRefreshSession?.();
      setCacheNotice(
        `✅ Memwa ak ansyen sesyon ki te bloke yo netwaye pwòp (${removed} eleman). Bous Administrasyon an ajou.`
      );
    } finally {
      setCleaningCache(false);
    }
  };

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 text-left">
      <div className="rounded-3xl bg-gradient-to-br from-[#0B2241] via-[#102c54] to-[#0b3c5d] text-white p-6 shadow-md border border-[#FACC15]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 text-left">
          <div className="w-12 h-12 rounded-2xl bg-[#FACC15] text-[#0B2241] flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FACC15]">
              Trezòri Direksyon Jeneral · Aksè Dirèk Otorize
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Bous Administrasyon Fòtres Mikro Kredi
            </h1>
            <p className="text-xs text-slate-200 mt-0.5">
              Konekte kòm Administratè ({user?.email || 'Direksyon Jeneral'}) · {haitiNow.dateLabel} ·{' '}
              {haitiNow.periodSlot}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={cleaningCache}
            onClick={() => void handleClearCache()}
            className="h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cleaningCache ? 'animate-spin' : ''}`} />
            <span>{cleaningCache ? 'Ap Netwaye...' : 'Netwaye Cache & Rafrechi'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAdminSection('overview')}
            className="h-10 px-4 rounded-xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Retounen nan Espas Admin</span>
          </button>
        </div>
      </div>

      {cacheNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#137A4B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{cacheNotice}</span>
        </div>
      )}

      {/* 3 Primary Treasury Balances */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border-2 border-emerald-200 p-5 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
              Kès 1 · Depo Kliyan
            </span>
            <PiggyBank className="w-4 h-4 text-[#137A4B]" />
          </div>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
            {formatGoudDecimal(depoBalance)} G
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Kanè Sabotay, Epay Bloke ak depo kliyan yo ki an sekirite nan biwo a.
          </p>
        </div>

        <div className="rounded-3xl bg-white border-2 border-[#0B2241]/20 p-5 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
              Kès 2 · Operasyon &amp; Pwofi
            </span>
            <TrendingUp className="w-4 h-4 text-[#0B2241]" />
          </div>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
            {formatGoudDecimal(opsBalance)} G
          </p>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Frè enskripsyon, ranbousman prè ak antre operasyonèl nèt biwo a.
          </p>
        </div>

        <div className="rounded-3xl bg-[#0B2241] text-white p-5 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
              Balans Reyèl Biwo 8h
            </span>
            <Landmark className="w-4 h-4 text-[#FACC15]" />
          </div>
          <p className="text-2xl font-extrabold text-[#FACC15] tabular-nums">
            {formatGoudDecimal(officeExpectedBalance)} G
          </p>
          <p className="text-[11px] text-slate-200 leading-relaxed">
            Antre jodi a: +{formatGoud(dynamicLedger.totalInflows)} G · Sòti: -
            {formatGoud(dynamicLedger.totalOutflows)} G
          </p>
        </div>
      </div>

      {/* Live Operational Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold text-slate-500">Prè Ankou (Ap Tann)</p>
          <p className="text-xl font-extrabold text-amber-600 tabular-nums mt-0.5">{pendingLoans}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold text-slate-500">Prè Apwouve Aktif</p>
          <p className="text-xl font-extrabold text-[#137A4B] tabular-nums mt-0.5">
            {Math.max(activeLoansCount, caissesCounters.approvedLoansCount)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold text-slate-500">Demann Ralonj (75%)</p>
          <p className="text-xl font-extrabold text-[#0B2241] tabular-nums mt-0.5">
            {pendingTopUps}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold text-slate-500">Kat Debi Aktif</p>
          <p className="text-xl font-extrabold text-[#0b3c5d] tabular-nums mt-0.5">
            {activeDebitCardsCount}
          </p>
        </div>
      </div>

      {/* Quick Actions directly inside Espas Admin */}
      <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#137A4B]" />
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
            Aksè Rapid Operasyon Trezòri Administrasyon an
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onOpenAdminSection('audit')}
            className="text-left rounded-2xl border border-slate-200 hover:border-[#0B2241] bg-slate-50/70 hover:bg-white p-4 space-y-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
            <p className="text-xs font-extrabold text-[#0B2241]">
              Kontwòl Jounalye, Resi 8h &amp; Sovgad Sekirize
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#137A4B]">
              <span>Ouvri Kès 8h</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdminSection('repayment_calendar')}
            className="text-left rounded-2xl border border-slate-200 hover:border-[#137A4B] bg-slate-50/70 hover:bg-white p-4 space-y-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#137A4B] flex items-center justify-center">
              <CalendarCheck2 className="w-4 h-4" />
            </div>
            <p className="text-xs font-extrabold text-[#0B2241]">
              Suivi Kalandriye &amp; Demann Ralonj ({pendingTopUps})
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#137A4B]">
              <span>Apwouve / Jere</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdminSection('debit_cards')}
            className="text-left rounded-2xl border border-slate-200 hover:border-[#0b3c5d] bg-slate-50/70 hover:bg-white p-4 space-y-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <p className="text-xs font-extrabold text-[#0B2241]">
              Rejis Kat Debi Fòtres ({debitCards.length})
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#137A4B]">
              <span>Ouvri Kat Debi</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdminSection('scalable')}
            className="text-left rounded-2xl border border-slate-200 hover:border-[#137A4B] bg-slate-50/70 hover:bg-white p-4 space-y-2 transition-all"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#137A4B] flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <p className="text-xs font-extrabold text-[#0B2241]">
              Rechèch Rapid &amp; Kès 100% Dinamik
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#137A4B]">
              <span>Chèche Dosye</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </button>
        </div>
      </section>
    </div>
  );
};
