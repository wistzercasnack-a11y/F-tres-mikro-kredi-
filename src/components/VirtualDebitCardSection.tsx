import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
  ZoomIn,
} from 'lucide-react';
import cardHandImg from '../assets/images/fotres_card_hand_clean_1795809193614.webp';
import cardPromoImg from '../assets/images/fotres_card_promo_clean_1795809189330.webp';
import { useAuth } from '../context/AuthContext';
import { ensureClientDebitCard, setClientDebitCardPin } from '../lib/debitCard';
import {
  buildDebitCardQrPayload,
  buildDebitCardWhatsAppAlertUrl,
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatCardNumberMasked,
  formatGoudDecimal,
  generateClientCode,
  generateDebitCardNumber,
  isDebitCardActivated,
  OFFICIAL_LOGO,
  type DebitCardRecord,
  type DebitCardTransaction,
  type KanneSabotay,
} from '../types/fotres';
import { Payment202GuideBox } from './Payment202GuideBox';
import { checkAuthLockout, clearAuthFailures, recordAuthFailure } from '../lib/security';

interface VirtualDebitCardSectionProps {
  kanneList: KanneSabotay[];
  debitCard: DebitCardRecord | null;
  debitTransactions: DebitCardTransaction[];
  onCardUpdated?: (card: DebitCardRecord) => void;
  defaultOpen?: boolean;
}

