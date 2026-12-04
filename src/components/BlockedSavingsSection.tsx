import React, { useEffect, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Lock,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OperationType, reportFirestoreError } from '../lib/firebase';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { recordBlockedSavingsAtomic } from '../lib/financialCounters';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import {
  calculateBlockedSavings,
  formatGoudDecimal,
  formatTimestampHaiti,
  generateClientCode,
  generateSafeId,
  normalizePhoneDigits,
  type AuthorizedAgent,
  type BlockedSavingsReservation,
} from '../types/fotres';
import { Payment202GuideBox } from './Payment202GuideBox';
import { SignaturePad } from './SignaturePad';
import { sanitizePhoneInput, sanitizeTextInput } from '../lib/security';

interface BlockedSavingsSectionProps {
  myReservations: BlockedSavingsReservation[];
  authorizedAgents?: AuthorizedAgent[];
  defaultOpen?: boolean;
}

const MONTH_CHOICES = Array.from({ length: 12 }, (_, idx) => idx + 1);

export const BlockedSavingsSection: React.FC<BlockedSavingsSectionProps> = ({
  myReservations,
  authorizedAgents = [],
  defaultOpen = false,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);

  const [amountInput, setAmountInput] = useState<string>('');
  const [months, setMonths] = useState<number>(1);

  const [fullName, setFullName] = useState<string>(profile?.displayName || '');
  const [phone, setPhone] = useState<string>(profile?.phone || '');
  const [preferredBranch, setPreferredBranch] = useState<'Biwo Delmas 24' | 'Biwo Solino'>(
    'Biwo Delmas 24'
  );

  const [signatureDataUrl, setSignatureDataUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [submittedReservation, setSubmittedReservation] =
    useState<BlockedSavingsReservation | null>(null);

  useEffect(() => {
    if (profile?.displayName && !fullName) setFullName(profile.displayName);
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile]);

  const numericAmount = Math.max(0, Math.min(50000000, Number(amountInput) || 0));
  const calc = calculateBlockedSavings(numericAmount, months);

  const handleSubmitReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedReservation(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError(
        'Tanpri konekte ak kont Google oswa imèl verifye w pou w ka anrejistre rezèvasyon epay bloke a nan non w.'
      );
      return;
    }

    if (fullName.trim().length < 2) {
      setError('Tanpri antre non konplè w.');
      return;
    }

    if (phone.trim().length < 4) {
      setError('Tanpri antre nimewo telefòn ou.');
      return;
    }

    if (calc.amount < 500) {
      setError('Montan minimòm pou rezèvasyon Epay Bloke a se 500 Goud.');
      return;
    }

    if (!signatureDataUrl) {
      setError('Tanpri siyen ak dwèt ou nan bwat siyati a pou valide rezèvasyon Epay Bloke w la.');
      return;
    }

    const cleanName = sanitizeTextInput(fullName, 100);
    const cleanPhone = sanitizePhoneInput(phone);

    const officeConflict = checkOfficeSeparationConflict({
      targetZoneOrBranch: preferredBranch,
      userEmail: user.email,
      phone: cleanPhone,
      fullName: cleanName,
      authorizedAgents,
    });
    if (officeConflict.blocked) {
      setError(officeConflict.message);
      return;
    }

    setSubmitting(true);
    const resId = generateSafeId('epay');
    const payload: BlockedSavingsReservation = {
      id: resId,
      userId: user.uid,
      clientCode: profile?.clientCode || generateClientCode(user.uid),
      fullName: cleanName,
      phone: cleanPhone,
      phoneNormalized: normalizePhoneDigits(cleanPhone),
      preferredBranch,
      amount: calc.amount,
      months: calc.months,
      monthlyInterest: calc.monthlyInterest,
      totalInterest: calc.totalInterest,
      totalReturn: calc.totalReturn,
      status: 'Rezève pou Biwo',
      signatureDataUrl,
      agentNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await runWithTrafficWaitingRoom(() => recordBlockedSavingsAtomic(payload));
      setSubmittedReservation(payload);
      setSignatureDataUrl('');
    } catch (err) {
      reportFirestoreError(err, OperationType.CREATE, `blockedSavings/${resId}`);
      setError(
        handleSubmissionError(
          err,
          'Pa t kapab anrejistre rezèvasyon Epay Bloke a kounye a. Tanpri eseye ankò.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) {
    return (
      <section
        aria-label="Fòtres Epay Bloke 1 rive 12 Mwa"
        className="rounded-3xl border-2 border-[#0b3c5d]/20 bg-white p-5 shadow-xs text-left"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
          <div className="flex items-start sm:items-center gap-3.5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  Fòtres Epay Bloke (1 – 12 Mwa)
                </h2>
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-[#f39c12]/60 text-[#0b3c5d] text-[11px] font-extrabold">
                  10% Enterè / Ane
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sere kòb ou an sekirite nan biwo Delmas 24 oswa Solino pou 1 rive 12 mwa ak +1 Pwen Fidelite.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span>Ouvri / Wè Fonksyònman</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Fòtres Epay Bloke 1 rive 12 Mwa"
      className="rounded-3xl border-2 border-[#0b3c5d]/20 bg-white shadow-sm overflow-hidden text-left"
    >
      {/* Top Banner (#0b3c5d + #f39c12) */}
      <div className="bg-[#0b3c5d] text-white px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
        <div className="flex items-start sm:items-center gap-3.5 text-left">
          <div className="w-12 h-12 rounded-2xl bg-[#f39c12] text-[#0b3c5d] flex items-center justify-center shrink-0 shadow-xs">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
              Epay Fiks an Sekirite · 10% Enterè Anyèl (0.83% / Mwa)
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold leading-snug">
              FÒTRES EPAY BLOKE (Chwazi 1 rive 12 Mwa)
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-[#f39c12]/40 text-left">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-200">
              Rekonpans Fidelite
            </p>
            <p className="text-sm font-extrabold text-[#f39c12] flex items-center gap-1">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>+1 Pwen Fidelite</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
            <span>Fèmen</span>
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-7 space-y-6 text-left">
        {/* 1. Bwat Eksplikasyon klè pou kliyan yo (anlè kalkilatris la) */}
        <div className="rounded-2xl border-2 border-[#f39c12]/50 bg-gradient-to-br from-[#0b3c5d]/[0.04] to-[#f39c12]/[0.08] p-5 space-y-3">
          <h3 className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
            💰 KIJAN SÈVIS EPAY BLOKE FÒTRES LA MACHE ?
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Fè lajan w travay pou ou olye li rete ap dòmi lakay ou ! Avèk sèvis Epay Bloke Fòtres
            Mikro Kredi a, ou lib pou w chwazi konbyen tan w ap sere kòb ou nan biwo nou an : soti
            nan 1 mwa rive nan 12 mwa.
          </p>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-[#f39c12] font-extrabold shrink-0">•</span>
              <span>
                <strong className="text-[#0b3c5d]">Kijan w fè benefis :</strong> Nou ba ou 10%
                enterè anyèl ki divize chak mwa (0.83% pa mwa). Plis ou kite kòb la rete lontan,
                plis enterè ou monte !
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#f39c12] font-extrabold shrink-0">•</span>
              <span>
                <strong className="text-[#0b3c5d]">Rekonpans Fidelite :</strong> Lè peryòd epay ou
                a fini, ou resevwa +1 Pwen nan kazye fidelite w pou w pwoche pi pre Prim 5,000 Goud
                la 🏆.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#f39c12] font-extrabold shrink-0">•</span>
              <span>
                <strong className="text-[#0b3c5d]">Sekirite ak Kontra Ofisyèl :</strong> Tout depo ak
                retrè fèt 100% an pèsòn nan biwo Fòtres Mikro Kredi a ak yon kontra siyen. Kòb la
                rete bloke jiskaske dat ou chwazi a rive.
              </span>
            </li>
          </ul>
        </div>

        {/* 2. Kalkilatris Otomatik 1-12 Mwa + 3. Fòmilè Rezèvasyon pou Biwo a */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Selektè 1 rive nan 12 Mwa ak Kalkilatris Otomatik + Rezilta */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border-2 border-[#0b3c5d]/15 bg-slate-50/70 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#0b3c5d] flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-[#f39c12]" />
                  <span>Kalkilatris Epay Bloke (1 – 12 Mwa)</span>
                </h3>
                <span className="px-2.5 py-1 rounded-lg bg-[#0b3c5d] text-[#f39c12] text-[11px] font-extrabold">
                  10% / Ane
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="blocked-savings-amount"
                    className="block text-xs font-extrabold text-[#0b3c5d] mb-1.5"
                  >
                    Montan ou vle sere a (Goud)
                  </label>
                  <div className="relative">
                    <input
                      id="blocked-savings-amount"
                      type="number"
                      min={1}
                      max={50000000}
                      step="any"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="Ekri konbyen Goud ou vle sere la a..."
                      className="w-full h-12 px-3.5 pr-16 rounded-xl border-2 border-slate-200 bg-white text-sm sm:text-base font-extrabold text-[#0b3c5d] tabular-nums placeholder:text-xs placeholder:font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#0b3c5d]"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-extrabold text-slate-400">
                      GOUD
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="blocked-savings-months"
                    className="block text-xs font-extrabold text-[#0b3c5d] mb-1.5"
                  >
                    Chwazi Dire a (1 rive 12 Mwa)
                  </label>
                  <select
                    id="blocked-savings-months"
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full h-12 px-3.5 rounded-xl border-2 border-slate-200 bg-white text-sm font-extrabold text-[#0b3c5d] focus:outline-none focus:border-[#0b3c5d]"
                  >
                    {MONTH_CHOICES.map((m) => (
                      <option key={m} value={m}>
                        {m} Mwa
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Rezilta Kalkil Otomatik an tan reyèl */}
            <div className="rounded-2xl bg-[#0b3c5d] text-white p-5 pb-16 sm:p-6 shadow-md space-y-3.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
                Rezilta Kalkil Otomatik Pou Epay Ou
              </p>

              <div className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-white/10">
                  <span className="text-slate-200">• Dire ou chwazi a :</span>
                  <strong className="text-white font-extrabold tabular-nums">
                    {calc.months} Mwa
                  </strong>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-white/10">
                  <span className="text-slate-200">• Enterè ou fè chak mwa :</span>
                  <strong className="text-[#f39c12] font-extrabold tabular-nums break-words">
                    +{formatGoudDecimal(calc.monthlyInterest)} Goud
                  </strong>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-white/10">
                  <span className="text-slate-200">• Enterè Total pou tout peryòd la :</span>
                  <strong className="text-[#f39c12] font-extrabold tabular-nums break-words">
                    +{formatGoudDecimal(calc.totalInterest)} Goud
                  </strong>
                </div>

                <div className="pt-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                  <span className="text-slate-100 font-bold">
                    • Total w ap touche nan biwo a :
                  </span>
                  <div className="text-left min-w-0">
                    <p className="text-lg sm:text-2xl font-extrabold text-[#f39c12] tabular-nums break-words leading-tight">
                      {formatGoudDecimal(calc.totalReturn)} Goud
                    </p>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#2ecc71] text-white text-[11px] font-extrabold mt-1.5">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>(+1 Pwen Fidelite)</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Fòmilè Rezèvasyon pou Biwo a (San peman sou sit la) */}
          <div className="lg:col-span-5 rounded-2xl border-2 border-[#0b3c5d]/20 bg-slate-50/70 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
                  Fòmilè Rezèvasyon pou Biwo a
                </h3>
                <p className="text-[11px] text-slate-500">San peman sou sit la</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-[#f39c12]/60 text-xs font-bold text-amber-950 leading-relaxed text-left">
              📍 Tout depo ak retrè epay fèt 100% an pèsòn nan biwo Fòtres Mikro Kredi a. Okenn lajan
              pa pase sou sit la.
            </div>

            <Payment202GuideBox amountLabel="500.00 Goud (oubyen 157.50 Goud frè dosye)" />

            <form onSubmit={(e) => void handleSubmitReservation(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#0b3c5d] mb-1">
                  Non Konplè <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="eg: Jean-Claude Michel"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#0b3c5d]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#0b3c5d] mb-1">
                  Telefòn (WhatsApp) <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 XXXX-XXXX"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#0b3c5d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-[#0b3c5d] mb-1">
                    Montan Epay (Goud) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={500}
                    max={50000000}
                    required
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Ekri montan an..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-bold tabular-nums text-[#0b3c5d] placeholder:text-[11px] placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#0b3c5d] mb-1">
                    Chwa Mwa (1 - 12 Mwa) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white font-bold text-[#0b3c5d]"
                  >
                    {MONTH_CHOICES.map((m) => (
                      <option key={m} value={m}>
                        {m} Mwa
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#0b3c5d] mb-1">
                  Biwo pou w depoze kòb la ak siyen kontra a
                </label>
                <select
                  value={preferredBranch}
                  onChange={(e) =>
                    setPreferredBranch(e.target.value as 'Biwo Delmas 24' | 'Biwo Solino')
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold text-[#0b3c5d]"
                >
                  <option value="Biwo Delmas 24">Sikisal #1 — Biwo Delmas 24 (Ri Sen Lwi #14)</option>
                  <option value="Biwo Solino">Sikisal #2 — Biwo Solino (Kafou Prensipal)</option>
                </select>
              </div>

              <SignaturePad
                label="✍️ Siyati Kliyan an pou Kontra Epay Bloke a"
                helperText="Siyen ak dwèt ou pou rezève kontra epay bloke sa a nan biwo a."
                value={signatureDataUrl}
                onChange={setSignatureDataUrl}
                height={115}
                required
              />

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {submittedReservation && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-[#2ecc71] text-emerald-950 space-y-1">
                  <p className="font-extrabold text-[#137A4B] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Rezèvasyon Anrejistre pou Biwo a!</span>
                  </p>
                  <p className="leading-relaxed">
                    Kòd Rezèvasyon:{' '}
                    <strong className="font-mono-tabular">{submittedReservation.id}</strong> · Pase
                    nan <strong>{submittedReservation.preferredBranch}</strong> ak{' '}
                    <strong>{formatGoudDecimal(submittedReservation.amount)} Goud</strong> pou w
                    siyen kontra ofisyèl <strong>{submittedReservation.months} Mwa</strong> w la.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || isWaitingRoomActive}
                className="w-full h-11 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] disabled:bg-slate-400 text-[#f39c12] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                {!user && <Lock className="w-4 h-4 shrink-0" />}
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {isWaitingRoomActive
                    ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                    : submitting
                      ? 'Ap anrejistre rezèvasyon an...'
                      : 'Voye Rezèvasyon Mwen pou Biwo a'}
                </span>
              </button>
            </form>

            {/* Client's saved reservations */}
            {user && myReservations.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="text-xs font-extrabold text-[#0b3c5d]">
                  Rezèvasyon Epay Bloke Mwen Yo ({myReservations.length})
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {myReservations.map((res) => {
                    const dt = formatTimestampHaiti(res.createdAt);
                    return (
                      <div
                        key={res.id}
                        className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#0b3c5d] tabular-nums">
                            {formatGoudDecimal(res.amount)} G · {res.months} Mwa
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                              res.status === 'Fini — Peye nan Biwo'
                                ? 'bg-emerald-100 text-[#137A4B]'
                                : res.status === 'Kontra Siyen (Aktif)'
                                  ? 'bg-blue-100 text-blue-800'
                                  : res.status === 'Anile'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {res.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          {res.preferredBranch} · Pou touche:{' '}
                          <strong className="text-[#0b3c5d] tabular-nums">
                            {formatGoudDecimal(res.totalReturn)} G
                          </strong>
                          {dt ? ` · ${dt.dateLabel}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
