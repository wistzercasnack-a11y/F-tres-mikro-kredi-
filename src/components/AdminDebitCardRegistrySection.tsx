import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CreditCard,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  deleteDebitCardByAdmin,
  fetchKanneBalancesByUserIds,
  searchDebitCardsForAdmin,
  toggleDebitCardStatusByAdmin,
  validateInitial500DepositAndActivateCardByStaff,
} from '../lib/debitCard';
import {
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatGoudDecimal,
  formatTimestampHaiti,
  isDebitCardActivated,
  type DebitCardRecord,
  type KanneSabotay,
} from '../types/fotres';

interface AdminDebitCardRegistrySectionProps {
  debitCards: DebitCardRecord[];
  kanneList: KanneSabotay[];
  onToast: (msg: string) => void;
}

export const AdminDebitCardRegistrySection: React.FC<AdminDebitCardRegistrySectionProps> = ({
  debitCards,
  kanneList,
  onToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Aktif' | 'Ap Tann Depo 500G' | 'Bloke'>('ALL');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<DebitCardRecord[] | null>(null);
  const [busyCardId, setBusyCardId] = useState<string | null>(null);
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);
  const [fetchedBalances, setFetchedBalances] = useState<Record<string, number>>({});

  // Compute live balance per userId from streamed kanneList
  const streamedBalanceMap = useMemo(() => {
    const map: Record<string, number> = {};
    kanneList.forEach((k) => {
      const prev = map[k.userId] || 0;
      map[k.userId] = Math.round((prev + Math.max(0, Number(k.currentBalance || 0))) * 100) / 100;
    });
    return map;
  }, [kanneList]);

  const activeList = searchResults !== null ? searchResults : debitCards;

  // Fetch complete kanneSabotay balances for displayed card owners so older ledgers are always exact
  useEffect(() => {
    const userIds = activeList.map((c) => c.userId);
    if (userIds.length === 0) return;
    let cancelled = false;
    void fetchKanneBalancesByUserIds(userIds).then((map) => {
      if (!cancelled) {
        setFetchedBalances((prev) => ({ ...prev, ...map }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeList]);

  const getCardBalance = (userId: string): number => {
    if (typeof fetchedBalances[userId] === 'number') {
      return Math.max(fetchedBalances[userId], streamedBalanceMap[userId] || 0);
    }
    return streamedBalanceMap[userId] || 0;
  };

  const getCardActivationState = (card: DebitCardRecord) => {
    const balance = getCardBalance(card.userId);
    const activated = isDebitCardActivated(card, balance);
    const isBlocked = card.status === 'Bloke';
    const effectiveStatus: 'Aktif' | 'Ap Tann Depo 500G' | 'Bloke' = isBlocked
      ? 'Bloke'
      : activated
        ? 'Aktif'
        : 'Ap Tann Depo 500G';
    return { balance, activated, isBlocked, effectiveStatus };
  };

  const filteredCards = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return activeList.filter((card) => {
      const balance =
        typeof fetchedBalances[card.userId] === 'number'
          ? Math.max(fetchedBalances[card.userId], streamedBalanceMap[card.userId] || 0)
          : streamedBalanceMap[card.userId] || 0;
      const effectiveStatus =
        card.status === 'Bloke'
          ? 'Bloke'
          : isDebitCardActivated(card, balance)
            ? 'Aktif'
            : 'Ap Tann Depo 500G';
      if (statusFilter !== 'ALL' && effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        (card.holderName || '').toLowerCase().includes(q) ||
        (card.phone || '').toLowerCase().includes(q) ||
        (qDigits.length >= 3 && (card.phone || '').replace(/\D/g, '').includes(qDigits)) ||
        (card.cardNumber || '').toLowerCase().includes(q) ||
        (qDigits.length >= 4 && (card.cardNumberNormalized || '').includes(qDigits)) ||
        (card.clientCode || '').toLowerCase().includes(q)
      );
    });
  }, [activeList, searchTerm, statusFilter, fetchedBalances, streamedBalanceMap]);

  const totalCardsCount = debitCards.length;
  const activeCardsCount = debitCards.filter(
    (c) => c.status !== 'Bloke' && isDebitCardActivated(c, getCardBalance(c.userId))
  ).length;
  const pending500CardsCount = debitCards.filter(
    (c) => c.status !== 'Bloke' && !isDebitCardActivated(c, getCardBalance(c.userId))
  ).length;
  const blockedCardsCount = debitCards.filter((c) => c.status === 'Bloke').length;
  const totalBalanceOnCards = debitCards.reduce(
    (sum, card) => sum + getCardBalance(card.userId),
    0
  );

  const handleSearchFirestore = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = searchTerm.trim();
    if (!clean) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const results = await searchDebitCardsForAdmin(clean);
      setSearchResults(results);
      if (results.length === 0) {
        onToast(`Okenn Kat Debi pa jwenn pou "${clean}".`);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleValidate500Deposit = async (card: DebitCardRecord) => {
    setBusyCardId(card.id);
    try {
      const userKannes = kanneList.filter((k) => k.userId === card.userId);
      const updated = await validateInitial500DepositAndActivateCardByStaff({
        card,
        kanneList: userKannes,
        staffName: 'Administrasyon Fòtres (ADMIN-01)',
        confirmedDepositGoud: getCardBalance(card.userId),
      });
      setSearchResults((prev) =>
        prev ? prev.map((c) => (c.id === card.id ? updated : c)) : null
      );
      onToast(
        `✅ Premye depo 500.00 Goud valide! Kat Debi ${card.cardNumber} pou ${card.holderName} aktive kounye a.`
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Erè pandan validasyon depo 500.00 Goud la.'
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleToggleCardStatus = async (card: DebitCardRecord) => {
    const nextStatus: 'Aktif' | 'Bloke' = card.status === 'Bloke' ? 'Aktif' : 'Bloke';
    setBusyCardId(card.id);
    try {
      await toggleDebitCardStatusByAdmin(card, nextStatus);
      // Sync local search results immediately if active
      setSearchResults((prev) =>
        prev
          ? prev.map((c) => (c.id === card.id ? { ...c, status: nextStatus } : c))
          : null
      );
      onToast(
        nextStatus === 'Bloke'
          ? `🔴 Kat Debi ${card.cardNumber} pou ${card.holderName} bloke an tan reyèl!`
          : `🟢 Kat Debi ${card.cardNumber} pou ${card.holderName} debloke epi aktive ankò!`
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Erè pandan chanjman estati Kat Debi a.'
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const handleDeleteCard = async (card: DebitCardRecord) => {
    setBusyCardId(card.id);
    try {
      await deleteDebitCardByAdmin(card);
      setSearchResults((prev) =>
        prev ? prev.filter((c) => c.id !== card.id) : null
      );
      setConfirmDeleteCardId(null);
      onToast(
        `🗑️ Kat Debi ${card.cardNumber} pou ${card.holderName} ki pa an fonksyon ankò a efase nèt.`
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Erè pandan efasman Kat Debi a.'
      );
    } finally {
      setBusyCardId(null);
    }
  };

  const formatCreatedAtLabel = (createdAt: unknown): string => {
    const info = formatTimestampHaiti(createdAt);
    if (!info) return 'Poko gen dat';
    return `${info.dateLabel} · ${info.timeLabel}`;
  };

  return (
    <section
      aria-label="Rejis Kat Debi Kliyan yo"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 no-print"
    >
      {/* Header & Security Guarantee */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#10b981]">
              Kontwòl Direksyon · An Tan Reyèl
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
              💳 REJIS KAT DEBI KLIYAN YO
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Chak kat debi parèt isit la ak <strong>dat egzak li te fèt la</strong>. Administrasyon an oswa ajan biwo a ka bloke, debloke, oswa <strong>efase kat ki pa an fonksyon ankò</strong>.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl bg-[#0B2241] px-3.5 py-2 text-xs font-bold text-[#FACC15] shrink-0 self-start lg:self-auto">
          <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0" />
          <span>Kòd PIN 4 chif kliyan yo rete kripte &amp; kache (SHA-256)</span>
        </div>
      </div>

      {/* 500.00 Goud Activation Condition Banner */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
        <span>🔒 Règ Aktivasyon Kat Debi : {DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}</span>
        <span className="rounded-xl bg-amber-200/80 px-2.5 py-1 text-[11px] font-extrabold text-[#0b3c5d]">
          Minimòm Obligatwa : {formatGoudDecimal(DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD)} Goud (Rete sou balans kat la)
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-[11px] font-bold text-slate-500">Total Kat Kreye</p>
          <p className="text-xl font-extrabold text-[#0b3c5d] tabular-nums mt-0.5">
            {totalCardsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <p className="text-[11px] font-bold text-[#10b981]">Kat 🟢 Aktif</p>
          <p className="text-xl font-extrabold text-[#10b981] tabular-nums mt-0.5">
            {activeCardsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5">
          <p className="text-[11px] font-bold text-amber-800">🟠 Ap Tann 500G</p>
          <p className="text-xl font-extrabold text-amber-700 tabular-nums mt-0.5">
            {pending500CardsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5">
          <p className="text-[11px] font-bold text-[#dc2626]">Kat 🔴 Bloke</p>
          <p className="text-xl font-extrabold text-[#dc2626] tabular-nums mt-0.5">
            {blockedCardsCount}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#f39c12]/30 bg-[#0b3c5d] text-white p-3.5">
          <p className="text-[11px] font-bold text-slate-300">Balans Total sou Kat yo</p>
          <p className="text-lg sm:text-xl font-extrabold text-[#f39c12] tabular-nums mt-0.5">
            {formatGoudDecimal(totalBalanceOnCards)} G
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={(e) => void handleSearchFirestore(e)} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim()) setSearchResults(null);
              }}
              placeholder="Chèche pa Non, Telefòn, Kòd FMK-..., oswa Nimewo Kat (16 chif oswa 4 dènye chif)..."
              className="w-full h-10 pl-10 pr-8 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:border-[#0b3c5d]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSearchResults(null);
                }}
                aria-label="Efase rechèch"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Chèche</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Tout' },
              { id: 'Aktif', label: '🟢 Aktif' },
              { id: 'Ap Tann Depo 500G', label: '🟠 Ap Tann 500G' },
              { id: 'Bloke', label: '🔴 Bloke' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`h-9 px-3 rounded-xl border text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === f.id
                  ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-left space-y-1.5">
          <CreditCard className="w-8 h-8 text-slate-400" />
          <p className="text-sm font-extrabold text-[#0b3c5d]">
            Poko gen okenn Kat Debi nan kategori sa a
          </p>
          <p className="text-xs text-slate-500">
            Depi yon kliyan ouvri espas Kat Debi li oswa li enskri nan biwo a, kat 16 chif li a ap
            parèt isit la otomatikman.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0b3c5d] text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4 font-extrabold">Non Kliyan</th>
                  <th className="py-3 px-4 font-extrabold">Telefòn</th>
                  <th className="py-3 px-4 font-extrabold">Nimewo Kat (16 Chif)</th>
                  <th className="py-3 px-4 font-extrabold">Balans Aktyèl sou Kat la</th>
                  <th className="py-3 px-4 font-extrabold">Dat Kat la te Fèt la</th>
                  <th className="py-3 px-4 font-extrabold">Estati Kat la</th>
                  <th className="py-3 px-4 font-extrabold text-right">
                    🔒 Bloke / 🗑️ Efase Kat la
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredCards.map((card) => {
                  const { balance, effectiveStatus, isBlocked } = getCardActivationState(card);
                  const isBusy = busyCardId === card.id;
                  const isActive = effectiveStatus === 'Aktif';
                  const isPending500 = effectiveStatus === 'Ap Tann Depo 500G';

                  return (
                    <tr
                      key={card.id}
                      className={`transition-colors ${
                        isActive
                          ? 'bg-white hover:bg-slate-50/80'
                          : isPending500
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'bg-red-50/40 hover:bg-red-50/70'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-extrabold text-[#0b3c5d]">{card.holderName}</p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono font-bold text-[#137A4B]">
                            {card.clientCode}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Lock className="w-3 h-3 text-[#f39c12]" />
                            {card.hasPin ? 'PIN Kripte ••••' : 'PIN Poko Kreye'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-700 tabular-nums whitespace-nowrap">
                        {card.phone || 'Pa bay'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-block font-mono text-xs sm:text-sm font-extrabold text-[#0b3c5d] bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1 tabular-nums whitespace-nowrap">
                          {card.cardNumber}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-extrabold text-sm text-[#10b981] tabular-nums">
                          {formatGoudDecimal(balance)} Goud
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-bold text-[#0b3c5d]">
                          <Calendar className="w-3.5 h-3.5 text-[#f39c12] shrink-0" />
                          <span>{formatCreatedAtLabel(card.createdAt)}</span>
                        </div>
                        {card.lastTxnAtLabel && (
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            Dènye tranzaksyon : {card.lastTxnAtLabel}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold border ${
                            isActive
                              ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                              : isPending500
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'bg-red-50 text-[#dc2626] border-red-200'
                          }`}
                        >
                          {isActive
                            ? '🟢 Aktif (500G+)'
                            : isPending500
                              ? '🟠 Ap Tann Depo 500G'
                              : '🔴 Pa an fonksyon (Bloke)'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {isPending500 && balance >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleValidate500Deposit(card)}
                              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-extrabold bg-[#10b981] hover:bg-emerald-600 text-white shadow-xs disabled:opacity-60"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Valide Depo 500G</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleCardStatus(card)}
                            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-extrabold transition-colors shadow-xs disabled:opacity-60 ${
                              !isBlocked
                                ? 'bg-[#f39c12] hover:bg-amber-500 text-[#0b3c5d]'
                                : 'bg-[#10b981] hover:bg-emerald-600 text-white'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : !isBlocked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                            <span>{!isBlocked ? 'Bloke' : 'Debloke'}</span>
                          </button>

                          {confirmDeleteCardId === card.id ? (
                            <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-1.5 py-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteCard(card)}
                                className="h-7 px-2.5 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                              >
                                {isBusy ? 'Ap efase...' : 'Konfime Efase'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteCardId(null)}
                                className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteCardId(card.id)}
                              title="Efase kat debi sa a si l pa an fonksyon ankò"
                              className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-xs font-extrabold transition-colors disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Efase</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="md:hidden space-y-3">
            {filteredCards.map((card) => {
              const { balance, effectiveStatus, isBlocked } = getCardActivationState(card);
              const isBusy = busyCardId === card.id;
              const isActive = effectiveStatus === 'Aktif';
              const isPending500 = effectiveStatus === 'Ap Tann Depo 500G';

              return (
                <div
                  key={card.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    isActive
                      ? 'border-slate-200 bg-slate-50/70'
                      : isPending500
                        ? 'border-amber-300 bg-amber-50/40'
                        : 'border-red-200 bg-red-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-[#0b3c5d]">{card.holderName}</p>
                      <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                        {card.phone || 'Pa bay telefòn'} ·{' '}
                        <span className="font-mono font-bold text-[#137A4B]">
                          {card.clientCode}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border shrink-0 ${
                        isActive
                          ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                          : isPending500
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-red-50 text-[#dc2626] border-red-200'
                      }`}
                    >
                      {isActive ? '🟢 Aktif' : isPending500 ? '🟠 Ap Tann 500G' : '🔴 Bloke'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Nimewo Kat (16 Chif):</span>
                      <span className="font-mono font-extrabold text-[#0b3c5d] tabular-nums">
                        {card.cardNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Balans Aktyèl sou Kat la:</span>
                      <span className="font-extrabold text-[#10b981] tabular-nums">
                        {formatGoudDecimal(balance)} Goud
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Dat Kat la te Fèt la:</span>
                      <span className="font-bold text-[#0b3c5d] tabular-nums">
                        {formatCreatedAtLabel(card.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Sekirite PIN 4 Chif:</span>
                      <span className="font-bold text-slate-600 inline-flex items-center gap-1">
                        <Lock className="w-3 h-3 text-[#f39c12]" />
                        {card.hasPin ? 'Kripte & Kache ••••' : 'Poko Kreye'}
                      </span>
                    </div>
                  </div>

                  {isPending500 && balance >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleValidate500Deposit(card)}
                      className="w-full h-10 rounded-xl bg-[#10b981] hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>✅ Valide Depo 500G &amp; Aktive Kat la</span>
                    </button>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleCardStatus(card)}
                      className={`w-full h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                        !isBlocked
                          ? 'bg-[#f39c12] hover:bg-amber-500 text-[#0b3c5d]'
                          : 'bg-[#10b981] hover:bg-emerald-600 text-white'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : !isBlocked ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Unlock className="w-4 h-4" />
                      )}
                      <span>{!isBlocked ? '🔒 Bloke Kat la' : '🔓 Debloke Kat la'}</span>
                    </button>

                    {confirmDeleteCardId === card.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteCard(card)}
                          className="flex-1 h-10 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-60"
                        >
                          {isBusy ? 'Ap efase...' : '✅ Konfime Efase'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteCardId(null)}
                          className="h-10 px-3 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold"
                        >
                          Anile
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteCardId(card.id)}
                        className="w-full h-10 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>🗑️ Efase Kat ki Pa an Fonksyon</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