export const VirtualDebitCardSection: React.FC<VirtualDebitCardSectionProps> = ({
  kanneList,
  debitCard,
  debitTransactions,
  onCardUpdated,
  defaultOpen = false,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [localCard, setLocalCard] = useState<DebitCardRecord | null>(debitCard);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showFullNumber, setShowFullNumber] = useState<boolean>(true);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [initializing, setInitializing] = useState<boolean>(false);

  // PIN Form State
  const [pinFormOpen, setPinFormOpen] = useState<boolean>(false);
  const [currentPin, setCurrentPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [showCurrentPin, setShowCurrentPin] = useState<boolean>(false);
  const [showNewPin, setShowNewPin] = useState<boolean>(false);
  const [showConfirmPin, setShowConfirmPin] = useState<boolean>(false);
  const [pinSaving, setPinSaving] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [promoLightbox, setPromoLightbox] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    setLocalCard(debitCard);
  }, [debitCard]);

  // Compute live total balance across client's Ti Kanè Sabotay ledgers
  const liveKanneBalance = kanneList.reduce(
    (sum, k) => sum + Math.max(0, Number(k.currentBalance || 0)),
    0
  );

  const clientUid = user?.uid || '';
  const holderName =
    localCard?.holderName ||
    profile?.displayName ||
    user?.displayName ||
    user?.email ||
    'Kliyan Fòtres';
  const clientCode =
    localCard?.clientCode ||
    profile?.clientCode ||
    (clientUid ? generateClientCode(clientUid) : 'FMK-DEMO01');
  const deterministic = generateDebitCardNumber(clientUid || 'fotres_demo_card');
  const cardNumber = localCard?.cardNumber || deterministic.cardNumber;
  const last4 = localCard?.last4 || deterministic.last4;
  const qrPayload =
    localCard?.qrPayload ||
    (clientUid ? buildDebitCardQrPayload(clientUid, last4, clientCode) : 'FOTRES-CARD:DEMO');

  const cardActivated = isDebitCardActivated(localCard, liveKanneBalance);
  const isBlocked = localCard?.status === 'Bloke';
  const isPending500Deposit = !isBlocked && !cardActivated;

  // Auto-provision deterministic card doc on Firestore once verified client views their card
  useEffect(() => {
    if (!user || !user.emailVerified || localCard || initializing) return;
    let cancelled = false;
    setInitializing(true);
    void ensureClientDebitCard({
      uid: user.uid,
      clientCode,
      holderName,
      phone: profile?.phone || '',
      kanneList,
    })
      .then((created) => {
        if (!cancelled) {
          setLocalCard(created);
          onCardUpdated?.(created);
        }
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, localCard, initializing, clientCode, holderName, profile?.phone, kanneList, onCardUpdated]);

  // Generate crisp QR Code PNG DataURL from qrPayload
  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0b3c5d',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setPinError(null);
    setPinSuccess(null);

    if (!/^\d{4}$/.test(newPin.trim())) {
      setPinError('Nouvo Kòd PIN lan dwe gen egzakteman 4 chif (egz: 4829).');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinError('De Kòd PIN yo pa menm. Re-tape yo pou konfime.');
      return;
    }

    if (!cardActivated) {
      setPinError(DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE);
      return;
    }

    const lockStatus = checkAuthLockout('debit_pin');
    if (lockStatus.locked) {
      setPinError(
        `🔒 Sekirite : Twòp move tantativ Kòd PIN. Kont lan bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }

    setPinSaving(true);
    try {
      const updated = await setClientDebitCardPin({
        uid: user.uid,
        clientCode,
        holderName,
        phone: profile?.phone || '',
        newPin4: newPin.trim(),
        currentPin4: localCard?.hasPin ? currentPin.trim() : undefined,
        kanneList,
      });
      clearAuthFailures('debit_pin');
      setLocalCard(updated);
      onCardUpdated?.(updated);
      setPinSuccess(
        '✅ Kòd PIN 4 chif sekrè ou a sove ak sekirite PBKDF2 SHA-256! Ou ka sèvi ak kat ou nan biwo a ak boutik patnè yo.'
      );
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setShowCurrentPin(false);
      setShowNewPin(false);
      setShowConfirmPin(false);
      setPinFormOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erè pandan sove Kòd PIN lan.';
      if (localCard?.hasPin) {
        const fail = recordAuthFailure('debit_pin', 3, 15 * 60 * 1000);
        if (fail.locked) {
          setPinError(
            `🔒 Sekirite : Ou echwe 3 fwa. Chanjman Kòd PIN bloke pou ${fail.remainingMinutes} minit.`
          );
        } else {
          setPinError(`${msg} (Rete ${fail.attemptsLeft} esè anvan blokaj 15 minit.)`);
        }
      } else {
        setPinError(msg);
      }
    } finally {
      setPinSaving(false);
    }
  };

  const renderPromoShowcase = () => (
    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-slate-50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C9931B]">
            Galri Ofisyèl Kat Debi Fòtres Mikro Kredi
          </p>
          <h3 className="text-sm sm:text-base font-extrabold text-[#0b3c5d]">
            Kat Debi Ofisyèl Fòtres · Depo Aktivasyon: 500 HTG
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-[#0b3c5d] text-[#f39c12] text-[11px] font-extrabold">
          Peze imaj la pou gade l pi gwo
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() =>
            setPromoLightbox({
              src: cardPromoImg,
              title: 'Kòmande Kat Debi Fòtres Ou a',
              subtitle: 'Fòtres Mikro Kredi S.A. · Depo Aktivasyon: 500 HTG (@fotresmikrokredi)',
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-md transition-all text-left"
        >
          <img
            src={cardPromoImg}
            alt="Kòmande Kat Debi Fòtres Mikro Kredi — Depo Aktivasyon 500 HTG"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full aspect-[3/4] object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
          />
          <div className="p-3 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#0b3c5d]">
                Kòmande Kat Fòtres Ou a
              </p>
              <p className="text-[11px] text-slate-600">
                Aktivasyon ak premye depo 500 HTG nan biwo a
              </p>
            </div>
            <span className="w-8 h-8 rounded-xl bg-slate-100 text-[#0b3c5d] flex items-center justify-center shrink-0">
              <ZoomIn className="w-4 h-4" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setPromoLightbox({
              src: cardHandImg,
              title: 'Kat Debi Fòtres Mikro Kredi',
              subtitle: 'Sèvis Kat Debi Ofisyèl Fòtres Mikro Kredi (@fotresmikrokredi)',
            })
          }
          className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-md transition-all text-left"
        >
          <img
            src={cardHandImg}
            alt="Kat Debi Fòtres Mikro Kredi nan men kliyan"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full aspect-[3/4] object-cover object-center group-hover:scale-[1.02] transition-transform duration-300"
          />
          <div className="p-3 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#0b3c5d]">
                Kat Debi Fòtres Mikro Kredi
              </p>
              <p className="text-[11px] text-slate-600">
                Sekirize pou peman nan biwo ak boutik patnè yo
              </p>
            </div>
            <span className="w-8 h-8 rounded-xl bg-slate-100 text-[#0b3c5d] flex items-center justify-center shrink-0">
              <ZoomIn className="w-4 h-4" />
            </span>
          </div>
        </button>
      </div>
    </div>
  );

  const renderPromoLightbox = () =>
    promoLightbox && (
      <div
        className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        onClick={() => setPromoLightbox(null)}
      >
        <div
          className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100">
            <div>
              <h4 className="text-sm font-extrabold text-[#0b3c5d]">{promoLightbox.title}</h4>
              <p className="text-[11px] text-slate-500">{promoLightbox.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setPromoLightbox(null)}
              aria-label="Fèmen"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="bg-slate-50 p-3 flex items-center justify-center">
            <img
              src={promoLightbox.src}
              alt={promoLightbox.title}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      </div>
    );

  if (!isOpen) {
    return (
      <section
        aria-label="Kat Debi Fòtres Vityèl"
        className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs text-left"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
          <div className="flex items-start sm:items-center gap-3.5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  Kat Debi Vityèl Fòtres Mikro Kredi
                </h2>
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-[#f39c12]/60 text-[#0b3c5d] text-[11px] font-extrabold">
                  Depo Min 500 G
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Kat dijital ak Kòd QR inik + PIN 4 chif pou retire kòb nan biwo oswa peye nan boutik patnè.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span>Ouvri / Wè Fonksyònman</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section
        aria-label="Kat Debi Fòtres Vityèl"
        className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
                Kat Debi Vityèl Fòtres (Kòd QR + PIN 4 Chif)
              </h2>
              <p className="text-xs text-slate-600">
                Konekte sou kont ou pou wè pwòp Kat Debi Dijital ou, Kòd QR inik ou, epi kreye Kòd PIN 4 chif ou.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold whitespace-nowrap shrink-0"
            >
              Konekte pou Wè Kat Ou
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="h-10 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
              <span>Fèmen</span>
            </button>
          </div>
        </div>

        {renderPromoShowcase()}
        {renderPromoLightbox()}
      </section>
    );
  }

  return (
    <section
      aria-label="Kat Debi Fòtres Vityèl"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#10b981]">
              Espas Kliyan · Kat Debi Dijital &amp; Kòd QR
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
              Kat Debi Vityèl Fòtres Mikro Kredi
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Montre Kòd QR sa a nan biwo Delmas 24 / Solino oswa nan boutik patnè pou w retire oswa peye ak balans Kanè w la.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border ${
              isBlocked
                ? 'bg-red-50 text-[#dc2626] border-red-200'
                : isPending500Deposit
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-emerald-50 text-[#10b981] border-emerald-200'
            }`}
          >
            <span>
              {isBlocked
                ? '🔴 Bloke'
                : isPending500Deposit
                  ? '🟠 Ap Tann Depo 500G'
                  : '🟢 Aktif'}
            </span>
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${
              localCard?.hasPin
                ? 'bg-emerald-50 text-[#10b981] border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{localCard?.hasPin ? 'PIN 4 Chif Aktive ✅' : 'Poko Gen PIN 4 Chif ⚠️'}</span>
          </span>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="h-9 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
            <span>Fèmen</span>
          </button>
        </div>
      </div>

      {/* Mandatory 500.00 Goud Activation Rule Banner */}
      <div
        className={`rounded-2xl border-2 p-4 text-xs sm:text-sm space-y-1.5 ${
          isPending500Deposit
            ? 'border-[#f39c12] bg-amber-50 text-amber-950'
            : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
        }`}
      >
        <p className="font-extrabold flex items-center gap-2 text-[#0b3c5d]">
          <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0" />
          <span>{DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}</span>
        </p>
        <p className="text-xs text-slate-700 leading-relaxed">
          {isPending500Deposit ? (
            <>
              🔒 <strong>Kat Debi w la poko aktive pou tranzaksyon.</strong> Depo aktyèl ou se{' '}
              <strong className="tabular-nums">{formatGoudDecimal(liveKanneBalance)} Goud</strong> sou{' '}
              <strong>{formatGoudDecimal(DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD)} Goud</strong> minimòm obligatwa. Pase nan biwo Delmas 24 oswa Solino pou ajan an valide premye depo 500.00 Goud la — kòb sa a rete disponib nèt sou balans kat ou pou retrè oswa acha ou yo!
            </>
          ) : (
            <>
              ✅ <strong>Kat Debi ou aktive ak siksè!</strong> Premye depo 500.00 Goud la valide epi lajan w lan rete disponib nèt sou balans kat ou pou retrè nan biwo oswa acha nan boutik patnè yo.
            </>
          )}
        </p>
      </div>

      {localCard?.status === 'Bloke' && (
        <div className="rounded-2xl border-2 border-[#dc2626] bg-red-50 p-3.5 text-xs sm:text-sm font-extrabold text-[#dc2626] flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>
            🔴 Kat Debi sa a sispann/bloke pou sekirite pa Direksyon Fòtres Mikro Kredi. Okenn retrè oswa
            peman pa ka fèt ak li jiskaske direksyon an debloke l nan biwo Delmas 24 oswa Solino.
          </span>
        </div>
      )}

      {/* Card Visual + QR Code Side by Side */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Virtual Card */}
        <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#0b3c5d] via-[#0B2241] to-[#06182c] text-white p-5 sm:p-6 shadow-xl border border-[#f39c12]/30 relative overflow-hidden flex flex-col justify-between min-h-[230px]">
          <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#f39c12]/10 pointer-events-none" />
          <div className="absolute -left-10 -bottom-14 w-40 h-40 rounded-full bg-[#10b981]/10 pointer-events-none" />

          {/* Top Row: Brand & Balance */}
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src={OFFICIAL_LOGO}
                alt="Logo Fòtres Mikro Kredi"
                className="w-10 h-10 rounded-xl bg-white p-1 object-contain border border-[#f39c12]/40 shrink-0"
              />
              <div>
                <p className="text-xs font-extrabold tracking-wide text-[#f39c12]">
                  FÒTRES MIKRO KREDI
                </p>
                <p className="text-[10px] text-slate-300 font-semibold">
                  KAT DEBI DIJITAL TI KANÈ
                </p>
              </div>
            </div>

            <div className="text-left">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Balans Kanè Disponib
              </p>
              <p className="text-lg sm:text-xl font-extrabold text-[#10b981] tabular-nums">
                {formatGoudDecimal(liveKanneBalance)} G
              </p>
            </div>
          </div>

          {/* Chip & 16-digit Number */}
          <div className="relative my-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-8 rounded-lg bg-gradient-to-br from-[#f39c12] to-[#d97706] border border-amber-200/60 flex items-center justify-center shadow-inner">
                <div className="w-7 h-5 rounded-sm border border-[#0b3c5d]/35 grid grid-cols-2 gap-px p-0.5" />
              </div>
              <button
                type="button"
                onClick={() => setShowFullNumber((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-bold text-slate-200"
              >
                {showFullNumber ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showFullNumber ? 'Kache Chif yo' : 'Montre Tout 16 Chif'}</span>
              </button>
            </div>

            <p className="font-mono text-lg sm:text-2xl font-extrabold tracking-[0.16em] text-white tabular-nums">
              {showFullNumber ? cardNumber : formatCardNumberMasked(cardNumber)}
            </p>
          </div>

          {/* Holder Name & Client Code */}
          <div className="relative flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-white/10">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Non Mèt Kat la
              </p>
              <p className="text-sm font-extrabold text-white uppercase tracking-wide">
                {holderName}
              </p>
            </div>
            <div className="text-left">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Kòd Kliyan ·{' '}
                {isBlocked
                  ? '🔴 Kat Bloke'
                  : isPending500Deposit
                    ? '🟠 Ap Tann Depo 500G'
                    : '🟢 Kat Aktif'}
              </p>
              <p className="font-mono text-xs font-extrabold text-[#f39c12]">
                {clientCode} · 4 Dènye Chif: {last4}
              </p>
            </div>
          </div>
        </div>

        {/* Scannable QR Box */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-slate-50 p-5 flex flex-col items-start justify-between text-left space-y-3">
          <div className="space-y-0.5 text-left">
            <p className="text-xs font-extrabold text-[#0b3c5d] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#f39c12]" />
              <span>Kòd QR Inik pou Eskane</span>
            </p>
            <p className="text-[11px] text-slate-500">
              Ajan Biwo a oswa Boutik Patnè a ap eskane kòd sa a
            </p>
          </div>

          <div className="bg-white p-3 rounded-2xl border-2 border-[#0b3c5d]/15 shadow-xs">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Kòd QR Kat Debi Fòtres ${last4}`}
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain"
              />
            ) : (
              <div className="w-36 h-36 flex items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            )}
          </div>

          <div className="w-full flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(cardNumber);
                setCopiedCode(true);
                window.setTimeout(() => setCopiedCode(false), 2000);
              }}
              className="flex-1 h-9 px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-[#0b3c5d] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#10b981]" />
                  <span>Nimewo Kopye!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Kopye 16 Chif</span>
                </>
              )}
            </button>
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`kat-debi-fotres-${last4}.png`}
                className="flex-1 h-9 px-3 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Telechaje QR</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* PIN Creation / Update Controls */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock className="w-5 h-5 text-[#0b3c5d] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-extrabold text-[#0b3c5d]">
                Sekirite Kat Debi : Kòd PIN 4 Chif Sekrè
              </h3>
              <p className="text-xs text-slate-600">
                {localCard?.hasPin
                  ? 'Ou deja gen yon Kòd PIN 4 chif aktive. Pa pataje l ak pèsonn, menm ak ajan.'
                  : 'Kreye Kòd PIN 4 chif pa w kounye a pou w ka retire kòb nan biwo oswa peye nan boutik patnè.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isPending500Deposit || isBlocked}
            onClick={() => {
              setPinFormOpen((prev) => !prev);
              setPinError(null);
              setPinSuccess(null);
            }}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>
              {isPending500Deposit
                ? '🔒 Depo 500.00 Goud Obligatwa Anvan PIN'
                : localCard?.hasPin
                  ? 'Chanje Kòd PIN 4 Chif'
                  : 'Kreye Kòd PIN 4 Chif Mwen'}
            </span>
          </button>
        </div>

        {isPending500Deposit && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#f39c12] shrink-0" />
            <span>
              Kreyasyon Kòd PIN ak aktivasyon Kat Debi a bloke jiskaske ajan biwo a valide premye depo 500.00 Goud ou a (100 Dola Ayisyen).
            </span>
          </div>
        )}

        {pinSuccess && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-[#10b981] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pinSuccess}</span>
          </div>
        )}

        {pinError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#dc2626] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pinError}</span>
          </div>
        )}

        {!isPending500Deposit && !isBlocked && (pinFormOpen || !localCard?.hasPin) && (
          <form onSubmit={(e) => void handleSavePin(e)} className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                Peze ikòn je a (👁️) nan chak kazye pou w <strong className="text-[#0b3c5d]">ouvè</strong> oswa{' '}
                <strong className="text-[#0b3c5d]">fèmen</strong> kòd PIN lan pou moun pa wè l.
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !(showNewPin && showConfirmPin && (!localCard?.hasPin || showCurrentPin));
                  setShowCurrentPin(next);
                  setShowNewPin(next);
                  setShowConfirmPin(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-[#0b3c5d]"
              >
                {showNewPin && showConfirmPin && (!localCard?.hasPin || showCurrentPin) ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-[#dc2626]" />
                    <span>Fèmen Tout Kòd Yo</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#10b981]" />
                    <span>Ouvè Pou Wè Kòd Yo</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid sm:grid-cols-4 gap-3 items-end">
              {localCard?.hasPin && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ansyen PIN (4 chif) *
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPin((prev) => !prev)}
                      aria-label={showCurrentPin ? 'Fèmen ansyen kòd PIN lan' : 'Ouvè ansyen kòd PIN lan'}
                      title={showCurrentPin ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-slate-100"
                    >
                      {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nouvo Kòd PIN (4 chif) *
                </label>
                <div className="relative">
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={showNewPin ? 'Ex: 4829' : '••••'}
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin((prev) => !prev)}
                    aria-label={showNewPin ? 'Fèmen nouvo kòd PIN lan' : 'Ouvè nouvo kòd PIN lan'}
                    title={showNewPin ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-slate-100"
                  >
                    {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Konfime Kòd PIN lan *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={showConfirmPin ? 'Re-tape 4 chif' : '••••'}
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPin((prev) => !prev)}
                    aria-label={showConfirmPin ? 'Fèmen konfimasyon kòd PIN lan' : 'Ouvè konfimasyon kòd PIN lan'}
                    title={showConfirmPin ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-slate-100"
                  >
                    {showConfirmPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={pinSaving}
                className="h-10 rounded-xl bg-[#10b981] hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 px-4 disabled:opacity-60"
              >
                {pinSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{pinSaving ? 'Ap Sove PIN...' : 'Anrejistre Kòd PIN'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      <Payment202GuideBox amountLabel="500.00 Goud" />

      {/* Debit Card Transaction History (#TXN-XXXX) */}
      {debitTransactions.length > 0 && (
        <div className="space-y-3 pt-1">
          <h3 className="text-sm font-extrabold text-[#0b3c5d] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#10b981]" />
            <span>Dènye Operasyon Kat Debi Mwen Yo ({debitTransactions.length})</span>
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {debitTransactions.slice(0, 6).map((txn) => (
              <div
                key={txn.id}
                className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-[#0b3c5d]">{txn.txnNumber}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-red-50 text-[#dc2626] font-extrabold tabular-nums">
                    -{formatGoudDecimal(txn.amount)} G
                  </span>
                </div>
                <p className="font-bold text-[#0b3c5d]">
                  {txn.mode} {txn.merchantName ? `· ${txn.merchantName}` : ''}
                </p>
                <p className="text-slate-600 tabular-nums">
                  Nouvo Balans: <strong className="text-[#10b981]">{formatGoudDecimal(txn.newBalance)} G</strong> ·{' '}
                  {txn.dateLabel} ({txn.timeLabel})
                </p>
                <a
                  href={buildDebitCardWhatsAppAlertUrl(txn.clientPhone, txn)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#10b981] hover:bg-emerald-600 text-white px-3 py-1.5 text-[11px] font-extrabold"
                >
                  <span>📲 Alèt WhatsApp ({txn.txnNumber})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Fòtres Branded Promotional Debit Card Gallery */}
      {renderPromoShowcase()}
      {renderPromoLightbox()}
    </section>
  );
};
