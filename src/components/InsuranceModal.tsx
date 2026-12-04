import React, { useEffect, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck2,
  Clock,
  Headphones,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OperationType, reportFirestoreError } from '../lib/firebase';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { recordInsuranceClaimAtomic } from '../lib/financialCounters';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import {
  generateSafeId,
  getHaitiTimeInfo,
  INSURANCE_HARDSHIP_TYPES,
  INSURANCE_LOGO,
  verifyIncidentDateAndYear,
  ZONES,
  type InsuranceClaim,
  type InsuranceHardshipType,
} from '../types/fotres';
import { Payment202GuideBox } from './Payment202GuideBox';
import { sanitizePhoneInput, sanitizeTextInput } from '../lib/security';

interface InsuranceModalProps {
  open: boolean;
  defaultZone: string;
  onClose: () => void;
  onSuccessToWallet: () => void;
  onOpenAgentSupport: (topic?: string) => void;
}

export const InsuranceModal: React.FC<InsuranceModalProps> = ({
  open,
  defaultZone,
  onClose,
  onSuccessToWallet,
  onOpenAgentSupport,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const haitiNow = getHaitiTimeInfo();
  const currentYear = Number(haitiNow.dateKey.slice(0, 4)) || 2026;

  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [zone, setZone] = useState(defaultZone || 'Delmas 24');
  const [hardshipType, setHardshipType] = useState<InsuranceHardshipType>('Lanmò nan fanmi');
  const [description, setDescription] = useState('');
  const [incidentDate, setIncidentDate] = useState(haitiNow.dateKey);
  const [documentYear, setDocumentYear] = useState<number>(currentYear);
  const [proofPhotoPreview, setProofPhotoPreview] = useState('');
  const [acceptedSolidarityRule, setAcceptedSolidarityRule] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [submittedClaim, setSubmittedClaim] = useState<InsuranceClaim | null>(null);

  useEffect(() => {
    if (profile?.displayName && !fullName) setFullName(profile.displayName);
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile]);

  if (!open) return null;

  const dateVerification = verifyIncidentDateAndYear(incidentDate, documentYear, hardshipType);

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: user?.uid || 'anon',
        folder: 'insurance',
      });
      setProofPhotoPreview(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman foto prèv la.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError('Tanpri konekte ak kont Google oswa imèl verifye w anvan ou voye demand asirans lan.');
      return;
    }

    if (fullName.trim().length < 2 || phone.trim().length < 4) {
      setError('Tanpri mete non konplè w ak nimewo telefòn ou pou ajan an ka kontakte w.');
      return;
    }

    if (!acceptedSolidarityRule) {
      setError('Ou dwe konfime règleman Kès Asirans ak Solidarite Ti Machann yo.');
      return;
    }

    const cleanName = sanitizeTextInput(fullName, 100);
    const cleanPhone = sanitizePhoneInput(phone);
    const cleanDesc = sanitizeTextInput(description, 1000);

    setSubmitting(true);
    const claimId = generateSafeId('asr');
    const payload: InsuranceClaim = {
      id: claimId,
      userId: user.uid,
      userName: cleanName,
      userEmail: (user.email || 'kliyan@fotres.ht').slice(0, 120),
      phone: cleanPhone,
      zone: zone.slice(0, 60),
      hardshipType,
      description: cleanDesc,
      incidentDate,
      documentYear: Number(documentYear) || currentYear,
      dateVerificationStatus: dateVerification.status,
      dateVerificationNote: dateVerification.note.slice(0, 300),
      proofPhotoPreview: proofPhotoPreview.slice(0, 350000),
      acceptedSolidarityRule: true,
      treatingAgentName: '',
      investigatorName: '',
      fieldInvestigationStatus: 'Tann Anketè Teren',
      insuranceCode: '',
      status: 'Ankou',
      pauseDays: 0,
      approvedAmount: 0,
      pickupBranch: '',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await runWithTrafficWaitingRoom(() => recordInsuranceClaimAtomic(payload));
      setSubmittedClaim(payload);
    } catch (err) {
      reportFirestoreError(err, OperationType.CREATE, `insuranceClaims/${claimId}`);
      setError(
        handleSubmissionError(
          err,
          'Pa t kapab voye demand asirans lan kounye a. Tanpri eseye ankò.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Sèvis Asirans ak Pwoteksyon Ti Machann"
    >
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0B2241] text-white px-6 py-4 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={INSURANCE_LOGO}
              alt="Logo Fòtres Asirans ak Projè Ti Machann"
              className="h-11 w-auto rounded-xl bg-white p-1 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold leading-tight break-words">
                Sèvis Asirans ak Pwoteksyon Ti Machann
              </h2>
              <p className="text-[11px] text-slate-300 break-words">
                Fon Solidarite Fòtres Mikro Kredi · Delmas 24 &amp; Solino
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAgentSupport('Sèvis Asirans Ti Machann');
              }}
              className="h-8 px-2.5 rounded-lg bg-[#137A4B] text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Headphones className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Ajan</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {submittedClaim ? (
            <div className="text-left space-y-4 py-4">
              <img
                src={INSURANCE_LOGO}
                alt="Logo Fòtres Asirans ak Projè Ti Machann"
                className="h-20 w-auto object-contain rounded-2xl border border-slate-200 bg-white p-1.5"
              />
              <h3 className="text-xl font-extrabold text-[#0B2241]">Demand Asirans Anrejistre!</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Dosye <strong className="font-mono-tabular text-[#0B2241]">{submittedClaim.id}</strong>{' '}
                (<strong>{submittedClaim.hardshipType}</strong>) voye bay Administrasyon Fòtres.
                Anketè teren an ap pase sipèvize verite ka a sou teren an. Aprè sa, ajan an ap
                bay <strong>Kòd Asirans</strong> ou epi l ap rele w nan{' '}
                <strong>{submittedClaim.phone}</strong> pou w pase vin pran kòb ou nan biwo a oswa
                pou w jwenn yon ti poz sou prè w yo.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedClaim(null);
                  onClose();
                  onSuccessToWallet();
                }}
                className="w-full h-12 rounded-2xl bg-[#0B2241] text-white font-bold text-sm"
              >
                Swiv Demand Asirans Mwen nan Bous
              </button>
            </div>
          ) : (
            <>
              {/* Program Rules Overview */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <p className="font-extrabold text-[#0B2241] text-sm">
                  Kijan Sistèm Pwoteksyon Ti Machann nan Mache?
                </p>
                <p>
                  <strong>1. Nan moman enskripsyon w lan:</strong> Sou 150 Goud frè enskripsyon an,
                  ou ajoute yon ti frè <strong>5% (7.50 Goud sèlman)</strong>, pou
                  yon total <strong>157.50 Goud</strong> ki ale nan kès asirans la.
                </p>
                <p>
                  <strong>2. Pandan w ap ranbouse prè w la:</strong> Chak fwa ou peye vèsman nan
                  biwo a, ou ajoute yon ti kontribisyon <strong>2%</strong> anplis sou montan w ap
                  peye a pou ranfòse kès pwoteksyon ti machann yo.
                </p>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-medium flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#C9931B] shrink-0 mt-0.5" />
                  <span>
                    <strong>Règleman Enpòtan:</strong> Kès Asirans ak Solidarite a pa yon kanè epay.
                    Depi w fin peye kontribisyon 5% ak 2% sa a, ou pa ka vin mande kòb sa a dèyè
                    ankò — li la pou sekouri manm ki frape ak malè oswa pou ba ou yon ti poz sou
                    prè w si pwoblèm nan pa trò grav.
                  </span>
                </div>
              </div>

              <Payment202GuideBox amountLabel="157.50 Goud" />

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Non Konplè <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="eg: Jean-Baptiste Roseline"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Telefòn (Pou Ajan an Rele W) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+509 XXXX-XXXX"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Zòn Kote Anketè Teren an Ap Vizite W <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Hardship Selector (no writing required!) */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#0B2241]">
                    Chwazi Ki Malè oswa Pwoblèm Ou Genyen <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {INSURANCE_HARDSHIP_TYPES.map((type) => {
                      const active = hardshipType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setHardshipType(type)}
                          className={`p-3 rounded-xl border text-left text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                              : 'bg-white text-[#0B2241] border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Date & Year Verification */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Dat Evènman an / Dokiman an <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={incidentDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIncidentDate(val);
                        if (val.length >= 4) {
                          const yr = parseInt(val.slice(0, 4), 10);
                          if (!Number.isNaN(yr) && yr >= 2020 && yr <= 2035) {
                            setDocumentYear(yr);
                          }
                        }
                      }}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Ane sou Akte / Resi Lekòl la <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={2020}
                      max={2035}
                      required
                      value={documentYear}
                      onChange={(e) => setDocumentYear(Number(e.target.value))}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                    dateVerification.status === 'Verifye Ane Kouran'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-extrabold">
                      Verifikasyon Dat ak Ane: {dateVerification.status}
                    </p>
                    <p className="mt-0.5">{dateVerification.note}</p>
                  </div>
                </div>

                {/* Optional description */}
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Eksplikasyon (Opsyonèl — pa obligatwa si w pa vle ekri)
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Si w pa vle ekri anyen, chwa malè ou fè anlè a sifi nèt..."
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Foto Dokiman / Prèv (Akte desè, bòdwo lekòl, foto vòl — opsyonèl)
                  </label>
                  <label className="min-h-11 py-2 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center gap-2 text-xs font-bold text-[#0B2241] cursor-pointer">
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="leading-snug text-left">
                      {proofPhotoPreview ? 'Foto dokiman chaje ✓' : 'Chwazi foto pyès prèv la'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleProofUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedSolidarityRule}
                    onChange={(e) => setAcceptedSolidarityRule(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    Mwen konprann Kès Asirans Ti Machann nan pa yon kanè epay, ke{' '}
                    <strong>anketè teren an ap vin sipèvize verite ka a sou teren an</strong>, epi
                    si ka a pa trò grav mwen ka resevwa yon ti poz sou prè m yo.
                  </span>
                </label>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isWaitingRoomActive}
                  className="w-full h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-400 text-white font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <Clock className="w-4 h-4" />
                  <span>
                    {isWaitingRoomActive
                      ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                      : submitting
                        ? 'Ap voye demand asirans...'
                        : 'Soumèt Demand Asirans Mwen'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
