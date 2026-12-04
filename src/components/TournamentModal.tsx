import React, { useEffect, useRef, useState } from 'react';
import { serverTimestamp } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Headphones, Loader2, Trophy, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OperationType, reportFirestoreError } from '../lib/firebase';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { recordTournamentRegistrationAtomic } from '../lib/financialCounters';
import { enqueueLoyaltyOperation } from '../lib/loyalty';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { saveOrUpdateOfficeReceiptArchiveEntry } from '../lib/officeReceiptArchive';
import {
  buildReceiptVerifySignature,
  RECEIPT_MISMATCH_ERROR,
  verifyReceiptWithVision,
} from '../lib/receiptVerification';
import {
  generateClientCode,
  generateSafeId,
  getHaitiTimeInfo,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  normalizeTransactionCode,
  TOURNAMENT_LOGO,
  type AuthorizedAgent,
  type TournamentRegistration,
} from '../types/fotres';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import { Payment202GuideBox } from './Payment202GuideBox';
import {
  sanitizeAddressInput,
  sanitizePhoneInput,
  sanitizeTextInput,
  sanitizeTransactionCodeInput,
} from '../lib/security';

interface TournamentModalProps {
  open: boolean;
  registeredCount: number;
  maxCapacity: number;
  authorizedAgents?: AuthorizedAgent[];
  onClose: () => void;
  onSuccessToWallet: () => void;
  onOpenAgentSupport: (topic?: string) => void;
}

const AGES = Array.from({ length: 9 }, (_, i) => i + 12);

