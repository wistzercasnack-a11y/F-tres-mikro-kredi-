import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Search, ShieldCheck, Trophy } from 'lucide-react';
import { confirmJackpotWinnerPayoutAtomic } from '../lib/fotresGames';
import {
  EMPTY_JACKPOT_STATE,
  formatGoud,
  JACKPOT_LEVELS,
  type CaissesCounters,
  type GameGiftClaim,
  type GameStats,
  type JackpotCycleEntry,
  type JackpotState,
  type JackpotWinnerRecord,
} from '../types/fotres';

interface AdminGameGiftsPanelProps {
  claims?: GameGiftClaim[];
  caissesCounters?: CaissesCounters;
  gameStats?: GameStats;
  adminName?: string;
  jackpotState?: JackpotState;
  jackpotWinners?: JackpotWinnerRecord[];
  jackpotCycleEntries?: JackpotCycleEntry[];
}

export const AdminGameGiftsPanel: React.FC<AdminGameGiftsPanelProps> = ({
  jackpotState = EMPTY_JACKPOT_STATE,
  jackpotWinners = [],
  jackpotCycleEntries = [],
}) => {
  const [statusFilter, setStatusFilter] = useState<'Tout' | 'Tann Pèman Biwo' | 'Peye'>('Tout');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const pendingCount = useMemo(
    () => jackpotWinners.filter((w) => w.payoutStatus === 'Tann Pèman Biwo').length,
    [jackpotWinners]
  );

  const paidCount = useMemo(
    () => jackpotWinners.filter((w) => w.payoutStatus === 'Peye').length,
    [jackpotWinners]
  );

  const uniqueCycleClientsCount = useMemo(() => {
    const ids = new Set(
      jackpotCycleEntries
        .filter((e) => Number(e.cycleNumber || 1) === Number(jackpotState.cycleNumber || 1))
        .map((e) => e.userId)
        .filter(Boolean)
    );
    return ids.size;
  }, [jackpotCycleEntries, jackpotState.cycleNumber]);

  const filteredWinners = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return jackpotWinners.filter((w) => {
      if (statusFilter !== 'Tout' && w.payoutStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.clientCode.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q) ||
        w.tier.toLowerCase().includes(q) ||
        w.sourceService.toLowerCase().includes(q)
      );
    });
  }, [jackpotWinners, statusFilter, searchTerm]);

  const handleConfirmPayout = async (winner: JackpotWinnerRecord) => {
    if (busyId) return;
    setBusyId(winner.id);
    setFeedback(null);
    try {
      await confirmJackpotWinnerPayoutAtomic({ winnerId: winner.id });
      setFeedback({
        type: 'ok',
        text: `✅ Ganyan JACKPOT ${winner.tier} (${winner.fullName} · ${formatGoud(winner.prizeGoud)} G) valide & make Peye.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Pa t kapab valide pèman ganyan Jackpot sa a.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-label="Sistèm Jackpot Fòtres (3 Nivo)"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#137A4B]">
              Sistèm Jackpot Fòtres · Kontwòl Tiraj Otomatik
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              🏆 Sistèm Jackpot Fòtres (3 Nivo)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Chak fwa tiraj la deklanche otomatikman, 3 kliyan chwazi sou platfòm nan genyen
              JACKPOT MAX (10,000 G), JACKPOT SILVER (5,000 G) ak JACKPOT BRONZE (2,000 G).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold tabular-nums">
            {pendingCount} Ap Tann Pèman Biwo
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#137A4B] text-xs font-extrabold tabular-nums">
            {paidCount} Peye
          </span>
        </div>
      </div>

      {/* Live Kagnot & Cycle Summary (Never reveals internal threshold) */}
      <div className="grid sm:grid-cols-3 gap-3 text-left">
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Kagnot Aktyèl Jackpot la (Sik #{jackpotState.cycleNumber})
          </p>
          <p className="text-lg font-extrabold text-[#0B2241] tabular-nums">
            {formatGoud(jackpotState.cyclePoolGoud)} G
          </p>
          <p className="text-[11px] text-slate-500">
            {uniqueCycleClientsCount} kliyan kalifye nan sik aktyèl la
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Tiraj Konplete
          </p>
          <p className="text-lg font-extrabold text-[#B45309] tabular-nums">
            {jackpotState.totalCyclesCompleted} Tiraj
          </p>
          <p className="text-[11px] text-slate-500">
            {jackpotState.lastDrawAtLabel
              ? `Dènye tiraj: ${jackpotState.lastDrawAtLabel}`
              : 'Ap akimile pou pwochen tiraj la'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#137A4B] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>3 Nivo Prim Ofisyèl</span>
          </p>
          <p className="text-xs font-extrabold text-[#0B2241] tabular-nums leading-relaxed">
            MAX: 10,000 G · SILVER: 5,000 G · BRONZE: 2,000 G
          </p>
        </div>
      </div>

      {/* 3 Tiers Overview */}
      <div className="grid sm:grid-cols-3 gap-3 text-left">
        {JACKPOT_LEVELS.map((lvl) => (
          <div
            key={lvl.tier}
            className={`p-3.5 rounded-2xl border space-y-1 ${
              lvl.tier === 'MAX'
                ? 'bg-amber-50 border-amber-300'
                : lvl.tier === 'SILVER'
                  ? 'bg-slate-50 border-slate-300'
                  : 'bg-orange-50/70 border-orange-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B2241]">
                {lvl.rankLabel} · {lvl.title}
              </span>
              <Award className="w-4 h-4 text-[#B45309] shrink-0" />
            </div>
            <p className="text-lg font-extrabold text-[#137A4B] tabular-nums">
              {formatGoud(lvl.prizeGoud)} Goud
            </p>
          </div>
        ))}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold text-left ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Chèche non ganyan, kòd FMK-..., telefòn oswa nivo..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['Tout', 'Tann Pèman Biwo', 'Peye'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 px-3 rounded-xl text-xs font-bold border transition-colors ${
                statusFilter === st
                  ? 'bg-[#0B2241] text-white border-[#0B2241]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Winners List */}
      {filteredWinners.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-left text-sm text-slate-600">
          Poko gen ganyan Jackpot nan kategori sa a. Lè tiraj otomatik la fèt, 3 ganyan yo (MAX,
          SILVER, BRONZE) ap parèt isit la imedyatman.
        </div>
      ) : (
        <div className="space-y-3 text-left">
          {filteredWinners.map((winner) => {
            const isPending = winner.payoutStatus === 'Tann Pèman Biwo';
            const isBusy = busyId === winner.id;
            return (
              <div
                key={winner.id}
                className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-left"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-extrabold">
                        JACKPOT {winner.tier} · {formatGoud(winner.prizeGoud)} G
                      </span>
                      <span className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                        {winner.fullName}
                      </span>
                      <span className="text-xs font-bold text-slate-500 tabular-nums">
                        {winner.clientCode} · {winner.phone || 'San telefòn'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Sik #{winner.cycleNumber} · Sèvis: <strong>{winner.sourceService}</strong> ·
                      Dat Tiraj: {winner.drawnAtLabel}
                    </p>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-extrabold self-start sm:self-auto shrink-0 ${
                      winner.payoutStatus === 'Peye'
                        ? 'bg-emerald-100 text-[#137A4B]'
                        : 'bg-amber-100 text-[#B45309]'
                    }`}
                  >
                    {winner.payoutStatus === 'Peye' ? '✅ Peye' : '⏳ Tann Pèman Biwo'}
                  </span>
                </div>

                {isPending ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <p className="text-xs text-slate-600">
                      Lè ganyan an vin touche nan biwo a, klike sou bouton an pou make pèman an
                      konfime.
                    </p>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleConfirmPayout(winner)}
                      className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isBusy ? 'Ap valide...' : 'Valide & Peye Ganyan an'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    Peye pa <strong className="text-[#0B2241]">{winner.paidByAdmin || 'Direksyon Administrasyon'}</strong>
                    {winner.paidAtLabel ? ` · ${winner.paidAtLabel}` : ''}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
