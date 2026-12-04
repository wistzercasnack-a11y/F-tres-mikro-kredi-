import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Lock,
  Medal,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteLoyaltyOperation,
  deleteLoyaltyProfile,
  enqueueLoyaltyOperation,
} from '../lib/loyalty';
import { saveOrUpdateOfficeReceiptArchiveEntry } from '../lib/officeReceiptArchive';
import { sanitizeTransactionCodeInput } from '../lib/security';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import {
  compressImageToDataUrl,
  formatGoud,
  formatTimestampHaiti,
  generateClientCode,
  getHaitiTimeInfo,
  getLoyaltyOperationLabel,
  isAdminEmail,
  LOYALTY_DEMANDS_THRESHOLD,
  LOYALTY_PRIZE_GOUD,
  LOYALTY_TARGET_POINTS,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  type LoyaltyOperation,
  type LoyaltyOperationType,
  type LoyaltyProfile,
} from '../types/fotres';

interface LoyaltySectionProps {
  loyaltyProfiles: LoyaltyProfile[];
  myOperations: LoyaltyOperation[];
}

export const LoyaltySection: React.FC<LoyaltySectionProps> = ({
  loyaltyProfiles,
  myOperations,
}) => {
  const { user, profile, isAdmin, setAuthModalOpen } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [opType, setOpType] = useState<LoyaltyOperationType>('demand_no_loan');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<LoyaltyOperation['paymentMethod']>('MonCash');
  const [transactionCode, setTransactionCode] = useState('');
  const [amount, setAmount] = useState('157.5');
  const [receiptPhotoPreview, setReceiptPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const receiptArchiveIdRef = useRef<string | null>(null);

  const clientLeaderboard = useMemo(() => {
    return loyaltyProfiles
      .filter((lp) => !isAdminEmail(lp.displayName))
      .slice()
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.demandsAccumulated - a.demandsAccumulated;
      });
  }, [loyaltyProfiles]);

  const myProfile = useMemo(() => {
    if (!user) return null;
    return loyaltyProfiles.find((lp) => lp.userId === user.uid) || null;
  }, [loyaltyProfiles, user]);

  const myPoints = Math.max(0, Number(myProfile?.points ?? 0));
  const myDemands = Math.max(0, Math.min(6, Number(myProfile?.demandsAccumulated ?? 0)));
  const myQualified = myPoints >= LOYALTY_TARGET_POINTS;
  const pointsPct = Math.min(100, Math.round((myPoints / LOYALTY_TARGET_POINTS) * 100));
  const demandsPct = Math.min(100, Math.round((myDemands / LOYALTY_DEMANDS_THRESHOLD) * 100));

  const handleOpTypeChange = (nextType: LoyaltyOperationType) => {
    setOpType(nextType);
    if (nextType === 'demand_no_loan') setAmount('157.5');
    else if (nextType === 'tournament_finished') setAmount('500');
    else if (nextType === 'blocked_savings_finished') setAmount('50000');
    else setAmount('5000');
  };

  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    receiptArchiveIdRef.current = null;
    try {
      const compressed = await compressImageToDataUrl(file);
      setReceiptPhotoPreview(compressed);
      if (
        user &&
        user.emailVerified &&
        compressed &&
        (paymentMethod === 'MonCash' || paymentMethod === 'Natcash')
      ) {
        const haitiNow = getHaitiTimeInfo();
        void saveOrUpdateOfficeReceiptArchiveEntry({
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          fullName: profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres',
          phone: (phone || profile?.phone || '').trim(),
          loanCode: profile?.clientCode || generateClientCode(user.uid),
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Poko antre',
          amountGoud: Math.max(1, Math.round(Number(amount || 0) * 100) / 100),
          receiptPhotoPreview: compressed,
          sourceModule: 'Fidelite',
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) receiptArchiveIdRef.current = savedId;
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erè nan chajman foto resi a.');
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setFormError('Tanpri konekte ak kont verifye w anvan ou soumèt yon prèv peman.');
      return;
    }

    const cleanPhone = (phone || profile?.phone || '').trim();
    if (cleanPhone.length < 4) {
      setFormError('Tanpri antre nimewo telefòn ou pou ajan an ka verifye w.');
      return;
    }

    if (transactionCode.trim().length < 2 && !receiptPhotoPreview) {
      setFormError('Tanpri antre kòd transaksyon an oswa mete yon foto prèv resi peman an.');
      return;
    }

    const numAmt = Math.max(1, Math.round(Number(amount) * 100) / 100);
    setSubmitting(true);
    const sourceRefId = `kliyan_${Date.now()}`;
    try {
      await runWithTrafficWaitingRoom(() =>
        enqueueLoyaltyOperation({
          userId: user.uid,
          userName: profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres',
          phone: cleanPhone,
          operationType: opType,
          sourceRefId,
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Peman Biwo / Resi Foto',
          receiptPhotoPreview,
          amount: numAmt,
          agentNote: 'Soumèt dirèkteman nan Kazye Pwen Kliyan',
        })
      );
      if (
        receiptPhotoPreview &&
        (paymentMethod === 'MonCash' || paymentMethod === 'Natcash')
      ) {
        const haitiNow = getHaitiTimeInfo();
        await saveOrUpdateOfficeReceiptArchiveEntry({
          archiveId: receiptArchiveIdRef.current,
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          fullName: profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres',
          phone: cleanPhone,
          loanCode: profile?.clientCode || generateClientCode(user.uid),
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Resi Foto',
          amountGoud: numAmt,
          receiptPhotoPreview,
          sourceModule: 'Fidelite',
          sourceRecordId: sourceRefId,
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        });
      }
      receiptArchiveIdRef.current = null;
      setTransactionCode('');
      setReceiptPhotoPreview('');
      setFormSuccess(
        'Operasyon an voye nan fil datant ajan an (⏳ Ap tann Verifikasyon Kòb). Okenn pwen pa ajoute otomatikman jis ajan an konfime kòb la rive.'
      );
      setShowSubmitForm(false);
    } catch (err) {
      setFormError(
        handleSubmissionError(
          err,
          'Erè pandan soumisyon prèv peman an.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminDeleteOperation = async (opId: string) => {
    if (!isAdmin) return;
    setDeletingKey(`op_${opId}`);
    setFormError(null);
    try {
      await deleteLoyaltyOperation(opId);
      setConfirmDeleteKey(null);
      setFormSuccess('Operasyon fidelite a efase ak siksè.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erè pandan sipresyon operasyon an.');
    } finally {
      setDeletingKey(null);
    }
  };

  const handleAdminDeleteProfile = async (userId: string, name: string) => {
    if (!isAdmin) return;
    setDeletingKey(`prof_${userId}`);
    setFormError(null);
    try {
      await deleteLoyaltyProfile(userId);
      setConfirmDeleteKey(null);
      setFormSuccess(`Kazye pwen ${name} efase ak siksè.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erè pandan sipresyon kazye kliyan an.');
    } finally {
      setDeletingKey(null);
    }
  };

  if (!isOpen) {
    return (
      <section
        aria-label="Fòtres Fidelite ak Prim 5,000 Goud"
        className="rounded-3xl border border-[#0b3c5d]/20 bg-white shadow-xs p-5 text-left"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-left">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                🏆 Fòtres Fidelite (30 Pwen)
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Akimile pwen lè w peye prè oswa patisipe nan sèvis yo pou w genyen Prim 5,000 Goud la.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] text-[#f39c12] text-xs font-extrabold flex items-center gap-1.5 shrink-0 self-start sm:self-center"
          >
            <span>Ouvri / Wè Fonksyònman -&gt;</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Fòtres Fidelite ak Prim 5,000 Goud"
      className="rounded-3xl border-2 border-[#0b3c5d]/15 bg-white shadow-sm overflow-hidden text-left"
    >
      {/* Top Banner (#0b3c5d + #f39c12) */}
      <div className="bg-[#0b3c5d] text-white px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 text-left">
          <div className="w-12 h-12 rounded-2xl bg-[#f39c12] text-[#0b3c5d] flex items-center justify-center shrink-0 shadow-xs">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
              Pwogram Rekonpans Ofisyèl · Objektif {LOYALTY_TARGET_POINTS} Pwen
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold leading-snug">
              🏆 FÒTRES FIDELITE — Rive nan 30 Pwen pou genyen Prim 5,000 Goud !
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-[#f39c12]/40 text-left shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-200">
              Gran Prim Fidelite
            </p>
            <p className="text-lg font-extrabold text-[#f39c12] tabular-nums">
              {formatGoud(LOYALTY_PRIZE_GOUD)} Goud
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="h-10 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center gap-1"
          >
            <span>Fèmen</span>
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-7 space-y-6">
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Kazye Pwen Kliyan + Rules */}
          <div className="lg:col-span-7 space-y-5">
            {/* Kazye Pwen Kliyan */}
            <div className="rounded-2xl border-2 border-[#0b3c5d]/20 bg-slate-50/70 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#f39c12]" />
                  <h3 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                    Kazye Pwen Kliyan
                  </h3>
                </div>
                {user && !isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSubmitForm((v) => !v);
                      setFormError(null);
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] text-[#f39c12] text-xs font-extrabold flex items-center gap-1.5 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{showSubmitForm ? 'Fèmen Fòmilè' : 'Voye Prèv Peman / Konkou'}</span>
                  </button>
                )}
              </div>

              {!user ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-extrabold text-[#0b3c5d]">
                      Konekte pou wè Kazye Pwen pèsonèl ou (0 / 30 Pwen)
                    </p>
                    <p className="text-xs text-slate-600">
                      Tout kliyan ki verifye gen yon kazye fidelite kote ajan yo konfime pwen yo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="h-10 px-4 rounded-xl bg-[#0b3c5d] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#f39c12]" />
                    <span>Konekte Kounye a</span>
                  </button>
                </div>
              ) : isAdmin ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 font-semibold text-left">
                  Ou konekte ak Kont Administrasyon. Kont administrasyon pa antre nan klasman kliyan
                  yo — ale nan Espas Administrasyon &gt; 🛡️ Fidelite &amp; Pwen pou verifye peman
                  kliyan yo.
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Connected Client Name & Score */}
                  <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Kliyan Konekte
                        </p>
                        <p className="text-base font-extrabold text-[#0b3c5d]">
                          {profile?.displayName || user.displayName || user.email}
                        </p>
                      </div>
                      <div className="text-left">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Nòt Fidelite Aktyèl
                        </p>
                        <p className="text-2xl font-extrabold text-[#0b3c5d] tabular-nums">
                          {myPoints} / {LOYALTY_TARGET_POINTS}{' '}
                          <span className="text-sm font-bold text-[#f39c12]">Pwen</span>
                        </p>
                      </div>
                    </div>

                    {/* Visual Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-600">Pwogresyon pou Prim 5,000 Goud la</span>
                        <span className="text-[#0b3c5d] tabular-nums">{pointsPct}%</span>
                      </div>
                      <div className="w-full h-3.5 rounded-full bg-slate-200 overflow-hidden p-0.5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pointsPct}%`,
                            backgroundColor: myQualified ? '#2ecc71' : '#f39c12',
                          }}
                        />
                      </div>
                    </div>

                    {/* Separate counter for demands without loan (0 / 7) */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0b3c5d]">
                          Demann san prè akimile : {myDemands} / {LOYALTY_DEMANDS_THRESHOLD}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          (7 demann verifye = +1 Pwen)
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2ecc71] transition-all duration-500"
                          style={{ width: `${demandsPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Qualified Bright Green Badge at >= 30 Pwen */}
                    {myQualified && (
                      <div className="p-3.5 rounded-2xl bg-[#2ecc71] text-white font-extrabold text-xs sm:text-sm flex items-center gap-2.5 shadow-sm">
                        <Sparkles className="w-5 h-5 shrink-0" />
                        <span>
                          🎉 FELISITASYON ! Ou atenn 30 Pwen — Ou kalifye pou resevwa Prim 5,000 Goud
                          la !
                        </span>
                      </div>
                    )}
                  </div>

                  {formSuccess && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-semibold flex items-start gap-2">
                      <Clock className="w-4 h-4 text-[#f39c12] shrink-0 mt-0.5" />
                      <span>{formSuccess}</span>
                    </div>
                  )}

                  {/* Optional Quick Submission Form to Agent Queue */}
                  {showSubmitForm && (
                    <form
                      onSubmit={(e) => void handleSubmitProof(e)}
                      className="rounded-2xl bg-white border-2 border-[#f39c12]/60 p-4 space-y-3"
                    >
                      <p className="text-xs font-extrabold text-[#0b3c5d]">
                        Soumèt yon Operasyon pou Verifikasyon Ajan (San Pwen Otomatik)
                      </p>

                      <div className="grid sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-[#0b3c5d] mb-1">
                            Tip Operasyon
                          </label>
                          <select
                            value={opType}
                            onChange={(e) =>
                              handleOpTypeChange(e.target.value as LoyaltyOperationType)
                            }
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                          >
                            <option value="demand_no_loan">Demann enskripsyon 157.50 Goud</option>
                            <option value="paid_loan">Prè peye (Peye yon prè nèt)</option>
                            <option value="tournament_finished">
                              Tournoi du Savoir (Fini konpetisyon an)
                            </option>
                            <option value="blocked_savings_finished">
                              Epay Bloke Fini (1 - 12 Mwa)
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-[#0b3c5d] mb-1">Telefòn</label>
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+509 XXXX-XXXX"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200"
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-[#0b3c5d] mb-1">
                            Mwayen Peman
                          </label>
                          <select
                            value={paymentMethod}
                            onChange={(e) =>
                              setPaymentMethod(e.target.value as LoyaltyOperation['paymentMethod'])
                            }
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
                          >
                            <option value="MonCash">MonCash ({MONCASH_NUMBER})</option>
                            <option value="Natcash">Natcash ({NATCASH_NUMBER})</option>
                            <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                            <option value="Biwo Solino">Biwo Solino</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-bold text-[#0b3c5d] mb-1">
                            Kòd Transaksyon / Referans
                          </label>
                          <input
                            type="text"
                            value={transactionCode}
                            onChange={(e) =>
                              setTransactionCode(sanitizeTransactionCodeInput(e.target.value))
                            }
                            placeholder="eg: MC948210"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono-tabular"
                          />
                        </div>

                        <div>
                          <label className="block font-bold text-[#0b3c5d] mb-1">
                            Montan (Goud)
                          </label>
                          <input
                            type="number"
                            min={1}
                            step="0.5"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums font-bold"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center gap-2 text-xs font-bold text-[#0b3c5d] cursor-pointer">
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {receiptPhotoPreview ? 'Foto prèv chaje ✓' : '+ Foto Prèv Resi'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleUploadReceipt(e)}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="submit"
                          disabled={submitting || isWaitingRoomActive}
                          className="h-10 px-4 rounded-xl bg-[#2ecc71] hover:bg-[#27ae60] disabled:bg-slate-400 text-white text-xs font-extrabold flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {isWaitingRoomActive
                              ? `⏳ Sal Datant: Tann ${cooldownSeconds}s...`
                              : submitting
                                ? 'Ap voye...'
                                : 'Voye bay Ajan pou Verifikasyon'}
                          </span>
                        </button>
                      </div>

                      {formError && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{formError}</span>
                        </div>
                      )}
                    </form>
                  )}

                  {/* Client's queued / verified operations */}
                  {myOperations.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-extrabold text-[#0b3c5d]">
                        Dènye Operasyon Fidelite Mwen Yo ({myOperations.length})
                      </p>
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {myOperations.slice(0, 8).map((op) => {
                          const dt = formatTimestampHaiti(op.createdAt);
                          const isConfirmed = op.status === '✅ Kòb Konfime';
                          const isRejected = op.status === '❌ Rejte — Pa gen Pwen';
                          const isReverted = op.status === '↩️ Pwen Retire (Erè Ajan)';
                          return (
                            <div
                              key={op.id}
                              className="p-3 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-extrabold text-[#0b3c5d] break-words">
                                  {getLoyaltyOperationLabel(op.operationType)}
                                  {op.amount > 0 ? (
                                    <>
                                      {' '}
                                      ·{' '}
                                      <span className="tabular-nums">
                                        {formatGoud(op.amount)} Goud
                                      </span>
                                    </>
                                  ) : null}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {op.paymentMethod}
                                  {op.transactionCode ? ` (${op.transactionCode})` : ''}
                                  {dt ? ` · ${dt.dateLabel}` : ''}
                                </p>
                                {isReverted && op.agentNote && (
                                  <p className="text-[11px] text-orange-700 font-semibold mt-0.5">
                                    {op.agentNote}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border shrink-0 flex items-center gap-1 ${
                                    isConfirmed
                                      ? 'bg-emerald-50 text-[#137A4B] border-[#2ecc71]/40'
                                      : isReverted
                                        ? 'bg-orange-50 text-orange-800 border-orange-300'
                                        : isRejected
                                          ? 'bg-red-50 text-red-700 border-red-200'
                                          : 'bg-amber-50 text-amber-800 border-[#f39c12]/40'
                                  }`}
                                >
                                  {isConfirmed ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2ecc71]" />
                                  ) : isReverted ? (
                                    <RotateCcw className="w-3.5 h-3.5 text-orange-600" />
                                  ) : isRejected ? (
                                    <XCircle className="w-3.5 h-3.5 text-red-600" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 text-[#f39c12]" />
                                  )}
                                  <span>{op.status}</span>
                                </span>

                                {isAdmin && (
                                  confirmDeleteKey === `op_${op.id}` ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={deletingKey === `op_${op.id}`}
                                        onClick={() => void handleAdminDeleteOperation(op.id)}
                                        className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[10px] font-extrabold"
                                      >
                                        {deletingKey === `op_${op.id}` ? '...' : 'Wi, Efase'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={deletingKey === `op_${op.id}`}
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold"
                                      >
                                        Non
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(`op_${op.id}`)}
                                      className="px-2 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold flex items-center gap-1"
                                      title="Efase operasyon sa a"
                                    >
                                      <Trash2 className="w-3 h-3 shrink-0" />
                                      <span>Efase</span>
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Règleman Klè pou Jwenn Pwen */}
            <div className="rounded-2xl border border-[#0b3c5d]/15 bg-[#0b3c5d]/[0.03] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0b3c5d]" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
                  Règleman Klè pou Jwenn Pwen
                </h3>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#f39c12] text-[#0b3c5d] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    <strong className="text-[#0b3c5d]">Objektif Prim nan :</strong> Kliyan ki pi
                    aktif nan tout sistèm nan epi ki rive nan 30 Pwen resevwa yon Prim 5,000 Goud.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#2ecc71] text-white font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    <strong className="text-[#0b3c5d]">Prè Peye Nèt :</strong> +1 Pwen sèlman lè ou
                    fin peye yon prè totalman.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#0b3c5d] text-white font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    <strong className="text-[#0b3c5d]">Demann san Prè :</strong> Ou lib pou w fè
                    demann chak semèn oswa plizyè demann nan yon jou. Chak demann fèt youn pa youn ak
                    peman pa l; lè ou akimile plis ke 6 demann (7 demann verifye pa ajan an), ou
                    jwenn +1 Pwen.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#f39c12] text-[#0b3c5d] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    4
                  </span>
                  <span>
                    <strong className="text-[#0b3c5d]">Tournoi du Savoir :</strong> +1 Pwen sèlman
                    lè w fini konpetisyon an nèt (genyen oswa ale jis nan bout). Si w pa fini yon
                    sèvis, ou pa jwenn pwen.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* RIGHT: Public Leaderboard */}
          <div className="lg:col-span-5 rounded-2xl border-2 border-[#f39c12]/40 bg-white p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#f39c12] shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
                  🥇 Top Kliyan ki gen plis Pwen nan Sistèm nan
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#0b3c5d] text-[#f39c12] text-[11px] font-extrabold tabular-nums shrink-0">
                {clientLeaderboard.length} Manm
              </span>
            </div>

            {clientLeaderboard.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-1.5">
                <Medal className="w-7 h-7 text-[#f39c12]" />
                <p className="text-xs font-extrabold text-[#0b3c5d]">
                  Klasman Piblik Fòtres Fidelite
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Poko gen kliyan ki gen pwen valide. Premye kliyan ki peye yon prè nèt, akimile 7
                  demann verifye, oswa fini Tournoi du Savoir ap parèt anlè klasman an!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                {clientLeaderboard.map((item, idx) => {
                  const pct = Math.min(
                    100,
                    Math.round((item.points / LOYALTY_TARGET_POINTS) * 100)
                  );
                  const isMe = user && item.userId === user.uid;
                  const rankColor =
                    idx === 0
                      ? 'bg-[#f39c12] text-[#0b3c5d]'
                      : idx === 1
                        ? 'bg-[#0b3c5d] text-white'
                        : idx === 2
                          ? 'bg-[#2ecc71] text-white'
                          : 'bg-slate-200 text-slate-700';
                  return (
                    <div
                      key={item.userId}
                      className={`p-3.5 rounded-2xl border space-y-2 transition-colors ${
                        isMe
                          ? 'border-[#2ecc71] bg-emerald-50/60'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${rankColor}`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0b3c5d] break-words">
                              {item.displayName} {isMe ? '(Ou)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              Demann san prè akimile : {item.demandsAccumulated} /{' '}
                              {LOYALTY_DEMANDS_THRESHOLD}
                            </p>
                          </div>
                        </div>

                        <div className="text-left shrink-0">
                          <p className="text-sm font-extrabold text-[#0b3c5d] tabular-nums">
                            {item.points} / {LOYALTY_TARGET_POINTS} Pwen
                          </p>
                          {item.points >= LOYALTY_TARGET_POINTS && (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#2ecc71] text-white text-[10px] font-extrabold">
                              🎉 Kalifye 5,000 G
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              item.points >= LOYALTY_TARGET_POINTS ? '#2ecc71' : '#f39c12',
                          }}
                        />
                      </div>

                      {isAdmin && (
                        <div className="pt-1 flex justify-end">
                          {confirmDeleteKey === `prof_${item.userId}` ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-red-700">
                                Efase kazye sa a?
                              </span>
                              <button
                                type="button"
                                disabled={deletingKey === `prof_${item.userId}`}
                                onClick={() =>
                                  void handleAdminDeleteProfile(item.userId, item.displayName)
                                }
                                className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[10px] font-extrabold"
                              >
                                {deletingKey === `prof_${item.userId}` ? '...' : 'Wi, Efase'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingKey === `prof_${item.userId}`}
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-bold"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`prof_${item.userId}`)}
                              className="px-2 py-0.5 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[10px] font-bold flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3 shrink-0" />
                              <span>Efase</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
