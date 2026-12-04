import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Printer,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import { sanitizeAddressInput, sanitizePhoneInput, sanitizeTextInput } from '../lib/security';
import { enrollInSolFotresAtomic, getSolPlanById, getTakenSeatsForPlan } from '../lib/solFotres';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { FaceIdVerificationBlock, type FaceIdVerificationResult } from './FaceIdVerificationBlock';
import {
  formatGoud,
  SOL_PLANS,
  type AuthorizedAgent,
  type BlacklistEntry,
  type LoanApplication,
  type SolMembership,
  type SolPlanId,
  type SolSeatLock,
} from '../types/fotres';

interface SolFotresSectionProps {
  mode: 'client' | 'agent';
  solMemberships: SolMembership[];
  solSeatLocks?: SolSeatLock[];
  activeBlacklistEntries?: BlacklistEntry[];
  loanApplications?: LoanApplication[];
  agentName?: string;
  agentCode?: string;
  authorizedAgents?: AuthorizedAgent[];
  onEnrolled?: (membership: SolMembership) => void;
}

const EMPTY_FACE_ID: FaceIdVerificationResult = {
  idPhotoPreview: '',
  selfiePhotoPreview: '',
  faceVerified: false,
  faceMatchSummary: '',
};

export const SolFotresSection: React.FC<SolFotresSectionProps> = ({
  mode,
  solMemberships,
  solSeatLocks = [],
  activeBlacklistEntries = [],
  loanApplications = [],
  agentName = '',
  agentCode = '',
  authorizedAgents = [],
  onEnrolled,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const [selectedPlanId, setSelectedPlanId] = useState<SolPlanId>('sol_100');
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [fullName, setFullName] = useState(
    mode === 'client' ? profile?.displayName || user?.displayName || '' : ''
  );
  const [phone, setPhone] = useState(mode === 'client' ? profile?.phone || '' : '');
  const [businessAddress, setBusinessAddress] = useState('');
  const [guarantorName, setGuarantorName] = useState('');
  const [idType, setIdType] = useState<'CIN' | 'Lisans Kondwi' | 'Paspò'>('CIN');
  const [idNumber, setIdNumber] = useState('');
  const [faceIdState, setFaceIdState] = useState<FaceIdVerificationResult>(EMPTY_FACE_ID);
  const [acceptedSolRules, setAcceptedSolRules] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [createdMembership, setCreatedMembership] = useState<SolMembership | null>(null);

  const currentPlan = useMemo(() => getSolPlanById(selectedPlanId), [selectedPlanId]);
  const takenSeats = useMemo(
    () => getTakenSeatsForPlan(solMemberships, selectedPlanId, 1, solSeatLocks),
    [solMemberships, selectedPlanId, solSeatLocks]
  );

  const freeSeatsCount = currentPlan.seatsCount - takenSeats.size;

  const myMemberships = useMemo(() => {
    if (!user?.uid) return [];
    return solMemberships.filter((m) => m.userId === user.uid);
  }, [solMemberships, user?.uid]);

  const handlePlanChange = (planId: SolPlanId) => {
    setSelectedPlanId(planId);
    setSelectedSeat(null);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setErrorMsg('Tanpri konekte kont verifye w la anvan ou enskri nan Sòl Fòtres la.');
      return;
    }
    if (!selectedSeat) {
      setErrorMsg('Tanpri chwazi yon nimewo plas ki lib (1 rive 15) anvan ou valide.');
      return;
    }
    if (!acceptedSolRules) {
      setErrorMsg('Ou dwe koche angajman disiplin Sòl Fòtres la anvan w kontinye.');
      return;
    }
    if (
      !faceIdState.idPhotoPreview ||
      faceIdState.idVerificationStatus !== 'Bon' ||
      faceIdState.typeMismatch ||
      faceIdState.isExpired ||
      !faceIdState.faceVerified
    ) {
      setErrorMsg(
        'Tanpri telechaje Foto Pyès Idantite a ak Foto Figi Kliyan an epi tann Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a konfime yo anvan w enskri.'
      );
      return;
    }

    if (mode === 'client') {
      const officeConflict = checkOfficeSeparationConflict({
        targetZoneOrBranch: businessAddress,
        userEmail: user.email,
        phone,
        fullName,
        authorizedAgents,
      });
      if (officeConflict.blocked) {
        setErrorMsg(officeConflict.message);
        return;
      }
    }

    setSubmitting(true);
    try {
      const targetUserId =
        mode === 'agent'
          ? `solwalkin_${sanitizePhoneInput(phone).replace(/\D/g, '') || Date.now()}`
          : user.uid;

      const resolvedAgentCode = (agentCode || agentName || 'AJAN-BIWO').trim();

      const created = await runWithTrafficWaitingRoom(() =>
        enrollInSolFotresAtomic({
          planId: selectedPlanId,
          seatNumber: selectedSeat,
          userId: targetUserId,
          clientCode: mode === 'client' ? profile?.clientCode : undefined,
          fullName: sanitizeTextInput(fullName, 100),
          phone: sanitizePhoneInput(phone),
          businessAddress: sanitizeAddressInput(businessAddress),
          guarantorName: sanitizeTextInput(guarantorName, 100),
          idType,
          idNumber: sanitizeTextInput(idNumber, 60),
          idPhotoPreview: faceIdState.idPhotoPreview,
          facePhotoPreview: faceIdState.selfiePhotoPreview,
          idVerificationStatus: faceIdState.idVerificationStatus,
          faceVerified: faceIdState.faceVerified,
          enrolledByType: mode === 'agent' ? 'Ajan Biwo' : 'Kliyan Sou Sit',
          enrolledByName:
            mode === 'agent' ? resolvedAgentCode : sanitizeTextInput(fullName, 100),
          enrolledByAgentCode: mode === 'agent' ? resolvedAgentCode : undefined,
          activeBlacklistEntries,
        })
      );

      setCreatedMembership(created);
      setSelectedSeat(null);
      setBusinessAddress('');
      setGuarantorName('');
      setIdNumber('');
      setFaceIdState(EMPTY_FACE_ID);
      setAcceptedSolRules(false);
      if (mode === 'agent') {
        setFullName('');
        setPhone('');
      }
      onEnrolled?.(created);
    } catch (err) {
      setErrorMsg(
        handleSubmissionError(
          err,
          'Pa kapab anrejistre enskripsyon Sòl Fòtres la.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const printableDoc = createdMembership || myMemberships[0] || null;

  return (
    <section
      aria-label="Sòl Fòtres Gratis Pou Antre"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6 text-left"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#137A4B] text-[#FACC15] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="text-left space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
              Sòl Fòtres · Gratis Pou Antre · Gwoup 15 Plas
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Sòl Fòtres (5 Plan Chwa · Touche Chak 8 Jou)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Antre gratis san okenn frè enskripsyon. Chak gwoup gen 15 plas (1 rive 15), chak manm
              touche chak 8 jou, epi biwo a pran sèlman 5% frè jesyon sou chak tiraj.
            </p>
          </div>
        </div>

        {printableDoc && (
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold inline-flex items-center gap-2 shrink-0 self-start cursor-pointer no-print"
          >
            <Printer className="w-4 h-4 text-[#FACC15]" />
            <span>Enprime Fich Siyati Biwo</span>
          </button>
        )}
      </div>

      {/* 5 Plan Cards */}
      <div className="space-y-2.5 text-left no-print">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
          1. Chwazi Plan Sòl Ou Vle Antre a :
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {SOL_PLANS.map((plan) => {
            const active = selectedPlanId === plan.id;
            const taken = getTakenSeatsForPlan(solMemberships, plan.id, 1, solSeatLocks).size;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => handlePlanChange(plan.id)}
                className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer space-y-1.5 ${
                  active
                    ? 'bg-[#137A4B] border-[#065F46] text-white shadow-md'
                    : 'bg-slate-50 hover:bg-emerald-50/50 border-slate-200 text-[#0B2241]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-extrabold uppercase ${
                      active ? 'text-[#FACC15]' : 'text-[#137A4B]'
                    }`}
                  >
                    Gratis Antre
                  </span>
                  <span
                    className={`text-[11px] font-bold tabular-nums ${
                      active ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {15 - taken}/15 lib
                  </span>
                </div>
                <p className="text-sm sm:text-base font-extrabold tabular-nums">
                  {formatGoud(plan.dailyAmountGoud)} G / jou
                </p>
                <p
                  className={`text-xs font-bold tabular-nums ${
                    active ? 'text-[#FACC15]' : 'text-[#137A4B]'
                  }`}
                >
                  Touche : {formatGoud(plan.netPayoutGoud)} G
                </p>
                <p className={`text-[11px] ${active ? 'text-white/85' : 'text-slate-500'}`}>
                  Chak 8 jou (5% frè biwo)
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Seat Picker (1..15) */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-left no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
              2. Chwazi Nimewo Plas Ou (Gwoup 1 · {currentPlan.label})
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Chwazi nenpòt plas vèt ki lib (1 rive 15). Touche nèt :{' '}
              <strong className="text-[#137A4B]">{formatGoud(currentPlan.netPayoutGoud)} Goud</strong>
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-extrabold text-[#0B2241] tabular-nums">
            {freeSeatsCount} / 15 Plas Lib
          </span>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-15 gap-2">
          {Array.from({ length: currentPlan.seatsCount }, (_, idx) => idx + 1).map((seat) => {
            const isTaken = takenSeats.has(seat);
            const isPicked = selectedSeat === seat;
            return (
              <button
                key={seat}
                type="button"
                disabled={isTaken}
                onClick={() => setSelectedSeat(seat)}
                className={`h-11 rounded-xl border font-extrabold text-xs tabular-nums transition-all text-left px-2.5 flex items-center justify-between ${
                  isTaken
                    ? 'bg-red-50 border-red-200 text-red-400 cursor-not-allowed'
                    : isPicked
                      ? 'bg-[#0B2241] border-[#0B2241] text-[#FACC15] shadow-sm cursor-pointer'
                      : 'bg-white hover:bg-emerald-50 border-emerald-300 text-[#137A4B] cursor-pointer'
                }`}
              >
                <span>#{seat}</span>
                <span className="text-[10px]">{isTaken ? 'Pran' : isPicked ? '✓' : 'Lib'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirmation Banner */}
      {createdMembership && (
        <div className="rounded-2xl border-2 border-[#137A4B] bg-emerald-50 p-4 text-left space-y-2">
          <p className="text-sm font-extrabold text-[#137A4B] flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              Enskripsyon Sòl Fòtres Konfime — Plas #{createdMembership.seatNumber} (
              {getSolPlanById(createdMembership.planId).label})
            </span>
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            Kliyan <strong>{createdMembership.fullName}</strong> enskri ak siksè. Touche prevwa :{' '}
            <strong className="text-[#0B2241]">
              {formatGoud(createdMembership.netPayoutGoud)} Goud
            </strong>
            . Pase nan biwo Delmas 24 oswa Solino ak pyès idantite w pou siyen fich papye a.
          </p>
        </div>
      )}

      {/* Printable Office Signature Slip (Visible in print & previewable on screen) */}
      {printableDoc && (
        <div className="print-only-sol rounded-2xl border-2 border-dashed border-[#0B2241]/40 bg-slate-50 p-4 sm:p-5 text-left space-y-3">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                FÒTRES MIKRO KREDI S.A. · FICH SIYATI BIWO SÒL FÒTRES
              </p>
              <h3 className="text-base font-extrabold text-[#0B2241]">
                Kontra &amp; Angajman Manm Sòl ({getSolPlanById(printableDoc.planId).label} · Plas #
                {printableDoc.seatNumber})
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-[#0B2241]">
              {printableDoc.clientCode}
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-700">
            <p>
              <strong>Non Konplè :</strong> {printableDoc.fullName}
            </p>
            <p>
              <strong>Telefòn :</strong> {printableDoc.phone}
            </p>
            <p>
              <strong>Adrès Biznis :</strong> {printableDoc.businessAddress}
            </p>
            <p>
              <strong>Avalizè (Garantè) :</strong> {printableDoc.guarantorName}
            </p>
            <p>
              <strong>Pyès Idantite :</strong> {printableDoc.idType} · {printableDoc.idNumber}
            </p>
            <p>
              <strong>Touche Nèt Chak 8 Jou :</strong> {formatGoud(printableDoc.netPayoutGoud)} Goud
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6 pt-6 text-xs font-bold text-[#0B2241]">
            <div className="border-t border-slate-400 pt-1.5">
              Siyati Kliyan an ({printableDoc.fullName})
            </div>
            <div className="border-t border-slate-400 pt-1.5">
              Siyati &amp; So Ajan Biwo Delmas 24 / Solino
            </div>
          </div>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-4 text-left no-print">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
          3. Ranpli Enfòmasyon Kliyan an &amp; Verifikasyon Foto Otomatik (Obligatwa)
        </p>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">Non Konplè Kliyan an *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Egz: Marie-Ange Désir"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-left"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">Telefòn / WhatsApp *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+509 4448-4688"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-left"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">Adrès Biznis / Mache *</label>
            <input
              type="text"
              required
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              placeholder="Egz: Delmas 24, Ri Sen Lwi / Mache Solino"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-left"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">
              Non Konplè Avalizè (Garantè) *
            </label>
            <input
              type="text"
              required
              value={guarantorName}
              onChange={(e) => setGuarantorName(e.target.value)}
              placeholder="Moun ki reponn pou ou nan katye a"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-left"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">Tip Pyès Idantite *</label>
            <select
              value={idType}
              onChange={(e) =>
                setIdType(e.target.value as 'CIN' | 'Lisans Kondwi' | 'Paspò')
              }
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-left"
            >
              <option value="CIN">Kat Idantite Nasyonal (CIN)</option>
              <option value="Lisans Kondwi">Lisans Kondwi</option>
              <option value="Paspò">Paspò</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#0B2241]">Nimewo {idType} *</label>
            <input
              type="text"
              required
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="Nimewo kat la"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-left"
            />
          </div>
        </div>

        {/* Mandatory 2 Automatically Verified Photos (ID Card + Live Face) */}
        <FaceIdVerificationBlock
          userId={user?.uid || 'sol_guest'}
          idType={idType}
          idNumber={idNumber}
          phone={phone}
          enableClientDuplicateCheck={false}
          isOfficeAgent={mode === 'agent'}
          localApplications={loanApplications}
          value={faceIdState}
          onChange={(next) => {
            setFaceIdState(next);
            if (next.detectedIdNumber && !idNumber.trim()) {
              setIdNumber(next.detectedIdNumber);
            }
          }}
          title="2 Foto Obligatwa Pou Sòl Fòtres (Pyès Idantite + Foto Figi Verifye pa Sistèm Kontwòl Otomatik Biwo a)"
          compact
        />

        <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 cursor-pointer text-left">
          <input
            type="checkbox"
            checked={acceptedSolRules}
            onChange={(e) => setAcceptedSolRules(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#137A4B] shrink-0"
          />
          <span className="leading-relaxed">
            Mwen aksepte règleman Sòl Fòtres la : peye {formatGoud(currentPlan.dailyAmountGoud)} Goud
            chak jou alè, aksepte 5% frè jesyon biwo sou tiraj chak 8 jou, epi mwen konnen yon reta
            2 jou oswa plis ka lakòz Administrasyon an siprime plas mwen epi mete non m sou Lis Nwa.
          </span>
        </label>

        {errorMsg && (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs sm:text-sm font-bold text-red-800 flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || isWaitingRoomActive}
          className="w-full h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-300 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {isWaitingRoomActive ? (
            <span>⏳ Sal Datant: Tanpri tann {cooldownSeconds} segonn...</span>
          ) : submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Ap Anrejistre Enskripsyon Sòl Fòtres la...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-[#FACC15]" />
              <span>
                Konfime Enskripsyon Sòl ({selectedSeat ? `Plas #${selectedSeat}` : 'Chwazi Plas'})
              </span>
            </>
          )}
        </button>
      </form>

      {/* Active Enrollments Summary */}
      {myMemberships.length > 0 && mode === 'client' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5 text-left no-print">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B] flex items-center gap-1.5">
            <Wallet className="w-4 h-4" />
            <span>Plas Sòl Fòtres Ou Yo ({myMemberships.length})</span>
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {myMemberships.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl bg-white border border-emerald-200 text-xs space-y-1 text-left"
              >
                <p className="font-extrabold text-[#0B2241]">
                  {getSolPlanById(m.planId).label} · Plas #{m.seatNumber}
                </p>
                <p className="text-slate-600 tabular-nums">
                  Jou Peye : <strong>{m.daysPaidCount}</strong> · Total Depoze :{' '}
                  <strong className="text-[#137A4B]">{formatGoud(m.totalPaidGoud)} Goud</strong>
                </p>
                <p className="text-[11px] text-slate-500">
                  Dènye Pèman : {m.lastPaymentAtLabel || 'Poko kòmanse'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