export const TournamentModal: React.FC<TournamentModalProps> = ({
  open,
  registeredCount,
  maxCapacity,
  authorizedAgents = [],
  onClose,
  onSuccessToWallet,
  onOpenAgentSupport,
}) => {
  const { user, setAuthModalOpen } = useAuth();

  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [age, setAge] = useState<number>(17);
  const [birthDate, setBirthDate] = useState('2009-05-15');
  const [grade, setGrade] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'MonCash' | 'Natcash'>('MonCash');
  const [transactionCode, setTransactionCode] = useState('');
  const [receiptPhotoPreview, setReceiptPhotoPreview] = useState('');
  const [receiptVerifyDataUrl, setReceiptVerifyDataUrl] = useState('');
  const [receiptVerifying, setReceiptVerifying] = useState(false);
  const [receiptVerifiedSig, setReceiptVerifiedSig] = useState('');
  const [receiptVerifyError, setReceiptVerifyError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);
  const receiptArchiveIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const clean = transactionCode.trim();
    const norm = normalizeTransactionCode(clean);
    if (!receiptVerifyDataUrl || clean.length < 6 || norm.length < 6) {
      setReceiptVerifyError(null);
      return;
    }

    const sig = buildReceiptVerifySignature({
      paymentMethod,
      transactionCode: clean,
      receiptDataUrl: receiptVerifyDataUrl,
      expectedAmount: 500,
    });
    if (receiptVerifiedSig === sig) {
      return;
    }

    let cancelled = false;
    setReceiptVerifying(true);
    setReceiptVerifyError(null);
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await verifyReceiptWithVision({
          receiptImageDataUrl: receiptVerifyDataUrl,
          transactionCode: clean,
          paymentMethod,
          expectedAmount: 500,
        });
        if (cancelled) return;
        setReceiptVerifying(false);
        if (res.verified) {
          setReceiptVerifiedSig(sig);
          setReceiptVerifyError(null);
        } else {
          setReceiptVerifiedSig('');
          setReceiptVerifyError(res.error || RECEIPT_MISMATCH_ERROR);
        }
      })();
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setReceiptVerifying(false);
    };
  }, [open, paymentMethod, transactionCode, receiptVerifyDataUrl, receiptVerifiedSig]);

  if (!open) return null;

  const remainingSeats = Math.max(0, maxCapacity - registeredCount);

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReceiptVerifyError(null);
    setReceiptVerifiedSig('');
    receiptArchiveIdRef.current = null;
    try {
      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: user?.uid || 'anon',
        folder: 'receipts',
      });
      setReceiptPhotoPreview(uploaded.url);
      setReceiptVerifyDataUrl(uploaded.dataUrl);
      if (user && user.emailVerified && uploaded.url) {
        const haitiNow = getHaitiTimeInfo();
        const resolvedName = `${firstName.trim()} ${lastName.trim()}`.trim() || user.displayName || 'Patisipan Tournoi';
        void saveOrUpdateOfficeReceiptArchiveEntry({
          userId: user.uid,
          clientCode: generateClientCode(user.uid),
          fullName: resolvedName,
          phone: phone.trim(),
          loanCode: 'TDS-500G',
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Poko antre',
          amountGoud: 500,
          receiptPhotoPreview: uploaded.url,
          sourceModule: 'Tournoi du Savoir',
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) receiptArchiveIdRef.current = savedId;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman imaj resi 500 Goud la.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError('Tanpri konekte ak kont Google oswa imèl verifye w anvan ou enskri nan Tournoi du Savoir.');
      return;
    }

    if (remainingSeats <= 0) {
      setError('Konkou Tournoi du Savoir la deja atenn limit 400 patisipan yo.');
      return;
    }

    const officeConflict = checkOfficeSeparationConflict({
      targetZoneOrBranch: address,
      userEmail: user.email,
      phone,
      fullName: `${firstName} ${lastName}`.trim(),
      authorizedAgents,
    });
    if (officeConflict.blocked) {
      setError(officeConflict.message);
      return;
    }

    if (
      !lastName.trim() ||
      !firstName.trim() ||
      !birthDate ||
      !grade.trim() ||
      address.trim().length < 2 ||
      phone.trim().length < 4
    ) {
      setError('Tanpri ranpli tout chan enskripsyon elèv la kòrèkteman.');
      return;
    }

    const cleanTx = transactionCode.trim();
    const normTx = normalizeTransactionCode(cleanTx);
    if (cleanTx.length < 6 || normTx.length < 6 || !receiptPhotoPreview || !receiptVerifyDataUrl) {
      setReceiptVerifyError(RECEIPT_MISMATCH_ERROR);
      setError(RECEIPT_MISMATCH_ERROR);
      return;
    }

    const currentSig = buildReceiptVerifySignature({
      paymentMethod,
      transactionCode: cleanTx,
      receiptDataUrl: receiptVerifyDataUrl,
      expectedAmount: 500,
    });
    if (receiptVerifiedSig !== currentSig) {
      setReceiptVerifying(true);
      const ocrRes = await verifyReceiptWithVision({
        receiptImageDataUrl: receiptVerifyDataUrl,
        transactionCode: cleanTx,
        paymentMethod,
        expectedAmount: 500,
      });
      setReceiptVerifying(false);
      if (!ocrRes.verified) {
        const msg = ocrRes.error || RECEIPT_MISMATCH_ERROR;
        setReceiptVerifiedSig('');
        setReceiptVerifyError(msg);
        setError(msg);
        return;
      }
      setReceiptVerifiedSig(currentSig);
      setReceiptVerifyError(null);
    }

    setSubmitting(true);
    const regId = generateSafeId('tds');

    const cleanLastName = sanitizeTextInput(lastName, 80);
    const cleanFirstName = sanitizeTextInput(firstName, 80);
    const cleanGrade = sanitizeTextInput(grade, 60);
    const cleanAddress = sanitizeAddressInput(address);
    const cleanPhone = sanitizePhoneInput(phone);
    const cleanSanitizedTx = sanitizeTransactionCodeInput(cleanTx) || cleanTx.slice(0, 80);

    const payload: TournamentRegistration = {
      id: regId,
      userId: user.uid,
      ticketCode: '',
      lastName: cleanLastName,
      firstName: cleanFirstName,
      age,
      birthDate,
      grade: cleanGrade,
      address: cleanAddress,
      phone: cleanPhone,
      paymentMethod,
      transactionCode: cleanSanitizedTx,
      receiptPhotoPreview: receiptPhotoPreview.slice(0, 350000),
      feeAmount: 500,
      status: 'Ankou',
      verifyingAgentName: '',
      dataValidated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await runWithTrafficWaitingRoom(() => recordTournamentRegistrationAtomic(payload));

      await enqueueLoyaltyOperation({
        userId: user.uid,
        userName: `${payload.firstName} ${payload.lastName}`.trim(),
        phone: payload.phone,
        operationType: 'tournament_finished',
        sourceRefId: regId,
        paymentMethod,
        transactionCode: payload.transactionCode,
        receiptPhotoPreview: payload.receiptPhotoPreview,
        amount: 500,
        agentNote: 'Tournoi du Savoir 500 G (Tann Konkou Fini & Verifikasyon Ajan)',
      });
      if (payload.receiptPhotoPreview) {
        const haitiNow = getHaitiTimeInfo();
        await saveOrUpdateOfficeReceiptArchiveEntry({
          archiveId: receiptArchiveIdRef.current,
          userId: user.uid,
          clientCode: generateClientCode(user.uid),
          fullName: `${payload.firstName} ${payload.lastName}`.trim(),
          phone: payload.phone,
          loanCode: regId,
          paymentMethod,
          transactionCode: payload.transactionCode,
          amountGoud: 500,
          receiptPhotoPreview: payload.receiptPhotoPreview,
          sourceModule: 'Tournoi du Savoir',
          sourceRecordId: regId,
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        });
        receiptArchiveIdRef.current = null;
      }

      setCreatedTicket('SUBMITTED');
    } catch (err) {
      reportFirestoreError(err, OperationType.CREATE, `tournamentRegistrations/${regId}`);
      setError(
        handleSubmissionError(
          err,
          'Pa t kapab anrejistre enskripsyon Tournoi du Savoir la kounye a. Tanpri eseye ankò.'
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
      aria-label="Tournoi du Savoir Fòtres (500 Goud)"
    >
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={TOURNAMENT_LOGO}
              alt="Logo Tournoi du Savoir · Fòtres Mikro Kredi"
              className="h-11 w-11 rounded-xl border border-slate-200 bg-white p-0.5 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241] leading-tight break-words">
                Tournoi du Savoir Fòtres (500 Goud)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {registeredCount} enskri · {remainingSeats} / {maxCapacity} plas disponib · Laj 12 – 20 an
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAgentSupport('Tournoi du Savoir (500 G)');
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
              className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {createdTicket ? (
            <div className="text-left space-y-4 py-4">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 text-[#C9931B] flex items-center justify-center">
                <Trophy className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0B2241]">Enskripsyon Soumèt!</h3>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1.5 text-xs leading-relaxed">
                <p className="font-extrabold text-sm text-[#0B2241]">Anba Verifikasyon Ajan</p>
                <p>
                  Yon ajan Fòtres ap verifye enfòmasyon w yo ak resi 500 Goud la. Dèske dosye w la
                  valide, <strong>Kòd Tournoi du Savoir</strong> ofisyèl ou a ap parèt dirèkteman
                  nan onglet <strong>Bous</strong> ou a pou w ka vin patisipe nan konkou a.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreatedTicket(null);
                  onClose();
                  onSuccessToWallet();
                }}
                className="w-full h-11 rounded-xl bg-[#0B2241] text-white font-bold text-sm"
              >
                Ale nan Bous Pou Swiv Dosye Mwen
              </button>
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                <strong>4 Gwo Pri pou Ganyan yo ·</strong> 1ye Ganyan: Laptop tou nèf · 2yèm
                Ganyan: iPhone 16 tou nèf · 3yèm Ganyan: Smart TV · 4yèm Ganyan: 1,000 Dola Ayisyen
                (5,000 Goud) kado.
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Non (Siyati) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="eg: Jean-Baptiste"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Prenon <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="eg: Naomie"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Laj (12 an – 20 an sèlman) <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      {AGES.map((a) => (
                        <option key={a} value={a}>
                          {a} an
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Dat li fèt <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Klas l ap fè <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    placeholder="eg: 7èm, 9èm, NS1, NS4, Inivèsite"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Ki kote li rete (Adrès) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="eg: Delmas 24 / Solino, Ri..."
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Nimero Telefòn (Pou administrasyon an rele){' '}
                    <span className="text-red-500">*</span>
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

                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold text-[#0B2241]">
                    Chwa Mwayen Peman Frè Enskripsyon 500 Goud la (*202#){' '}
                    <span className="text-red-500">*</span>
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('MonCash');
                      setReceiptVerifyError(null);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-colors ${
                      paymentMethod === 'MonCash'
                        ? 'bg-[#0B2241] text-white border-[#0B2241]'
                        : 'bg-white text-[#0B2241] border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold">MonCash Digicel</p>
                    <p className="text-sm font-extrabold font-mono-tabular mt-0.5">
                      {MONCASH_NUMBER}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('Natcash');
                      setReceiptVerifyError(null);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-colors ${
                      paymentMethod === 'Natcash'
                        ? 'bg-[#0B2241] text-white border-[#0B2241]'
                        : 'bg-white text-[#0B2241] border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold">Natcash Natcom</p>
                    <p className="text-sm font-extrabold font-mono-tabular mt-0.5">
                      {NATCASH_NUMBER}
                    </p>
                  </button>
                </div>

                <Payment202GuideBox selectedMethod={paymentMethod} amountLabel="500 Goud" />

                {(() => {
                  const currentSig = buildReceiptVerifySignature({
                    paymentMethod,
                    transactionCode: transactionCode.trim(),
                    receiptDataUrl: receiptVerifyDataUrl,
                    expectedAmount: 500,
                  });
                  const isReceiptVerifiedMatch = Boolean(
                    !receiptVerifying &&
                      !receiptVerifyError &&
                      receiptVerifiedSig &&
                      receiptVerifiedSig === currentSig
                  );
                  const hasReceiptError = Boolean(receiptVerifyError);
                  return (
                    <>
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          minLength={6}
                          value={transactionCode}
                          onChange={(e) => {
                            setTransactionCode(sanitizeTransactionCodeInput(e.target.value));
                            setReceiptVerifiedSig('');
                            setReceiptVerifyError(null);
                          }}
                          placeholder="Kòd transaksyon 500G (chif & lèt sèlman) *"
                          className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono-tabular focus:outline-none ${
                            hasReceiptError
                              ? 'border-red-500 bg-red-50/40 text-red-900'
                              : isReceiptVerifiedMatch
                                ? 'border-emerald-500 bg-emerald-50/30'
                                : 'border-slate-300 bg-white'
                          }`}
                        />
                        <label
                          className={`min-h-11 py-2 px-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold cursor-pointer ${
                            hasReceiptError
                              ? 'border-red-500 bg-red-50 text-red-700'
                              : isReceiptVerifiedMatch
                                ? 'border-emerald-500 bg-emerald-50/40 text-[#137A4B]'
                                : 'border-slate-300 bg-slate-50 text-[#0B2241]'
                          }`}
                        >
                          <Upload className="w-4 h-4 shrink-0" />
                          <span className="leading-snug text-left">
                            {receiptPhotoPreview ? 'Resi 500G chaje ✓' : 'Foto Resi 500G (Obligatwa) *'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleReceiptUpload(e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {receiptVerifying && (
                        <p className="text-[11px] text-[#0B2241] font-semibold flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>
                            Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap li foto resi 500G la
                            ak verifye kòd tranzaksyon an...
                          </span>
                        </p>
                      )}
                      {!receiptVerifying && receiptVerifyError && (
                        <p className="text-[11px] font-extrabold text-red-600">{receiptVerifyError}</p>
                      )}
                      {isReceiptVerifiedMatch && (
                        <p className="text-[11px] font-extrabold text-[#137A4B]">
                          ✅ Foto resi 500G {paymentMethod} la verifye pa Sistèm Kontwòl Otomatik
                          Biwo Fòtres Mikro Kredi a epi koresponn ak kòd tranzaksyon an !
                        </p>
                      )}
                    </>
                  );
                })()}

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    isWaitingRoomActive ||
                    receiptVerifying ||
                    Boolean(receiptVerifyError) ||
                    remainingSeats <= 0
                  }
                  className="w-full h-12 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] disabled:bg-slate-400 text-[#FACC15] font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isWaitingRoomActive
                      ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                      : submitting
                        ? 'Ap anrejistre enskripsyon...'
                        : 'Konfime Enskripsyon Tournoi (500 Goud)'}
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
