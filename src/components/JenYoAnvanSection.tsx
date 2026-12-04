import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Gift,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { enrollJenYoAnvanOnlineAtomic } from '../lib/jenYoAnvan';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import {
  formatGoudDecimal,
  JEN_YO_ANVAN_BONUS_GOUD,
  JEN_YO_ANVAN_MAX_SEATS,
  JEN_YO_ANVAN_MIN_DEPOSIT_GOUD,
  ZONES,
  type JenYoAnvanEntry,
  type KanneSabotay,
} from '../types/fotres';

interface JenYoAnvanSectionProps {
  registeredCount: number;
  ownEntry: JenYoAnvanEntry | null;
  kanneList: KanneSabotay[];
  onOpenKanneService: () => void;
}

const PENDING_JYA_DRAFT_KEY = 'fotres_pending_jen_yo_anvan_draft';

export const JenYoAnvanSection: React.FC<JenYoAnvanSectionProps> = ({
  registeredCount,
  ownEntry,
  kanneList,
  onOpenKanneService,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('21');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [zone, setZone] = useState<string>(ZONES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);

  const safeCount = Math.max(0, Math.min(JEN_YO_ANVAN_MAX_SEATS, registeredCount));
  const remainingSeats = Math.max(0, JEN_YO_ANVAN_MAX_SEATS - safeCount);
  const isFull = remainingSeats <= 0;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PENDING_JYA_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          fullName?: string;
          age?: string;
          whatsappPhone?: string;
          zone?: string;
        };
        if (parsed.fullName) setFullName(parsed.fullName);
        if (parsed.age) setAge(parsed.age);
        if (parsed.whatsappPhone) setWhatsappPhone(parsed.whatsappPhone);
        if (parsed.zone) setZone(parsed.zone);
        setFormOpen(true);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    if (profile?.displayName && !fullName) setFullName(profile.displayName);
    else if (user?.displayName && !fullName) setFullName(user.displayName);
    if (profile?.phone && !whatsappPhone) setWhatsappPhone(profile.phone);
    if (profile?.zone && zone === ZONES[0]) setZone(profile.zone);
  }, [profile?.displayName, profile?.phone, profile?.zone, user?.displayName, fullName, whatsappPhone, zone]);

  const linkedKanne = useMemo(() => {
    if (!ownEntry) return null;
    return (
      kanneList.find((k) => k.id === ownEntry.kanneId) ||
      kanneList.find((k) => k.userId === ownEntry.userId && k.status !== 'Retire') ||
      null
    );
  }, [ownEntry, kanneList]);

  const liveBalance = linkedKanne
    ? Number(linkedKanne.currentBalance || 0)
    : Number(ownEntry?.kanneBalanceSnapshot || 0);
  const qualifiedForBonus = liveBalance > JEN_YO_ANVAN_MIN_DEPOSIT_GOUD;
  const progressPct = Math.min(
    100,
    Math.round((liveBalance / (JEN_YO_ANVAN_MIN_DEPOSIT_GOUD + 1)) * 100)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (isFull) {
      setError('Tout 20 plas yo fin pran!');
      return;
    }

    if (!user || !user.emailVerified) {
      try {
        localStorage.setItem(
          PENDING_JYA_DRAFT_KEY,
          JSON.stringify({ fullName, age, whatsappPhone, zone })
        );
      } catch {
        // Ignore storage error
      }
      setAuthModalOpen(true);
      setError(
        'Tanpri konekte oswa kreye kont ou dabò pou n ka sere plas ou nan 20 plas JÈN YO ANVAN yo.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const activeKanne =
        kanneList.find((k) => k.userId === user.uid && k.status !== 'Retire') || null;
      await runWithTrafficWaitingRoom(() =>
        enrollJenYoAnvanOnlineAtomic({
          userId: user.uid,
          userEmail: user.email || '',
          fullName,
          age: Number(age),
          whatsappPhone,
          zone,
          existingKanne: activeKanne,
        })
      );
      try {
        localStorage.removeItem(PENDING_JYA_DRAFT_KEY);
      } catch {
        // Ignore storage error
      }
      setFormOpen(false);
      setSuccessMsg(
        '🎉 Felisitasyon ! Ou pran plas ou nan pwogram « JÈN YO ANVAN ». Depoze plis pase 2,000.00 Goud sou Ti Kanè Sabotay ou pou w resevwa 1,000.00 Goud bonus la!'
      );
    } catch (err) {
      setError(
        handleSubmissionError(
          err,
          'Erè pandan enskripsyon JÈN YO ANVAN an.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Pwogram Espesyal JÈN YO ANVAN"
      className="relative overflow-hidden rounded-3xl border-2 border-[#f39c12]/70 bg-gradient-to-br from-[#0b3c5d] via-[#0B2241] to-[#065F46] text-white p-5 sm:p-7 shadow-lg space-y-5"
    >
      {/* Top Badge + Live Counter Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f39c12] text-[#0B2241] text-[11px] sm:text-xs font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Pwogram Espesyal Pou Jèn Yo · 20 Plas Sèlman</span>
          </div>

          <h2 className="text-xl sm:text-3xl font-black tracking-tight text-white flex flex-wrap items-center gap-2">
            <span>🌟 JÈN YO ANVAN</span>
            <span className="text-sm sm:text-base font-extrabold text-[#FACC15]">
              (Depoze &gt; 2,000.00 Goud → Resevwa 1,000.00 Goud Bonus)
            </span>
          </h2>

          <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
            Tout jèn ki enskri nan <strong className="text-[#FACC15]">Ti Kanè Sabotay</strong> la
            (swa dirèkteman sou sit la swa nan biwo a avèk ajan an) epi ki rive depoze{' '}
            <strong className="text-emerald-300">plis pase 2,000.00 Goud reyèl</strong> sou ti
            kanè yo ap resevwa yon <strong className="text-[#FACC15]">bonus 1,000.00 Goud</strong>{' '}
            nan men Fòtres Mikro Kredi.
          </p>
        </div>

        {/* Live 20-Seat Counter Card */}
        <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-[#f39c12]/60 p-4 min-w-[240px] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Kontè Plas An Dirèk</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 text-[10px] font-extrabold">
              An Tan Reyèl
            </span>
          </div>

          <div className="text-base sm:text-lg font-black text-white tabular-nums">
            Plas Disponib :{' '}
            <span className={isFull ? 'text-red-300' : 'text-[#FACC15]'}>
              {remainingSeats} / {JEN_YO_ANVAN_MAX_SEATS} Plas Sèlman
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-black/30 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isFull ? 'bg-red-500' : 'bg-[#f39c12]'
              }`}
              style={{ width: `${Math.round((safeCount / JEN_YO_ANVAN_MAX_SEATS) * 100)}%` }}
            />
          </div>

          <p className="text-[11px] text-slate-200 tabular-nums">
            {safeCount} jèn deja enskri · Bonus: {formatGoudDecimal(JEN_YO_ANVAN_BONUS_GOUD)} Goud
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="rounded-2xl bg-emerald-500/20 border border-emerald-300/60 p-3.5 text-xs sm:text-sm font-bold text-emerald-100 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-500/20 border border-red-300/60 p-3.5 text-xs sm:text-sm font-bold text-red-100 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
          <span>{error}</span>
        </div>
      )}

      {/* Enrolled Status OR Registration CTA */}
      {ownEntry ? (
        <div className="rounded-2xl bg-white text-slate-900 p-4 sm:p-5 space-y-3 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#137A4B]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Ou Enskri Nan Pwogram « JÈN YO ANVAN »</span>
              </span>
              <h3 className="text-base font-extrabold text-[#0B2241]">
                {ownEntry.fullName} ·{' '}
                <span className="font-mono text-xs text-slate-600">{ownEntry.clientCode}</span>
              </h3>
              <p className="text-xs text-slate-600">
                Kanè Lye : <strong>{linkedKanne?.title || ownEntry.kanneTitle}</strong> · Zòn :{' '}
                {ownEntry.zone}
              </p>
            </div>

            <div className="text-right tabular-nums">
              <span className="block text-[11px] font-bold text-slate-500">
                Balans Ti Kanè Sabotay Ou
              </span>
              <strong className="text-lg sm:text-xl font-black text-[#0B2241]">
                {formatGoudDecimal(liveBalance)} Goud
              </strong>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 tabular-nums">
              <span>Objektif Bonus : Plis pase 2,000.00 Goud</span>
              <span>{progressPct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  qualifiedForBonus ? 'bg-[#137A4B]' : 'bg-[#f39c12]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {ownEntry.bonusStatus === 'Bonus Remèt' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-[#137A4B] text-xs font-extrabold">
                <Gift className="w-4 h-4" />
                <span>
                  ✅ Bonus 1,000.00 Goud Remèt ({ownEntry.bonusMethod} · Resi{' '}
                  {ownEntry.bonusReceiptNumber})
                </span>
              </span>
            ) : qualifiedForBonus ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-[#137A4B] text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  🎉 Ou depase 2,000.00 Goud ! Ajan biwo a ka remèt ou 1,000.00 Goud Bonus la kounye a.
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold">
                <span>⏳ Ap rasanble (&gt; 2,000.00 Goud obligatwa)</span>
              </span>
            )}

            <button
              type="button"
              onClick={onOpenKanneService}
              className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-2 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>Gade Ti Kanè Sabotay Mwen</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {isFull ? (
              <button
                type="button"
                disabled
                className="h-12 px-6 rounded-2xl bg-red-900/70 border border-red-400/50 text-red-100 font-black text-xs sm:text-sm inline-flex items-center gap-2 cursor-not-allowed"
              >
                <Lock className="w-4 h-4" />
                <span>Tout 20 plas yo fin pran!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFormOpen((prev) => !prev)}
                className="h-12 px-6 rounded-2xl bg-[#f39c12] hover:bg-[#eab308] text-[#0B2241] font-black text-xs sm:text-sm inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>
                  {formOpen
                    ? 'Fèmen Fòmilè Enskripsyon an'
                    : '🌟 Enskri Nan Pwogram « JÈN YO ANVAN »'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenKanneService}
              className="h-12 px-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#FACC15]" />
              <span>Wè Ti Kanè Sabotay</span>
            </button>
          </div>

          {formOpen && !isFull && (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="rounded-2xl bg-white text-slate-900 p-4 sm:p-5 space-y-4 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                    📝 Fòmilè Enskripsyon An Liy — JÈN YO ANVAN ({remainingSeats} plas disponib)
                  </h3>
                  <p className="text-xs text-slate-600">
                    Li kreye oswa lye Ti Kanè Sabotay ou otomatikman ak biwo Fòtres Mikro Kredi.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    <User className="w-3.5 h-3.5 inline mr-1 text-[#0b3c5d]" />
                    Non konplè *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Egz: Jean-Marc Pierre"
                    className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Laj (12 – 45 an) *
                  </label>
                  <input
                    type="number"
                    required
                    min={12}
                    max={45}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    <Phone className="w-3.5 h-3.5 inline mr-1 text-[#137A4B]" />
                    Telefòn WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="Egz: 3712-3456"
                    className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#f39c12]" />
                    Zòn *
                  </label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold focus:border-[#0b3c5d] focus:outline-none"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500">
                  Depi w depoze plis pase 2,000.00 Goud sou Ti Kanè Sabotay ou, w ap jwenn 1,000.00 Goud bonus!
                </p>
                <button
                  type="submit"
                  disabled={submitting || isWaitingRoomActive}
                  className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {isWaitingRoomActive
                      ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                      : submitting
                        ? 'Ap Rezève Plas Ou...'
                        : user && user.emailVerified
                          ? 'Konfime Enskripsyon JÈN YO ANVAN'
                          : 'Konekte & Rezève Plas Mwen'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
};
