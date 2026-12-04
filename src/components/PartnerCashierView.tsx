import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Store,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  executePartnerCashierPaymentAtomic,
  lookupDebitCardTerminalForPartner,
  lookupPartnerDirectoryByCode,
} from '../lib/partners';
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
} from '../lib/security';
import {
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatCardNumberMasked,
  formatGoudDecimal,
  type DebitCardTerminalIndex,
  type DebitCardTransaction,
  type DigitalReceipt,
  type PartnerDirectoryEntry,
} from '../types/fotres';
import { DigitalReceiptModal } from './DigitalReceiptModal';

export const PartnerCashierView: React.FC = () => {
  const { user, setAuthModalOpen } = useAuth();

  // Partner lookup state
  const [partnerCodeInput, setPartnerCodeInput] = useState('');
  const [lookingUpPartner, setLookingUpPartner] = useState(false);
  const [partner, setPartner] = useState<PartnerDirectoryEntry | null>(null);

  // Client Debit Card lookup state
  const [cardLookupInput, setCardLookupInput] = useState('');
  const [lookingUpCard, setLookingUpCard] = useState(false);
  const [terminalCard, setTerminalCard] = useState<DebitCardTerminalIndex | null>(null);

  // Checkout state
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [clientPin4, setClientPin4] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastPayment, setLastPayment] = useState<{
    txn: DebitCardTransaction;
    receipt: DigitalReceipt;
  } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<DigitalReceipt | null>(null);

  // Live Camera QR Scanner
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleLookupPartner = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const lockStatus = checkAuthLockout('partner_code_gate');
    if (lockStatus.locked) {
      setError(
        `🔒 Sekirite : Twòp move Kòd Patnè. Aksè a bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }
    const clean = partnerCodeInput.trim().toUpperCase();
    if (!clean) {
      setError('Antre Kòd Kesye Patnè ou a (egzanp: PAT-2026-001).');
      return;
    }
    setError(null);
    setLookingUpPartner(true);
    try {
      const found = await lookupPartnerDirectoryByCode(clean);
      if (!found) {
        setPartner(null);
        const failRes = recordAuthFailure('partner_code_gate', 3, 15 * 60 * 1000);
        setError(
          failRes.locked
            ? `🔒 Sekirite : 3 move Kòd Patnè echwe. Aksè a bloke pou ${failRes.remainingMinutes} minit.`
            : `Kòd Patnè "${clean}" pa jwenn (${failRes.attemptsLeft} esè ki rete). Verifye kòd ajan biwo Fòtres la te ba ou a.`
        );
      } else {
        clearAuthFailures('partner_code_gate');
        setPartner(found);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erè pandan rechèch Kòd Patnè Biznis la.'
      );
    } finally {
      setLookingUpPartner(false);
    }
  };

  const handleLookupCard = async (rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) {
      setError('Eskane Kòd QR Kat Debi kliyan an oswa antre 16 chif kat la.');
      return;
    }
    setError(null);
    setLookingUpCard(true);
    try {
      const found = await lookupDebitCardTerminalForPartner(clean);
      if (!found) {
        setTerminalCard(null);
        setError(
          'Kat Debi sa a pa jwenn. Eskane Kòd QR kat kliyan an oswa antre tout 16 chif ki sou kat la.'
        );
      } else {
        setTerminalCard(found);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erè pandan verifikasyon Kat Debi kliyan an.'
      );
    } finally {
      setLookingUpCard(false);
    }
  };

  const startCameraScanner = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        'Kamera pa disponib sou aparèy sa a. Sèvi ak "Chaje Foto QR" oswa antre 16 chif kat la.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus('Kamera limen — vize Kòd QR Kat Debi Fòtres kliyan an...');

      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});

        const scanFrame = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !streamRef.current) return;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded && decoded.data) {
                stopCamera();
                setCardLookupInput(decoded.data);
                setCameraStatus('');
                void handleLookupCard(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      }, 80);
    } catch {
      stopCamera();
      setError(
        'Kamera a refize aksè. Ou kapab chaje yon foto Kòd QR la oswa antre 16 chif kat la.'
      );
    }
  };

  const handleUploadQrPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setError('Enposib li foto Kòd QR sa a.');
    };
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded && decoded.data) {
          setCardLookupInput(decoded.data);
          void handleLookupCard(decoded.data);
        } else {
          setError('Okenn Kòd QR pa detekte nan foto a. Eseye yon foto ki pi klè.');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partner) {
      setError('Antre epi konekte ak Kòd Patnè Biznis ou a anvan.');
      return;
    }
    if (partner.status !== 'Aktif') {
      setError('Kont Patnè Biznis sa a sispann tanporèman pa Administrasyon Fòtres.');
      return;
    }
    if (!terminalCard) {
      setError('Eskane Kòd QR Kat Debi kliyan an anvan.');
      return;
    }
    const amt = Number(purchaseAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Antre montan acha kliyan an an Goud.');
      return;
    }
    if (!/^\d{4}$/.test(clientPin4.trim())) {
      setError('Fè kliyan an tape Kòd PIN 4 chif sekrè li a.');
      return;
    }

    const pinLock = checkAuthLockout('partner_terminal_pin');
    if (pinLock.locked) {
      setError(
        `🔒 Sekirite : Twòp move Kòd PIN kliyan. Tèminal kesye a bloke pou ${pinLock.remainingMinutes} minit.`
      );
      return;
    }

    setError(null);
    setProcessing(true);
    try {
      const res = await executePartnerCashierPaymentAtomic({
        partnerCode: partner.partnerCode,
        terminalCard,
        amount: amt,
        pin4: clientPin4.trim(),
      });

      clearAuthFailures('partner_terminal_pin');
      setPartner((prev) =>
        prev
          ? {
              ...prev,
              balanceGoud: res.updatedPartnerBalance,
              totalSalesCount: (prev.totalSalesCount || 0) + 1,
              totalSalesVolumeGoud:
                Math.round(((prev.totalSalesVolumeGoud || 0) + amt) * 100) / 100,
            }
          : prev
      );
      setTerminalCard((prev) =>
        prev ? { ...prev, availableBalanceGoud: res.clientNewBalance } : prev
      );
      setLastPayment({ txn: res.txn, receipt: res.receipt });
      setPurchaseAmount('');
      setClientPin4('');
      setShowPin(false);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erè pandan peman ak Kat Debi Fòtres la.';
      if (/pin|4 chif|kòd/i.test(msg)) {
        const failRes = recordAuthFailure('partner_terminal_pin', 3, 15 * 60 * 1000);
        setError(
          failRes.locked
            ? `🔒 Sekirite : 3 move Kòd PIN echwe. Tèminal kesye a bloke pou ${failRes.remainingMinutes} minit.`
            : `${msg} (${failRes.attemptsLeft} esè ki rete)`
        );
      } else {
        setError(msg);
      }
    } finally {
      setProcessing(false);
    }
  };

  const cardIsReady = Boolean(
    terminalCard &&
      terminalCard.status === 'Aktif' &&
      (terminalCard.activationDepositValidated ||
        Number(terminalCard.initialDepositAmount || 0) >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD)
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0b3c5d] via-[#0B2241] to-[#137A4B] p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-[#f39c12]">
              <Store className="w-3.5 h-3.5" />
              <span>TÈMINAL KOMÈS PATNÈ · KÒD QR + PIN 4 CHIF</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              🛒 KESYE BOUTIK PATNÈ
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              Ankese acha kliyan Fòtres yo dirèkteman ak Kat Debi Dijital yo: antre Kòd Patnè w la,
              eskane Kòd QR kat kliyan an, fè l mete Kòd PIN 4 chif li, epi lajan an ajoute touswit sou balans boutik ou a.
            </p>
          </div>
          {partner && (
            <div className="rounded-2xl bg-white/10 border border-white/20 px-4 py-3 text-right">
              <div className="text-[11px] font-bold text-[#f39c12] uppercase">
                Balans Machann pou Touche Kach
              </div>
              <div className="text-2xl font-extrabold tabular-nums">
                {formatGoudDecimal(partner.balanceGoud)} Goud
              </div>
              <div className="text-[11px] text-emerald-200">
                {partner.totalSalesCount} vant · Kòd: {partner.partnerCode}
              </div>
            </div>
          )}
        </div>
      </div>

      {!user || !user.emailVerified ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-left space-y-4 shadow-xs">
          <Store className="w-10 h-10 text-[#0b3c5d]" />
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[#0b3c5d]">
              {!user
                ? 'Konekte pou W Itilize Kesye Boutik Patnè a'
                : 'Verifye Imèl Kont ou a pou W Itilize Kesye Patnè a'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md">
              {!user
                ? 'Pou sekirite tranzaksyon machann yo ak kliyan yo, konekte ak kont ou anvan w antre Kòd Patnè w la.'
                : 'Pou sekirite tranzaksyon machann yo, tanpri verifye imèl ou oswa konekte ak Google anvan w antre Kòd Patnè w la.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#0b3c5d] hover:bg-[#0B2241] px-6 py-3 text-sm font-extrabold text-[#f39c12] shadow"
          >
            <LogIn className="w-4 h-4" />
            <span>{!user ? 'Konekte / Kreye Kont' : 'Verifye Kont / Konekte ak Google'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Step 1: Enter Partner Cashier Code */}
          <form
            onSubmit={(e) => void handleLookupPartner(e)}
            className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#10b981]">
                  Etap 1 · Idantifikasyon Komèsan
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  🏪 Antre Kòd Kesye Patnè ou a
                </h2>
              </div>
              {partner && (
                <span
                  className={`rounded-xl px-3 py-1 text-xs font-extrabold border ${
                    partner.status === 'Aktif'
                      ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                      : 'bg-red-50 text-[#dc2626] border-red-200'
                  }`}
                >
                  {partner.status === 'Aktif' ? '🟢 Kont Patnè Aktif' : '🔒 Kont Patnè Sispann'}
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={partnerCodeInput}
                onChange={(e) => setPartnerCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex: PAT-2026-001"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono font-extrabold uppercase tracking-wider focus:border-[#0b3c5d] focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookingUpPartner}
                className="h-11 px-5 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
              >
                {lookingUpPartner ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Ouvè Kesye Patnè a</span>
              </button>
            </div>

            {partner && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-extrabold text-sm text-[#0b3c5d]">
                    {partner.businessName} ({partner.businessType})
                  </p>
                  <p className="text-slate-600">
                    Mèt Biznis: <strong>{partner.ownerDisplayName}</strong> · Zòn:{' '}
                    <strong>{partner.addressZone}</strong>
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-slate-500 block">Balans Machann Aktyèl</span>
                  <strong className="text-base font-extrabold text-[#10b981]">
                    {formatGoudDecimal(partner.balanceGoud)} Goud
                  </strong>
                </div>
              </div>
            )}
          </form>

          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#dc2626]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 2: Scan Client Debit Card QR & Checkout */}
          {partner && partner.status === 'Aktif' && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-5 shadow-xs">
              <div className="border-b border-slate-100 pb-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
                  Etap 2 · Eskane Kat Debi Kliyan &amp; Ankese Peman
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  📷 Eskane Kòd QR Kat Debi Fòtres Kliyan an
                </h2>
              </div>

              <div className="grid sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kòd QR Kat Debi oswa 16 Chif Kat Kliyan an
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cardLookupInput}
                      onChange={(e) => setCardLookupInput(e.target.value)}
                      placeholder="Eskane QR oswa tape 16 chif (Ex: 5240881200494829)"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                    <button
                      type="button"
                      disabled={lookingUpCard}
                      onClick={() => void handleLookupCard(cardLookupInput)}
                      className="h-10 px-4 rounded-xl bg-[#0b3c5d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                    >
                      {lookingUpCard ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <QrCode className="w-4 h-4" />
                      )}
                      <span>Verifye Kat</span>
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-5 flex flex-wrap gap-2">
                  {!cameraActive ? (
                    <button
                      type="button"
                      onClick={() => void startCameraScanner()}
                      className="h-10 px-3.5 rounded-xl bg-[#f39c12] hover:bg-amber-500 text-[#0b3c5d] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-4 h-4" />
                      <span>📷 Limen Kamera QR</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="h-10 px-3.5 rounded-xl bg-[#dc2626] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <CameraOff className="w-4 h-4" />
                      <span>Fèmen Kamera</span>
                    </button>
                  )}

                  <label className="h-10 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#0b3c5d] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Chaje Foto QR</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {cameraActive && (
                <div className="rounded-2xl border-2 border-[#f39c12] bg-slate-950 p-3 space-y-2">
                  <p className="text-xs font-bold text-[#f39c12] text-left">{cameraStatus}</p>
                  <div className="relative max-w-sm rounded-xl overflow-hidden bg-black">
                    <video ref={videoRef} playsInline muted className="w-full h-56 object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                </div>
              )}

              {terminalCard && (
                <div className="rounded-2xl border-2 border-[#0b3c5d]/20 bg-slate-50 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0b3c5d] p-4 text-white">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-[#f39c12]">
                        Kat Debi Kliyan · {terminalCard.clientCode}
                      </p>
                      <p className="text-base font-extrabold">{terminalCard.holderName}</p>
                      <p className="font-mono text-xs text-slate-300">
                        {formatCardNumberMasked(terminalCard.cardNumberNormalized)} · Kanè:{' '}
                        {terminalCard.activeKanneTitle || 'Kanè Sabotay'}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-[11px] text-slate-300 block">Balans Disponib</span>
                      <strong className="text-lg font-extrabold text-[#10b981]">
                        {formatGoudDecimal(terminalCard.availableBalanceGoud)} Goud
                      </strong>
                    </div>
                  </div>

                  {!cardIsReady ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-extrabold text-amber-950">
                      ⚠️ Kat Debi kliyan sa a poko aktive oswa li bloke. Règ Fòtres :{' '}
                      {DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}
                    </div>
                  ) : !terminalCard.hasPin ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-extrabold text-amber-950">
                      ⚠️ Kliyan sa a poko kreye Kòd PIN 4 chif li sou telefòn li oswa nan biwo a.
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleCheckout(e)} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Montan Acha a (Goud) *
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={terminalCard.availableBalanceGoud}
                            step="0.01"
                            value={purchaseAmount}
                            onChange={(e) => setPurchaseAmount(e.target.value)}
                            placeholder="Ex: 350"
                            required
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-extrabold text-[#0b3c5d]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Kòd PIN 4 Chif Kliyan an *
                          </label>
                          <div className="relative">
                            <input
                              type={showPin ? 'text' : 'password'}
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={4}
                              value={clientPin4}
                              onChange={(e) =>
                                setClientPin4(e.target.value.replace(/\D/g, '').slice(0, 4))
                              }
                              placeholder="••••"
                              required
                              className="w-full rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-mono tracking-widest"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPin((p) => !p)}
                              aria-label={showPin ? 'Fèmen kòd PIN lan' : 'Ouvè kòd PIN lan'}
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d]"
                            >
                              {showPin ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={processing || terminalCard.availableBalanceGoud <= 0}
                        className="w-full h-12 rounded-2xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow disabled:bg-slate-400"
                      >
                        {processing ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-5 h-5" />
                        )}
                        <span>
                          {processing
                            ? 'Ap Verifye PIN & Ankese Peman an...'
                            : '✅ Ankese Peman Kat Debi a sou Balans Boutik mwen'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {lastPayment && (
                <div className="rounded-3xl border-2 border-[#10b981] bg-emerald-50 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-6 h-6 text-[#10b981]" />
                      <div>
                        <p className="text-xs font-extrabold uppercase text-[#10b981]">
                          Peman Boutik Patnè Konfime!
                        </p>
                        <h3 className="text-base font-extrabold text-[#0b3c5d]">
                          {lastPayment.txn.txnNumber} · +{formatGoudDecimal(lastPayment.txn.amount)} Goud sou Balans Ou
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveReceipt(lastPayment.receipt)}
                      className="h-9 px-3.5 rounded-xl bg-[#0b3c5d] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Wè Resi Dijital</span>
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2 text-xs bg-white rounded-2xl border border-emerald-200 p-3 tabular-nums">
                    <div>
                      <span className="text-slate-500 block">Kliyan / Kat</span>
                      <strong className="text-[#0b3c5d]">
                        {lastPayment.txn.clientName} (•••• {lastPayment.txn.cardLast4})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Montan Ankese</span>
                      <strong className="text-[#10b981]">
                        +{formatGoudDecimal(lastPayment.txn.amount)} Goud
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Nouvo Balans Machann Ou</span>
                      <strong className="text-[#0b3c5d]">
                        {formatGoudDecimal(partner.balanceGoud)} Goud
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {partner && partner.status !== 'Aktif' && (
            <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-sm font-extrabold text-[#dc2626] flex items-center gap-3">
              <CreditCard className="w-6 h-6 shrink-0" />
              <span>
                🔒 Kont Patnè Biznis sa a ({partner.partnerCode}) sispann tanporèman. Ou pa ka ankese peman kounye a. Kontakte Biwo Fòtres la.
              </span>
            </div>
          )}
        </>
      )}

      <DigitalReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
};
