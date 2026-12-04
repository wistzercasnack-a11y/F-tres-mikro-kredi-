import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Gift,
  Loader2,
  Lock,
  Receipt,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  deleteJenYoAnvanByAdminAtomic,
  enrollJenYoAnvanByAgentAtomic,
  validateAndPayJenYoAnvanBonusAtomic,
} from '../lib/jenYoAnvan';
import {
  formatGoudDecimal,
  JEN_YO_ANVAN_BONUS_GOUD,
  JEN_YO_ANVAN_MAX_SEATS,
  JEN_YO_ANVAN_MIN_DEPOSIT_GOUD,
  ZONES,
  type DigitalReceipt,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type UserProfile,
} from '../types/fotres';
import { DigitalReceiptModal } from './DigitalReceiptModal';

interface JenYoAnvanManagerPanelProps {
  mode: 'agent' | 'admin';
  entries: JenYoAnvanEntry[];
  registeredCount: number;
  kanneList: KanneSabotay[];
  digitalReceipts?: DigitalReceipt[];
  agentName: string;
  agentCode: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  selectedClient?: UserProfile | null;
  onSelectYouthForDeposit?: (entry: JenYoAnvanEntry) => void;
}

export const JenYoAnvanManagerPanel: React.FC<JenYoAnvanManagerPanelProps> = ({
  mode,
  entries,
  registeredCount,
  kanneList,
  digitalReceipts = [],
  agentName,
  agentCode,
  branch,
  selectedClient = null,
  onSelectYouthForDeposit,
}) => {
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('21');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [zone, setZone] = useState<string>(ZONES[1]);
  const [enrolling, setEnrolling] = useState(false);

  const [payoutMethods, setPayoutMethods] = useState<
    Record<string, 'Kach nan Biwo' | 'Kat Debi Fòtres'>
  >({});
  const [payingId, setPayingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<DigitalReceipt | null>(null);

  const effectiveCount = Math.max(registeredCount, entries.length);
  const remainingSeats = Math.max(0, JEN_YO_ANVAN_MAX_SEATS - effectiveCount);
  const isFull = remainingSeats <= 0;

  const kanneMap = useMemo(() => {
    const byId = new Map<string, KanneSabotay>();
    const byUser = new Map<string, KanneSabotay>();
    for (const k of kanneList) {
      byId.set(k.id, k);
      if (!byUser.has(k.userId) || k.status !== 'Retire') {
        byUser.set(k.userId, k);
      }
    }
    return { byId, byUser };
  }, [kanneList]);

  const handleAgentEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);
    if (isFull) {
      setError('Tout 20 plas yo fin pran!');
      return;
    }
    setEnrolling(true);
    try {
      const matchedKanne = selectedClient
        ? kanneList.find((k) => k.userId === selectedClient.uid && k.status !== 'Retire') || null
        : null;
      const res = await enrollJenYoAnvanByAgentAtomic({
        fullName,
        age: Number(age),
        whatsappPhone,
        zone,
        agentName,
        agentCode,
        existingClient: selectedClient,
        existingKanne: matchedKanne,
      });
      setFullName('');
      setWhatsappPhone('');
      setToast(
        `✅ Jèn "${res.entry.fullName}" (${res.entry.clientCode}) enskri nan « JÈN YO ANVAN » ak Ti Kanè Sabotay lye!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan enskripsyon jèn nan.');
    } finally {
      setEnrolling(false);
    }
  };

  const handlePayBonus = async (entry: JenYoAnvanEntry) => {
    setError(null);
    setToast(null);
    const method = payoutMethods[entry.id] || 'Kach nan Biwo';
    setPayingId(entry.id);
    try {
      const receipt = await validateAndPayJenYoAnvanBonusAtomic({
        entry,
        method,
        agentName,
        agentCode,
        branch,
      });
      setActiveReceipt(receipt);
      setToast(
        `🎉 Bonus 1,000.00 Goud valide & remèt (${method}) pou ${entry.fullName}! Resi ${receipt.receiptNumber} prè pou WhatsApp.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan remèt bonus la.');
    } finally {
      setPayingId(null);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    setDeletingId(entryId);
    setError(null);
    try {
      await deleteJenYoAnvanByAdminAtomic(entryId);
      setConfirmDeleteId(null);
      setToast('🗑️ Enskripsyon JÈN YO ANVAN sa a efase epi plas la libere.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan efasman dosye a.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewReceipt = (entry: JenYoAnvanEntry) => {
    const matched = digitalReceipts.find(
      (r) =>
        (entry.bonusReceiptNumber && r.receiptNumber === entry.bonusReceiptNumber) ||
        (r.userId === entry.userId && r.operationType === 'Bonus JÈN YO ANVAN 1,000G')
    );
    if (matched) {
      setActiveReceipt(matched);
      return;
    }
    setActiveReceipt({
      id: `rcpt_${entry.id}`,
      receiptNumber: entry.bonusReceiptNumber || '#RES-JYA1000',
      userId: entry.userId,
      clientCode: entry.clientCode,
      clientName: entry.fullName,
      clientPhone: entry.whatsappPhone,
      operationType: 'Bonus JÈN YO ANVAN 1,000G',
      amount: JEN_YO_ANVAN_BONUS_GOUD,
      newBalance: entry.kanneBalanceSnapshot,
      loyaltyPoints: 0,
      agentName: entry.bonusPaidByAgentName || agentName,
      agentCode: entry.bonusPaidByAgentCode || agentCode,
      branch,
      dateLabel: entry.bonusPaidAtLabel?.split('·')[0]?.trim() || 'Jodi a',
      timeLabel: entry.bonusPaidAtLabel?.split('·')[1]?.trim() || '',
      notes: `Pwogram JÈN YO ANVAN : Bonus 1,000.00 Goud remèt (${entry.bonusMethod || 'Kach nan Biwo'}).`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0b3c5d] to-[#065F46] text-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f39c12] text-[#0B2241] text-[11px] font-black uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pwogram Espesyal · 20 Plas Sèlman</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold">
            🌟 JÈN YO ANVAN — Swivi 20 Jèn &amp; Bonus 1,000.00 Goud
          </h3>
          <p className="text-xs text-slate-200">
            Depi balans Ti Kanè Sabotay jèn nan depase <strong>2,000.00 Goud</strong>, bouton vèt{' '}
            <strong>« Valide &amp; Remèt 1,000.00 Goud Bonus la »</strong> aktive otomatikman.
          </p>
        </div>

        <div className="rounded-2xl bg-black/25 border border-[#f39c12]/60 px-4 py-3 text-right tabular-nums">
          <span className="block text-[11px] font-bold text-amber-200 uppercase">
            Plas Disponib An Dirèk
          </span>
          <strong className={`text-lg font-black ${isFull ? 'text-red-300' : 'text-[#FACC15]'}`}>
            {remainingSeats} / {JEN_YO_ANVAN_MAX_SEATS} Plas Sèlman
          </strong>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#137A4B]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#dc2626]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Office Enrollment Form inside Guichet Agent (and Admin) */}
      <form
        onSubmit={(e) => void handleAgentEnroll(e)}
        className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#0b3c5d] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#f39c12]" />
              <span>
                Enskri yon Jèn nan Biwo a ({mode === 'agent' ? `Gichè ${agentCode}` : 'Administrasyon'})
              </span>
            </h4>
            <p className="text-xs text-slate-600">
              {selectedClient
                ? `Kliyan seleksyone: ${selectedClient.displayName} (${selectedClient.phone}) — oswa tape nouvo jèn anba a.`
                : 'Kreye dosye jèn nan ak Ti Kanè Sabotay li an menm tan (senkronize an dirèk).'}
            </p>
          </div>
          {selectedClient && (
            <button
              type="button"
              onClick={() => {
                setFullName(selectedClient.displayName);
                setWhatsappPhone(selectedClient.phone);
                setZone(selectedClient.zone || ZONES[1]);
              }}
              className="h-8 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#137A4B] text-xs font-extrabold"
            >
              Ranpli ak {selectedClient.displayName}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Non konplè *</label>
            <input
              type="text"
              required
              disabled={isFull}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Egz: Widline Jean"
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Laj (12 – 45) *</label>
            <input
              type="number"
              required
              min={12}
              max={45}
              disabled={isFull}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Telefòn WhatsApp *
            </label>
            <input
              type="tel"
              required
              disabled={isFull}
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="Egz: 3712-3456"
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Zòn *</label>
            <select
              disabled={isFull}
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold disabled:bg-slate-100"
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          {isFull ? (
            <button
              type="button"
              disabled
              className="h-11 px-5 rounded-xl bg-red-100 border border-red-200 text-red-700 text-xs font-extrabold inline-flex items-center gap-2 cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              <span>Tout 20 plas yo fin pran!</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={enrolling}
              className="h-11 px-5 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs disabled:opacity-60"
            >
              {enrolling ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              <span>
                {enrolling ? 'Ap Enskri...' : '➕ Enskri Jèn nan & Lye Ti Kanè Sabotay'}
              </span>
            </button>
          )}
        </div>
      </form>

      {/* Roster of 20 Enrolled Youth */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h4 className="text-sm sm:text-base font-extrabold text-[#0b3c5d] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#137A4B]" />
            <span>
              Lis Jèn ki Enskri nan « JÈN YO ANVAN » ({entries.length} / {JEN_YO_ANVAN_MAX_SEATS})
            </span>
          </h4>
          <span className="text-xs font-bold text-slate-500">
            Kondisyon Bonus : Balans Ti Kanè &gt; 2,000.00 Goud
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-left text-xs text-slate-500">
            Poko gen jèn ki enskri nan pwogram « JÈN YO ANVAN » an.
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry, idx) => {
              const liveKanne =
                kanneMap.byId.get(entry.kanneId) || kanneMap.byUser.get(entry.userId) || null;
              const liveBalance = liveKanne
                ? Number(liveKanne.currentBalance || 0)
                : Number(entry.kanneBalanceSnapshot || 0);
              const isEligible = liveBalance > JEN_YO_ANVAN_MIN_DEPOSIT_GOUD;
              const isPaid = entry.bonusStatus === 'Bonus Remèt';
              const selectedMethod = payoutMethods[entry.id] || 'Kach nan Biwo';

              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                    isPaid
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : isEligible
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-black tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
                          {entry.fullName}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#137A4B]">
                          {entry.clientCode}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                          {entry.age} an · {entry.enrollmentSource}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        📱 {entry.whatsappPhone} · 📍 {entry.zone} · 📒{' '}
                        <strong>{liveKanne?.title || entry.kanneTitle}</strong>
                      </p>
                    </div>

                    <div className="text-right tabular-nums">
                      <span className="block text-[11px] font-semibold text-slate-500">
                        Balans Ti Kanè Sabotay
                      </span>
                      <strong
                        className={`text-base sm:text-lg font-black ${
                          isEligible ? 'text-[#137A4B]' : 'text-[#0b3c5d]'
                        }`}
                      >
                        {formatGoudDecimal(liveBalance)} Goud
                      </strong>
                    </div>
                  </div>

                  {/* Status + Actions Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200/70">
                    {isPaid ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-[#137A4B] text-xs font-extrabold">
                          <Gift className="w-3.5 h-3.5" />
                          <span>
                            ✅ 1,000.00 Goud Bonus Remèt ({entry.bonusMethod} ·{' '}
                            {entry.bonusReceiptNumber})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleViewReceipt(entry)}
                          className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Resi WhatsApp</span>
                        </button>
                      </div>
                    ) : !isEligible ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 border border-amber-200 text-xs font-extrabold">
                          <span>⏳ Ap rasanble (&gt; 2,000.00 Goud obligatwa)</span>
                        </span>
                        {onSelectYouthForDeposit && (
                          <button
                            type="button"
                            onClick={() => onSelectYouthForDeposit(entry)}
                            className="h-9 px-3.5 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#f39c12]" />
                            <span>➕ Depoze sou Kanè</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPayoutMethods((prev) => ({
                                ...prev,
                                [entry.id]: 'Kach nan Biwo',
                              }))
                            }
                            className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 ${
                              selectedMethod === 'Kach nan Biwo'
                                ? 'bg-[#0b3c5d] text-white'
                                : 'text-slate-600'
                            }`}
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Kach nan Biwo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPayoutMethods((prev) => ({
                                ...prev,
                                [entry.id]: 'Kat Debi Fòtres',
                              }))
                            }
                            className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 ${
                              selectedMethod === 'Kat Debi Fòtres'
                                ? 'bg-[#0b3c5d] text-white'
                                : 'text-slate-600'
                            }`}
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>Kat Debi Fòtres</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={payingId === entry.id}
                          onClick={() => void handlePayBonus(entry)}
                          className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
                        >
                          {payingId === entry.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Gift className="w-4 h-4" />
                          )}
                          <span>Valide &amp; Remèt 1,000.00 Goud Bonus la</span>
                        </button>
                      </div>
                    )}

                    {mode === 'admin' && (
                      <div>
                        {confirmDeleteId === entry.id ? (
                          <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                            <button
                              type="button"
                              disabled={deletingId === entry.id}
                              onClick={() => void handleDeleteEntry(entry.id)}
                              className="h-7 px-2.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-extrabold"
                            >
                              {deletingId === entry.id ? 'Ap efase...' : 'Konfime'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                            >
                              Anile
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            className="h-8 px-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Efase</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeReceipt && (
        <DigitalReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
};
