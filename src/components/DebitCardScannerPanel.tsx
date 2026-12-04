import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  QrCode,
  Search,
  ShieldCheck,
  Store,
  Upload,
} from 'lucide-react';
import {
  ensureClientDebitCard,
  lookupDebitCardsForAgent,
  recordDebitCardTransactionAtomic,
  setClientDebitCardPin,
  validateInitial500DepositAndActivateCardByStaff,
} from '../lib/debitCard';
import { fetchClientBundle } from '../lib/scalability';
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
  sanitizeTextInput,
} from '../lib/security';
import {
  buildDebitCardWhatsAppAlertUrl,
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatCardNumberMasked,
  formatGoudDecimal,
  isDebitCardActivated,
  type AgentContract,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DebitCardTransactionMode,
  type DigitalReceipt,
  type KanneSabotay,
  type UserProfile,
} from '../types/fotres';

interface DebitCardScannerPanelProps {
  agentContract: AgentContract;
  selectedClient: UserProfile | null;
  onClientLoaded?: (client: UserProfile) => void;
  onReceiptCreated?: (receipt: DigitalReceipt) => void;
}

export const DebitCardScannerPanel: React.FC<DebitCardScannerPanelProps> = ({
  agentContract,
  selectedClient,
  onReceiptCreated,
}) => {
  const [mode, setMode] = useState<DebitCardTransactionMode>('Retrè Kach nan Biwo');
  const [merchantName, setMerchantName] = useState<string>('Boutik Patnè Fòtres');
  const [lookupInput, setLookupInput] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [lookupMatches, setLookupMatches] = useState<DebitCardRecord[]>([]);
  const [activeCard, setActiveCard] = useState<DebitCardRecord | null>(null);
  const [clientKannes, setClientKannes] = useState<KanneSabotay[]>([]);
  const [selectedKanneId, setSelectedKanneId] = useState<string>('');
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(0);

  const [amountInput, setAmountInput] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [showPinInput, setShowPinInput] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTxn, setLastTxn] = useState<DebitCardTransaction | null>(null);

  // Office Walk-in PIN Setup helper (when client hasn't created a PIN yet)
  const [setupPin, setSetupPin] = useState<string>('');
  const [setupPinConfirm, setSetupPinConfirm] = useState<string>('');
  const [showSetupPin, setShowSetupPin] = useState<boolean>(false);
  const [showSetupPinConfirm, setShowSetupPinConfirm] = useState<boolean>(false);
  const [savingSetupPin, setSavingSetupPin] = useState<boolean>(false);
  const [activating500, setActivating500] = useState<boolean>(false);

  // Live Camera QR Scanner State
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraStatus, setCameraStatus] = useState<string>('');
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
    return () => {
      stopCamera();
    };
  }, []);

  const loadCardAndKannes = async (card: DebitCardRecord) => {
    setActiveCard(card);
    setError(null);
    setLastTxn(null);
    setPinInput('');
    try {
      const bundle = await fetchClientBundle(card.userId);
      setClientKannes(bundle.kanneList);
      setLoyaltyPoints(bundle.loyalty?.points || 0);
      const firstActive =
        bundle.kanneList.find((k) => Number(k.currentBalance || 0) > 0) || bundle.kanneList[0];
      setSelectedKanneId(firstActive ? firstActive.id : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan chajman balans Kanè kliyan an.');
    }
  };

  const handleLookupString = async (rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) {
      setError('Antre 4 dènye chif kat la (XXXX) oswa eskane yon Kòd QR Fòtres.');
      return;
    }
    setError(null);
    setSearching(true);
    setLookupMatches([]);
    try {
      const matches = await lookupDebitCardsForAgent(clean);
      if (matches.length === 0) {
        setError(`Okenn Kat Debi pa jwenn pou "${clean}". Verifye 4 dènye chif yo oswa Kòd QR la.`);
      } else if (matches.length === 1) {
        await loadCardAndKannes(matches[0]);
      } else {
        setLookupMatches(matches);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan rechèch Kat Debi a.');
    } finally {
      setSearching(false);
    }
  };

  const handleLoadActiveClientCard = async () => {
    if (!selectedClient) return;
    setError(null);
    setSearching(true);
    try {
      const card = await ensureClientDebitCard({
        uid: selectedClient.uid,
        clientCode: selectedClient.clientCode,
        holderName: selectedClient.displayName,
        phone: selectedClient.phone,
      });
      await loadCardAndKannes(card);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan chajman kat kliyan an.');
    } finally {
      setSearching(false);
    }
  };

  const startCameraScanner = async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Kamera pa disponib sou navigatè sa a. Sèvi ak "Chaje Foto QR" oswa 4 dènye chif yo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStatus('Kamera limen — vize Kòd QR Kat Debi kliyan an...');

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
                setLookupInput(decoded.data);
                setCameraStatus('');
                void handleLookupString(decoded.data);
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
        'Kamera a refize aksè oswa pa disponib. Ou ka chaje foto Kòd QR la oswa tape 4 dènye chif kat la.'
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
        if (!ctx) {
          setError('Canvas pa disponib.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded && decoded.data) {
          setLookupInput(decoded.data);
          void handleLookupString(decoded.data);
        } else {
          setError('Okenn Kòd QR pa detekte nan foto a. Eseye yon foto ki pi klè oswa tape 4 dènye chif kat la.');
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  };

  const handleValidate500AndActivate = async () => {
    if (!activeCard) return;
    setError(null);
    setActivating500(true);
    try {
      const updated = await validateInitial500DepositAndActivateCardByStaff({
        card: activeCard,
        kanneList: clientKannes,
        staffName: agentContract.agentCode,
        confirmedDepositGoud: totalClientBalance,
      });
      setActiveCard(updated);
      await loadCardAndKannes(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erè pandan validasyon premye depo 500.00 Goud pou aktive Kat Debi a.'
      );
    } finally {
      setActivating500(false);
    }
  };

  const handleOfficeSetClientPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    setError(null);
    if (!/^\d{4}$/.test(setupPin.trim())) {
      setError('Kòd PIN lan dwe gen 4 chif egzakteman.');
      return;
    }
    if (setupPin.trim() !== setupPinConfirm.trim()) {
      setError('De Kòd PIN yo pa menm.');
      return;
    }
    setSavingSetupPin(true);
    try {
      const updated = await setClientDebitCardPin({
        uid: activeCard.userId,
        clientCode: activeCard.clientCode,
        holderName: activeCard.holderName,
        phone: activeCard.phone,
        newPin4: setupPin.trim(),
        skipCurrentPinCheck: !activeCard.hasPin,
        kanneList: clientKannes,
      });
      setActiveCard(updated);
      setSetupPin('');
      setSetupPinConfirm('');
      setShowSetupPin(false);
      setShowSetupPinConfirm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan kreye PIN kliyan an.');
    } finally {
      setSavingSetupPin(false);
    }
  };

  const handleProcessTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) {
      setError('Eskane Kòd QR la oswa chèche Kat Debi kliyan an anvan.');
      return;
    }
    const chosenKanne = clientKannes.find((k) => k.id === selectedKanneId);
    if (!chosenKanne) {
      setError('Kliyan an dwe gen yon Ti Kanè Sabotay aktif ak lajan ladan l.');
      return;
    }
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Antre yon montan valab an Goud.');
      return;
    }
    if (!/^\d{4}$/.test(pinInput.trim())) {
      setError('Fè kliyan an tape Kòd PIN 4 chif sekrè li a.');
      return;
    }

    const lockStatus = checkAuthLockout('debit_terminal_pin');
    if (lockStatus.locked) {
      setError(
        `🔒 Sekirite : Twòp move Kòd PIN Kat Debi. Tèminal la bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const cleanMerchant = sanitizeTextInput(merchantName, 120) || 'Boutik Patnè Fòtres';
      const res = await recordDebitCardTransactionAtomic({
        card: activeCard,
        kanne: chosenKanne,
        pin4: pinInput.trim(),
        amount: amt,
        mode,
        merchantName: cleanMerchant,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        loyaltyPoints,
      });

      clearAuthFailures('debit_terminal_pin');
      setLastTxn(res.txn);
      setAmountInput('');
      setPinInput('');
      setShowPinInput(false);
      await loadCardAndKannes(activeCard);
      setLastTxn(res.txn);
      onReceiptCreated?.(res.receipt);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erè pandan operasyon Kat Debi a.';
      if (/pin|4 chif|kòd/i.test(msg)) {
        const failRes = recordAuthFailure('debit_terminal_pin', 3, 15 * 60 * 1000);
        setError(
          failRes.locked
            ? `🔒 Sekirite : 3 move Kòd PIN echwe. Tèminal Kat Debi a bloke pou ${failRes.remainingMinutes} minit.`
            : `${msg} (${failRes.attemptsLeft} esè ki rete)`
        );
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const chosenKanne = clientKannes.find((k) => k.id === selectedKanneId) || null;
  const totalClientBalance = clientKannes.reduce(
    (sum, k) => sum + Math.max(0, Number(k.currentBalance || 0)),
    0
  );
  const cardIsActivated = activeCard
    ? isDebitCardActivated(activeCard, totalClientBalance)
    : false;
  const cardIsBlocked = activeCard?.status === 'Bloke';

  return (
    <div className="space-y-5">
      {/* Scanner & Mode Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#10b981]">
              Tèminal Kat Debi Fòtres · Kòd QR &amp; PIN 4 Chif
            </p>
            <h3 className="text-lg font-extrabold text-[#0b3c5d]">
              📷 Eskane / Sèvi ak Kat Debi Kliyan
            </h3>
          </div>

          {/* Operation Mode Toggle */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('Retrè Kach nan Biwo')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                mode === 'Retrè Kach nan Biwo'
                  ? 'bg-[#0b3c5d] text-[#f39c12] shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>💵 Retrè Kach nan Biwo</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('Peman Boutik Patnè')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all ${
                mode === 'Peman Boutik Patnè'
                  ? 'bg-[#10b981] text-white shadow'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>🛒 Peman Boutik Patnè</span>
            </button>
          </div>
        </div>

        {/* Scanner Actions Row */}
        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Antre 4 Dènye Chif Kat la (XXXX) oswa Kòd QR la
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Ex: 4829 oswa 5240 8812 0049 4829"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <button
                type="button"
                disabled={searching}
                onClick={() => void handleLookupString(lookupInput)}
                className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Chèche Kat</span>
              </button>
            </div>
          </div>

          <div className="sm:col-span-6 flex flex-wrap gap-2">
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

            {selectedClient && (
              <button
                type="button"
                onClick={() => void handleLoadActiveClientCard()}
                className="h-10 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#10b981] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                <span>Kat {selectedClient.displayName.split(' ')[0]}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Camera Video */}
        {cameraActive && (
          <div className="rounded-2xl border-2 border-[#f39c12] bg-slate-950 p-3 space-y-2">
            <p className="text-xs font-bold text-[#f39c12] text-left">{cameraStatus}</p>
            <div className="relative max-w-sm rounded-xl overflow-hidden bg-black">
              <video ref={videoRef} playsInline muted className="w-full h-56 object-cover" />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          </div>
        )}

        {/* Multiple matches selector */}
        {lookupMatches.length > 1 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 space-y-2">
            <p className="text-xs font-extrabold text-amber-900">
              Plizyè kat gen menm 4 dènye chif sa yo — chwazi mèt kat la:
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {lookupMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setLookupMatches([]);
                    void loadCardAndKannes(m);
                  }}
                  className="text-left rounded-xl border border-amber-300 bg-white p-2.5 hover:bg-amber-100/50 text-xs"
                >
                  <p className="font-extrabold text-[#0b3c5d]">{m.holderName}</p>
                  <p className="font-mono text-slate-600">
                    {formatCardNumberMasked(m.cardNumber)} · {m.clientCode}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#dc2626]">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loaded Card Checkout Form */}
      {activeCard && (
        <div className="rounded-3xl border-2 border-[#0b3c5d]/20 bg-white p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0b3c5d] to-[#0B2241] p-4 text-white">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#f39c12]">
                Kat Debi Verifye · {activeCard.clientCode}
              </p>
              <p className="text-base sm:text-lg font-extrabold">{activeCard.holderName}</p>
              <p className="font-mono text-xs text-slate-300">
                {formatCardNumberMasked(activeCard.cardNumber)} · Tel: {activeCard.phone || 'N/A'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                  cardIsBlocked
                    ? 'bg-[#dc2626] text-white'
                    : cardIsActivated
                      ? 'bg-[#10b981] text-white'
                      : 'bg-amber-400 text-[#0b3c5d]'
                }`}
              >
                {cardIsBlocked
                  ? '🔴 Kat Bloke'
                  : cardIsActivated
                    ? '🟢 Kat Aktive (500G+)'
                    : '🟠 Ap Tann Depo 500.00 Goud'}
              </span>
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                  activeCard.hasPin
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#f39c12] text-[#0b3c5d]'
                }`}
              >
                {activeCard.hasPin ? 'PIN 4 Chif Aktive ✅' : 'Poko Gen PIN 4 Chif ⚠️'}
              </span>
            </div>
          </div>

          {!cardIsBlocked && !cardIsActivated && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3">
              <p className="text-xs sm:text-sm font-extrabold text-amber-950">
                🔒 {DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                <span>
                  Balans Kanè aktyèl kliyan an :{' '}
                  <strong className="text-[#0b3c5d]">
                    {formatGoudDecimal(totalClientBalance)} Goud
                  </strong>{' '}
                  (Minimòm obligatwa : {formatGoudDecimal(DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD)} Goud)
                </span>
                <button
                  type="button"
                  disabled={activating500 || totalClientBalance < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD}
                  onClick={() => void handleValidate500AndActivate()}
                  className="h-10 px-4 rounded-xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-xs inline-flex items-center gap-1.5 disabled:bg-slate-400"
                >
                  {activating500 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>
                    {activating500
                      ? 'Ap Aktive Kat la...'
                      : '✅ Valide Premye Depo 500.00 Goud & Aktive Kat Debi'}
                  </span>
                </button>
              </div>
              {totalClientBalance < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD && (
                <p className="text-[11px] font-bold text-[#dc2626]">
                  ⚠️ Kliyan an poko gen 500.00 Goud sou Kanè li. Fè yon premye depo minimòm 500.00 Goud nan onglet Kanè Sabotay anvan w aktive kat li (500.00 Goud la ap rete sou balans kat li).
                </p>
              )}
            </div>
          )}

          {/* If client doesn't have a 4-digit PIN yet, allow setting it with client right in the office once 500G deposit validated */}
          {cardIsBlocked ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-extrabold text-[#dc2626]">
              🔴 Kat Debi sa a bloke pa Administrasyon an. Kontakte direksyon an anvan nenpòt tranzaksyon.
            </div>
          ) : !cardIsActivated ? null : !activeCard.hasPin ? (
            <form
              onSubmit={(e) => void handleOfficeSetClientPin(e)}
              className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3"
            >
              <p className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#f39c12]" />
                <span>
                  Kliyan sa a poko kreye Kòd PIN 4 chif li. Fè kliyan an tape PIN sekrè pa l la isit la pou aktive kat la:
                </span>
              </p>
              <div className="grid sm:grid-cols-3 gap-2.5 items-end">
                <div className="relative">
                  <input
                    type={showSetupPin ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={setupPin}
                    onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={showSetupPin ? 'PIN 4 chif kliyan an' : '••••'}
                    required
                    className="w-full rounded-xl border border-amber-300 bg-white pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPin((prev) => !prev)}
                    aria-label={showSetupPin ? 'Fèmen kòd PIN lan' : 'Ouvè kòd PIN lan'}
                    title={showSetupPin ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-amber-100"
                  >
                    {showSetupPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showSetupPinConfirm ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={setupPinConfirm}
                    onChange={(e) => setSetupPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={showSetupPinConfirm ? 'Konfime PIN 4 chif' : '••••'}
                    required
                    className="w-full rounded-xl border border-amber-300 bg-white pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPinConfirm((prev) => !prev)}
                    aria-label={showSetupPinConfirm ? 'Fèmen konfimasyon kòd PIN lan' : 'Ouvè konfimasyon kòd PIN lan'}
                    title={showSetupPinConfirm ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-amber-100"
                  >
                    {showSetupPinConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={savingSetupPin}
                  className="h-10 rounded-xl bg-[#0b3c5d] text-[#f39c12] text-xs font-extrabold px-4"
                >
                  {savingSetupPin ? 'Ap Aktive PIN...' : '✅ Aktive PIN 4 Chif Kliyan an'}
                </button>
              </div>
            </form>
          ) : clientKannes.length === 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-950">
              Kliyan sa a poko gen okenn Ti Kanè Sabotay aktif ak lajan sou kont li. Louvri yon Ti Kanè epi fè yon depo anvan w itilize Kat Debi a.
            </div>
          ) : (
            <form onSubmit={(e) => void handleProcessTransaction(e)} className="space-y-4">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Chwazi Ti Kanè Sabotay pou Debite *
                  </label>
                  <select
                    value={selectedKanneId}
                    onChange={(e) => setSelectedKanneId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                  >
                    {clientKannes.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.title} — Balans: {formatGoudDecimal(k.currentBalance)} G ({k.filledCases}/{Math.max(1, Number(k.totalCases || 120))} kaz)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Montan (Goud) {chosenKanne ? `· Max ${formatGoudDecimal(chosenKanne.currentBalance)} G` : ''} *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={chosenKanne ? chosenKanne.currentBalance : undefined}
                    step="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="Ex: 500"
                    required
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kòd PIN 4 Chif Kliyan an *
                  </label>
                  <div className="relative">
                    <input
                      type={showPinInput ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      required
                      className="w-full rounded-xl border border-slate-300 pl-3 pr-10 py-2 text-sm font-mono tracking-widest"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPinInput((prev) => !prev)}
                      aria-label={showPinInput ? 'Fèmen kòd PIN lan' : 'Ouvè kòd PIN lan'}
                      title={showPinInput ? 'Fèmen pou moun pa wè l' : 'Ouvè pou wè kòd la'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0b3c5d] hover:bg-slate-100"
                    >
                      {showPinInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {mode === 'Peman Boutik Patnè' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Non Boutik / Makèt Patnè a *
                  </label>
                  <input
                    type="text"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Ex: Makèt Solino / Boutik Delmas 24"
                    required
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !chosenKanne || Number(chosenKanne.currentBalance) <= 0}
                className="w-full h-12 rounded-2xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow disabled:bg-slate-400"
              >
                {submitting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-5 h-5" />
                )}
                <span>
                  {submitting
                    ? 'Ap Verifye PIN & Dedwi Balans...'
                    : mode === 'Peman Boutik Patnè'
                      ? '✅ Valide PIN & Peye Boutik Patnè a'
                      : '✅ Valide PIN & Bay Kliyan an Kach la'}
                </span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Instant Confirmation Card with #TXN-XXXX & WhatsApp Alert Button */}
      {lastTxn && (
        <div className="rounded-3xl border-2 border-[#10b981] bg-emerald-50 p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#10b981]" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#10b981]">
                  Operasyon Kat Debi Reyisi!
                </p>
                <h4 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  {lastTxn.txnNumber} · {lastTxn.mode}
                </h4>
              </div>
            </div>
            <span className="rounded-xl bg-[#0b3c5d] text-[#f39c12] px-3 py-1.5 text-xs font-mono font-extrabold">
              {lastTxn.txnNumber}
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-xs bg-white rounded-2xl border border-emerald-200 p-3.5 tabular-nums">
            <div>
              <span className="text-slate-500 block">Kliyan / Kat</span>
              <strong className="text-[#0b3c5d]">
                {lastTxn.clientName} (•••• {lastTxn.cardLast4})
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Montan Retire / Peye</span>
              <strong className="text-[#dc2626] text-sm">
                -{formatGoudDecimal(lastTxn.amount)} Goud
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Nouvo Balans ki Rete</span>
              <strong className="text-[#10b981] text-sm">
                {formatGoudDecimal(lastTxn.newBalance)} Goud
              </strong>
            </div>
          </div>

          <a
            href={buildDebitCardWhatsAppAlertUrl(lastTxn.clientPhone, lastTxn)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-12 rounded-2xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md"
          >
            <span>📲 Voye Alèt Kat Debi sou WhatsApp Kliyan an</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}
    </div>
  );
};
