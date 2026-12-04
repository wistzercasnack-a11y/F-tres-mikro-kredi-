import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eraser,
  Gift,
  HelpCircle,
  Lock,
  Package,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  computeGameCaisseMetrics,
  drawWeightedReward,
  GAME_REWARD_OPTIONS,
  getClientGameEligibility,
  pickThreeQuizQuestions,
  recordGamePlayAtomic,
  type GameRewardOption,
  type QuizChallengeQuestion,
} from '../lib/fotresGames';
import {
  EMPTY_GAME_STATS,
  GAME_CATALOG,
  type AppTab,
  type CaissesCounters,
  type GameGiftClaim,
  type GameId,
  type GameStats,
  type LoanApplication,
  type LoanPayment,
  type LoyaltyOperation,
  type RegisteredGamePlay,
} from '../types/fotres';

interface EspasJwetFotresProps {
  caissesCounters: CaissesCounters;
  gameStats?: GameStats;
  loanApplications: LoanApplication[];
  loyaltyOperations: LoyaltyOperation[];
  loanPayments: LoanPayment[];
  playedRecords: RegisteredGamePlay[];
  giftClaims: GameGiftClaim[];
  onNavigateTab: (tab: AppTab) => void;
}

interface GameOutcomeBanner {
  gameId: GameId;
  gameName: string;
  rewardLabel: string;
  giftCode: string;
  isWin: boolean;
}

export const EspasJwetFotres: React.FC<EspasJwetFotresProps> = ({
  caissesCounters,
  gameStats = EMPTY_GAME_STATS,
  loanApplications,
  loyaltyOperations,
  loanPayments,
  playedRecords,
  giftClaims,
  onNavigateTab,
}) => {
  const { user, profile } = useAuth();
  const [selectedGameId, setSelectedGameId] = useState<GameId>('wou_chans');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [outcomeBanner, setOutcomeBanner] = useState<GameOutcomeBanner | null>(null);

  // Wheel state (Jwèt 1)
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isWheelSpinning, setIsWheelSpinning] = useState(false);
  const wheelTimeoutRef = useRef<number | null>(null);

  // Scratch card state (Jwèt 2)
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const scratchCheckCounterRef = useRef(0);
  const [scratchArmed, setScratchArmed] = useState(false);
  const [scratchPendingReward, setScratchPendingReward] = useState<GameRewardOption | null>(null);
  const [scratchPct, setScratchPct] = useState(0);
  const [scratchRevealed, setScratchRevealed] = useState(false);

  // Mystery gift boxes state (Jwèt 3)
  const [openedBoxIndex, setOpenedBoxIndex] = useState<number | null>(null);
  const [boxRevealedLabel, setBoxRevealedLabel] = useState<string | null>(null);

  // Quick Knowledge Quiz state (Jwèt 4)
  const [quizActive, setQuizActive] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizChallengeQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizSecondsLeft, setQuizSecondsLeft] = useState(30);
  const quizFinishingRef = useRef(false);

  const metrics = useMemo(
    () => computeGameCaisseMetrics(caissesCounters, gameStats),
    [caissesCounters, gameStats]
  );

  const eligibility = useMemo(
    () =>
      getClientGameEligibility({
        userId: user?.emailVerified ? user.uid : null,
        loanApplications,
        loyaltyOperations,
        loanPayments,
        playedRecords,
        giftClaims,
      }),
    [user?.emailVerified, user?.uid, loanApplications, loyaltyOperations, loanPayments, playedRecords, giftClaims]
  );

  const activeTicket = eligibility.availableRegistrations[0] || null;
  const canPlayNow = Boolean(user?.emailVerified && activeTicket && !isProcessing);
  const myClaims = useMemo(() => {
    if (!user?.uid) return [];
    return giftClaims.filter((c) => c.userId === user.uid);
  }, [giftClaims, user?.uid]);

  useEffect(() => {
    return () => {
      if (wheelTimeoutRef.current !== null) {
        window.clearTimeout(wheelTimeoutRef.current);
      }
    };
  }, []);

  const commitGameOutcome = useCallback(
    async (gameId: GameId, proposedReward: GameRewardOption) => {
      if (!user?.uid || !activeTicket) return;
      const gameMeta = GAME_CATALOG.find((g) => g.id === gameId) || GAME_CATALOG[0];
      setIsProcessing(true);
      setErrorMsg(null);
      try {
        const res = await recordGamePlayAtomic({
          userId: user.uid,
          clientCode: profile?.clientCode,
          fullName: profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres',
          phone: profile?.phone || '',
          gameId,
          sourceRegistrationId: activeTicket.registrationId,
          proposedReward,
        });
        setOutcomeBanner({
          gameId,
          gameName: gameMeta.name,
          rewardLabel: res.finalReward.rewardLabel,
          giftCode: res.giftCode,
          isWin: res.finalReward.rewardType !== 'good_luck' && Boolean(res.giftCode),
        });
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Pa kapab anrejistre jwèt la kounye a. Tanpri eseye ankò.'
        );
      } finally {
        setIsProcessing(false);
      }
    },
    [user?.uid, user?.displayName, user?.email, profile?.clientCode, profile?.displayName, profile?.phone, activeTicket]
  );

  // ================= JWÈT 1: WOU CHANS FÒTRES =================
  const handleSpinWheel = () => {
    if (!canPlayNow || isWheelSpinning) return;
    setErrorMsg(null);
    setOutcomeBanner(null);

    const chosen = drawWeightedReward(metrics);
    const segmentIndex = GAME_REWARD_OPTIONS.findIndex(
      (o) => o.rewardType === chosen.rewardType
    );
    const segmentCount = GAME_REWARD_OPTIONS.length;
    const segmentAngle = 360 / segmentCount;
    // Segment i center starts at i * segmentAngle + segmentAngle / 2 clockwise from top (0 deg).
    // Rotating clockwise by `targetMod` brings that center to top (0 deg).
    const segmentCenter = segmentIndex * segmentAngle + segmentAngle / 2;
    const targetMod = (360 - segmentCenter + 360) % 360;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const nextRotation = wheelRotation + 5 * 360 + delta;

    setIsWheelSpinning(true);
    setWheelRotation(nextRotation);

    if (wheelTimeoutRef.current !== null) {
      window.clearTimeout(wheelTimeoutRef.current);
    }
    wheelTimeoutRef.current = window.setTimeout(() => {
      setIsWheelSpinning(false);
      void commitGameOutcome('wou_chans', chosen);
    }, 4300);
  };

  // ================= JWÈT 2: KAT GRATE CHANS =================
  const paintScratchFoil = useCallback(() => {
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#D4AF37');
    grad.addColorStop(0.5, '#FACC15');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle diagonal pattern
    ctx.strokeStyle = 'rgba(11, 34, 65, 0.14)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    ctx.fillStyle = '#0B2241';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRATE KAT LA ISIT LA', w / 2, h / 2 - 4);
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('Pase dwèt ou oswa sourit la pou dekouvri kado w', w / 2, h / 2 + 18);
  }, []);

  useEffect(() => {
    if (selectedGameId === 'kat_grate' && scratchArmed && !scratchRevealed) {
      paintScratchFoil();
    }
  }, [selectedGameId, scratchArmed, scratchRevealed, paintScratchFoil]);

  const handleArmScratchCard = () => {
    if (!canPlayNow) return;
    setErrorMsg(null);
    setOutcomeBanner(null);
    const chosen = drawWeightedReward(metrics);
    setScratchPendingReward(chosen);
    setScratchPct(0);
    setScratchRevealed(false);
    setScratchArmed(true);
  };

  const revealScratchCardNow = useCallback(
    (rewardToCommit?: GameRewardOption | null) => {
      if (scratchRevealed) return;
      const target = rewardToCommit || scratchPendingReward;
      if (!target) return;
      setScratchRevealed(true);
      setScratchPct(100);
      setScratchArmed(false);
      void commitGameOutcome('kat_grate', target);
    },
    [scratchRevealed, scratchPendingReward, commitGameOutcome]
  );

  const scratchAtClientPos = (clientX: number, clientY: number) => {
    if (!scratchArmed || scratchRevealed) return;
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    scratchCheckCounterRef.current += 1;
    if (scratchCheckCounterRef.current % 6 === 0) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const totalPixels = canvas.width * canvas.height;
      // Sample every 4th pixel for speed
      for (let i = 3; i < imgData.length; i += 16) {
        if (imgData[i] < 128) cleared += 1;
      }
      const pct = Math.min(100, Math.round((cleared / (totalPixels / 4)) * 100));
      setScratchPct(pct);
      if (pct >= 42) {
        revealScratchCardNow(scratchPendingReward);
      }
    }
  };

  // ================= JWÈT 3: BWAT KADO MISTÈ =================
  const handleOpenMysteryBox = (boxIdx: number) => {
    if (!canPlayNow || openedBoxIndex !== null) return;
    setErrorMsg(null);
    setOutcomeBanner(null);
    const chosen = drawWeightedReward(metrics);
    setOpenedBoxIndex(boxIdx);
    setBoxRevealedLabel(chosen.rewardLabel);
    void commitGameOutcome('bwat_kado', chosen);
  };

  // ================= JWÈT 4: DEFI KONESANS RAPID (30 SEGONN) =================
  const finishQuizChallenge = useCallback(
    (finalCorrectCount: number) => {
      if (quizFinishingRef.current) return;
      quizFinishingRef.current = true;
      setQuizActive(false);

      const wonQuiz = finalCorrectCount >= 2;
      const reward = wonQuiz
        ? drawWeightedReward(metrics, { excludeGoodLuck: true })
        : drawWeightedReward(metrics, { forceGoodLuck: true });
      void commitGameOutcome('defi_konesans', reward);
    },
    [metrics, commitGameOutcome]
  );

  useEffect(() => {
    if (!quizActive) return;
    if (quizSecondsLeft <= 0) {
      finishQuizChallenge(quizCorrectCount);
      return;
    }
    const timer = window.setInterval(() => {
      setQuizSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [quizActive, quizSecondsLeft, quizCorrectCount, finishQuizChallenge]);

  const handleStartQuiz = () => {
    if (!canPlayNow || quizActive) return;
    setErrorMsg(null);
    setOutcomeBanner(null);
    quizFinishingRef.current = false;
    setQuizQuestions(pickThreeQuizQuestions());
    setQuizIndex(0);
    setQuizCorrectCount(0);
    setQuizSecondsLeft(30);
    setQuizActive(true);
  };

  const handleAnswerQuiz = (selectedOptIdx: number) => {
    if (!quizActive) return;
    const currentQ = quizQuestions[quizIndex];
    if (!currentQ) return;
    const nextCorrect =
      selectedOptIdx === currentQ.correctIndex ? quizCorrectCount + 1 : quizCorrectCount;
    setQuizCorrectCount(nextCorrect);

    if (quizIndex + 1 >= quizQuestions.length) {
      finishQuizChallenge(nextCorrect);
    } else {
      setQuizIndex((prev) => prev + 1);
    }
  };

  // Helper to build SVG wheel slice path
  const wheelSlices = useMemo(() => {
    const count = GAME_REWARD_OPTIONS.length;
    const sliceDeg = 360 / count;
    const cx = 160;
    const cy = 160;
    const r = 148;

    return GAME_REWARD_OPTIONS.map((opt, idx) => {
      const startDeg = idx * sliceDeg - 90;
      const endDeg = (idx + 1) * sliceDeg - 90;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const midDeg = idx * sliceDeg + sliceDeg / 2;
      const largeArc = sliceDeg > 180 ? 1 : 0;
      const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      return {
        ...opt,
        pathD,
        midDeg,
      };
    });
  }, []);

  const gameInProgress =
    isWheelSpinning || scratchArmed || openedBoxIndex !== null || quizActive || isProcessing;

  return (
    <section
      id="espas-jwet-fotres"
      aria-label="Espas Jwèt Fòtres"
      className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Top Navy Header */}
      <div className="bg-[#0B2241] text-white px-5 py-5 sm:px-7 sm:py-6 border-b border-[#163661]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FACC15]">
              Espas Jwèt Fòtres · 4 Jwèt Ofisyèl pou Kliyan Enskri yo
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              Chwazi 1 Jwèt Pou w Eseye Chans Ou Ak Enskripsyon 157.50 Goud Ou a
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              Chak kliyan ki peye frè enskripsyon <strong className="text-[#FACC15]">157.50 Goud</strong> la
              epi ki gen pèman l valide gen dwa chwazi <strong className="text-white">1 sèl jwèt</strong> pami
              4 jwèt sa yo. Tout kado pase nan verifikasyon Administrasyon an anvan yo voye l nan 24 èdtan.
            </p>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-2xl px-4 py-3 text-left shrink-0 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
              Stati Aksè Jwèt Ou
            </p>
            {user?.emailVerified ? (
              activeTicket ? (
                <div className="space-y-0.5">
                  <p className="text-sm font-extrabold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">
                      {eligibility.availableRegistrations.length} Chans Disponib
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-200">{activeTicket.label}</p>
                </div>
              ) : eligibility.usedCount > 0 ? (
                <div className="space-y-0.5">
                  <p className="text-sm font-extrabold text-amber-200 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Ou Deja Jwe ({eligibility.usedCount} / {eligibility.totalValidatedCount})</span>
                  </p>
                  <p className="text-[11px] text-slate-200">
                    1 sèl jwèt pa enskripsyon 157.50 Goud valide.
                  </p>
                </div>
              ) : eligibility.hasPendingUnvalidated ? (
                <div className="space-y-0.5">
                  <p className="text-sm font-extrabold text-amber-200 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Pèman 157.50 G ap Tann Validasyon</span>
                  </p>
                  <p className="text-[11px] text-slate-200">
                    Kou ajan biwo a konfime resi w la, jwèt la ap debloke.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-200">
                    Fè demand prè w (157.50 G) pou w debloke 1 jwèt.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('demand')}
                    className="h-8 px-3 rounded-lg bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs font-extrabold"
                  >
                    Fè Demand Prè (157.50 G)
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-200">
                  Konekte kont ou pou w jwe ak enskripsyon 157.50 G ou a.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('demand')}
                  className="h-8 px-3 rounded-lg bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs font-extrabold"
                >
                  Konekte / Fè Demand Prè
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-7 space-y-6">
        {/* 4 Game Selector Tabs */}
        <div
          role="tablist"
          aria-label="Chwazi 1 nan 4 jwèt Fòtres yo"
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {GAME_CATALOG.map((game) => {
            const isSelected = selectedGameId === game.id;
            const Icon =
              game.id === 'wou_chans'
                ? RotateCw
                : game.id === 'kat_grate'
                  ? Eraser
                  : game.id === 'bwat_kado'
                    ? Gift
                    : HelpCircle;
            return (
              <button
                key={game.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                disabled={gameInProgress && !isSelected}
                onClick={() => {
                  if (!gameInProgress) setSelectedGameId(game.id);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 disabled:opacity-50 ${
                  isSelected
                    ? 'bg-[#0B2241] text-white border-[#0B2241] shadow-md'
                    : 'bg-slate-50 hover:bg-slate-100/80 text-[#0B2241] border-slate-200'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-[#FACC15] text-[#0B2241]'
                      : 'bg-white text-[#0B2241] border border-slate-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-0.5 text-left">
                  <p
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      isSelected ? 'text-[#FACC15]' : 'text-[#137A4B]'
                    }`}
                  >
                    {game.numberLabel}
                  </p>
                  <p className="text-sm font-extrabold leading-snug">{game.name}</p>
                  <p
                    className={`text-[11px] leading-snug ${
                      isSelected ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {game.shortDesc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Exact Left-Aligned Winner Confirmation or Outcome Notice */}
        {outcomeBanner && (
          <div
            role="status"
            className={`rounded-2xl border p-4 sm:p-5 text-left space-y-2 ${
              outcomeBanner.isWin
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-slate-50 border-slate-300 text-slate-800'
            }`}
          >
            {outcomeBanner.isWin ? (
              <>
                <p className="text-sm sm:text-base font-extrabold text-[#137A4B] flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#C9931B] shrink-0" />
                  <span>Kado w la Anrejistre · Kòd {outcomeBanner.giftCode}</span>
                </p>
                <p className="text-sm text-[#0B2241] font-semibold leading-relaxed text-left">
                  Felisitasyon ! Ou genyen {outcomeBanner.rewardLabel} nan jwèt{' '}
                  {outcomeBanner.gameName}. Kòd Kado w la se {outcomeBanner.giftCode}.
                  Administrasyon an ap verifye dosye w la epi w ap resevwa kado w la nan 24 èdtan.
                </p>
              </>
            ) : (
              <p className="text-sm font-semibold text-slate-700 text-left">
                Mèsi paske w te jwe {outcomeBanner.gameName} ! Rezilta w la se{' '}
                <strong>{outcomeBanner.rewardLabel}</strong>. Ou ka toujou eseye chans ou ankò nan
                pwochen enskripsyon 157.50 Goud valide w la.
              </p>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-left text-xs sm:text-sm font-bold text-red-800 flex items-start gap-2">
            <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Active Game Stage + Prize Legend */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Game Canvas/Board */}
          <div className="lg:col-span-7 bg-slate-50 rounded-3xl border border-slate-200 p-5 sm:p-6">
            {/* JWÈT 1: WOU CHANS FÒTRES */}
            {selectedGameId === 'wou_chans' && (
              <div className="space-y-5">
                <div className="text-left space-y-1">
                  <h3 className="text-lg font-extrabold text-[#0B2241]">
                    Jwèt 1 : Wou Chans Fòtres
                  </h3>
                  <p className="text-xs text-slate-600">
                    Peze bouton « Vire Wou Chans lan » an pou wou a vire epi montre kado pa w la.
                  </p>
                </div>

                <div className="relative mx-auto w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
                  {/* Top Pointer */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[22px] border-l-transparent border-r-transparent border-t-[#dc2626] drop-shadow"
                  />

                  <svg
                    viewBox="0 0 320 320"
                    className="w-full h-full drop-shadow-md"
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      transition: isWheelSpinning
                        ? 'transform 4.2s cubic-bezier(0.14, 0.85, 0.22, 1)'
                        : 'none',
                    }}
                  >
                    <circle cx="160" cy="160" r="156" fill="#0B2241" stroke="#FACC15" strokeWidth="6" />
                    {wheelSlices.map((slice) => (
                      <g key={slice.rewardType}>
                        <path
                          d={slice.pathD}
                          fill={slice.wheelColor}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x="160"
                          y="56"
                          fill={slice.wheelTextColor}
                          fontSize="10.5"
                          fontWeight="800"
                          textAnchor="middle"
                          transform={`rotate(${slice.midDeg} 160 160)`}
                        >
                          {slice.shortWheelLabel}
                        </text>
                      </g>
                    ))}
                    <circle cx="160" cy="160" r="28" fill="#FFFFFF" stroke="#0B2241" strokeWidth="4" />
                    <text
                      x="160"
                      y="164"
                      fill="#0B2241"
                      fontSize="11"
                      fontWeight="900"
                      textAnchor="middle"
                    >
                      FÒTRES
                    </text>
                  </svg>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={!canPlayNow || isWheelSpinning}
                    onClick={handleSpinWheel}
                    className="flex-1 min-w-[200px] h-12 px-5 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-300 disabled:text-slate-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <RotateCw className={`w-4 h-4 ${isWheelSpinning ? 'animate-spin' : ''}`} />
                    <span>
                      {isWheelSpinning
                        ? 'Wou a ap vire...'
                        : canPlayNow
                          ? 'Vire Wou Chans lan'
                          : 'Enskripsyon 157.50 G Valide Nesesè'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* JWÈT 2: KAT GRATE CHANS */}
            {selectedGameId === 'kat_grate' && (
              <div className="space-y-5">
                <div className="text-left space-y-1">
                  <h3 className="text-lg font-extrabold text-[#0B2241]">
                    Jwèt 2 : Kat Grate Chans
                  </h3>
                  <p className="text-xs text-slate-600">
                    Aktive kat ou a, epi pase dwèt ou oswa sourit la sou kat la pou w grate l epi wè kado w la.
                  </p>
                </div>

                <div className="relative rounded-2xl border-2 border-[#0B2241] bg-white overflow-hidden h-52 flex items-center justify-center select-none">
                  {/* Underlying Reward Layer */}
                  <div className="p-5 text-left space-y-1.5 w-full">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                      Rezilta Kat Grate Fòtres
                    </p>
                    <p className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
                      {scratchPendingReward
                        ? scratchPendingReward.rewardLabel
                        : 'Aktive kat la pou w grate l'}
                    </p>
                    {scratchRevealed && outcomeBanner?.giftCode && (
                      <p className="text-xs font-bold text-[#137A4B] tabular-nums">
                        Kòd Kado: {outcomeBanner.giftCode}
                      </p>
                    )}
                  </div>

                  {/* Interactive Canvas Foil Overlay */}
                  {scratchArmed && !scratchRevealed && (
                    <canvas
                      ref={scratchCanvasRef}
                      width={520}
                      height={208}
                      onPointerDown={(e) => {
                        isDrawingRef.current = true;
                        scratchAtClientPos(e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (isDrawingRef.current) {
                          scratchAtClientPos(e.clientX, e.clientY);
                        }
                      }}
                      onPointerUp={() => {
                        isDrawingRef.current = false;
                      }}
                      onPointerLeave={() => {
                        isDrawingRef.current = false;
                      }}
                      className="absolute inset-0 w-full h-full cursor-crosshair touch-none"
                    />
                  )}

                  {/* Locked Overlay when not yet armed */}
                  {!scratchArmed && !scratchRevealed && (
                    <div className="absolute inset-0 bg-[#0B2241]/92 text-white p-5 flex flex-col items-start justify-center gap-2 text-left">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
                        Kat Grate Dijital Fòtres
                      </p>
                      <p className="text-sm font-semibold text-slate-200">
                        {canPlayNow
                          ? 'Peze bouton ki anba a pou w resevwa kat grate pa w la.'
                          : 'Konekte ak yon enskripsyon 157.50 Goud ki valide pou w jwe.'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {!scratchArmed ? (
                    <button
                      type="button"
                      disabled={!canPlayNow || scratchRevealed}
                      onClick={handleArmScratchCard}
                      className="flex-1 min-w-[200px] h-12 px-5 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-300 disabled:text-slate-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2"
                    >
                      <Eraser className="w-4 h-4" />
                      <span>
                        {scratchRevealed
                          ? 'Kat la Deja Grate'
                          : canPlayNow
                            ? 'Prepare Kat Grate Mwen'
                            : 'Enskripsyon 157.50 G Valide Nesesè'}
                      </span>
                    </button>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-[#0B2241] tabular-nums">
                        Pwogrè grate: {scratchPct}% (louvri otomatik a 42%)
                      </p>
                      <button
                        type="button"
                        onClick={() => revealScratchCardNow(scratchPendingReward)}
                        className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold"
                      >
                        Grate Nèt Kounye a
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* JWÈT 3: BWAT KADO MISTÈ */}
            {selectedGameId === 'bwat_kado' && (
              <div className="space-y-5">
                <div className="text-left space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold text-[#0B2241]">
                      Jwèt 3 : Bwat Kado Mistè
                    </h3>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold tabular-nums border ${
                        metrics.canUnlockCash10000
                          ? 'bg-emerald-50 border-emerald-300 text-[#137A4B]'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                      }`}
                    >
                      {metrics.canUnlockCash10000
                        ? '🏆 JACKPOT : 10,000 Goud Kach DEBLOKE'
                        : `🔒 JACKPOT : 10,000 Goud Kach (${metrics.validatedRegistrationsCount} / ${metrics.nextJackpotAtRegistrations})`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Gen 3 bwat kado fèmen anba a. Chwazi epi klike sou 1 sèl bwat pou w ouvri l.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  {[0, 1, 2].map((boxIdx) => {
                    const isOpened = openedBoxIndex === boxIdx;
                    const isLockedOther = openedBoxIndex !== null && !isOpened;
                    return (
                      <button
                        key={boxIdx}
                        type="button"
                        disabled={!canPlayNow || openedBoxIndex !== null}
                        onClick={() => handleOpenMysteryBox(boxIdx)}
                        className={`rounded-2xl border p-4 sm:p-5 flex flex-col items-start justify-between gap-3 text-left transition-all min-h-[156px] ${
                          isOpened
                            ? 'bg-emerald-50 border-emerald-400 shadow-md'
                            : isLockedOther
                              ? 'bg-slate-100 border-slate-200 opacity-50'
                              : canPlayNow
                                ? 'bg-[#0B2241] hover:bg-[#13325c] border-[#0B2241] text-white hover:-translate-y-0.5 shadow-sm'
                                : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                            isOpened
                              ? 'bg-[#137A4B] text-white'
                              : canPlayNow && !isLockedOther
                                ? 'bg-[#FACC15] text-[#0B2241]'
                                : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {isOpened ? (
                            <Gift className="w-6 h-6" />
                          ) : (
                            <Package className="w-6 h-6" />
                          )}
                        </div>
                        <div className="space-y-0.5">
                          <p
                            className={`text-xs font-extrabold uppercase tracking-wider ${
                              isOpened
                                ? 'text-[#137A4B]'
                                : canPlayNow && !isLockedOther
                                  ? 'text-[#FACC15]'
                                  : 'text-slate-500'
                            }`}
                          >
                            Bwat #{boxIdx + 1}
                          </p>
                          <p
                            className={`text-xs sm:text-sm font-extrabold leading-snug ${
                              isOpened
                                ? 'text-[#0B2241]'
                                : canPlayNow && !isLockedOther
                                  ? 'text-white'
                                  : 'text-slate-600'
                            }`}
                          >
                            {isOpened
                              ? boxRevealedLabel || 'Ouvri'
                              : isLockedOther
                                ? 'Fèmen'
                                : canPlayNow
                                  ? 'Klike pou Ouvri'
                                  : 'Bwat Fèmen'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* JWÈT 4: DEFI KONESANS RAPID */}
            {selectedGameId === 'defi_konesans' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-left space-y-1">
                    <h3 className="text-lg font-extrabold text-[#0B2241]">
                      Jwèt 4 : Defi Konesans Rapid (30 Segonn)
                    </h3>
                    <p className="text-xs text-slate-600">
                      Reponn 3 kesyon kilti jeneral ak spò an Kreyòl nan 30 segonn (omwen 2 bon repons pou w genyen).
                    </p>
                  </div>
                  {quizActive && (
                    <div
                      className={`px-3.5 py-2 rounded-xl border text-sm font-extrabold tabular-nums inline-flex items-center gap-1.5 ${
                        quizSecondsLeft <= 8
                          ? 'bg-red-50 border-red-300 text-red-700'
                          : 'bg-[#0B2241] border-[#0B2241] text-[#FACC15]'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      <span>{quizSecondsLeft}s</span>
                    </div>
                  )}
                </div>

                {!quizActive ? (
                  <div className="rounded-2xl bg-white border border-slate-200 p-5 text-left space-y-4">
                    <div className="space-y-1">
                      <p className="text-sm font-extrabold text-[#0B2241]">
                        3 Kesyon Kilti Jeneral &amp; Spò · Kwonomèt 30 Segonn
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Kou w peze « Kòmanse Defi a », kwonomèt 30 segonn nan ap pati touswit.
                        Si w jwenn omwen 2 bon repons sou 3, w ap genyen yon kado Fòtres!
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canPlayNow}
                      onClick={handleStartQuiz}
                      className="w-full sm:w-auto h-12 px-6 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-300 disabled:text-slate-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-[#FACC15]" />
                      <span>
                        {canPlayNow
                          ? 'Kòmanse Defi 30 Segonn nan'
                          : 'Enskripsyon 157.50 G Valide Nesesè'}
                      </span>
                    </button>
                  </div>
                ) : (
                  (() => {
                    const currentQ = quizQuestions[quizIndex];
                    if (!currentQ) return null;
                    return (
                      <div className="rounded-2xl bg-white border border-slate-200 p-5 text-left space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 tabular-nums">
                          <span className="text-[#137A4B] uppercase tracking-wider">
                            {currentQ.category}
                          </span>
                          <span>
                            Kesyon {quizIndex + 1} / {quizQuestions.length} · Bon repons: {quizCorrectCount}
                          </span>
                        </div>
                        <p className="text-base font-extrabold text-[#0B2241] leading-snug">
                          {currentQ.prompt}
                        </p>
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          {currentQ.options.map((opt, idx) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleAnswerQuiz(idx)}
                              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#0B2241] hover:text-white hover:border-[#0B2241] text-[#0B2241] text-left text-xs sm:text-sm font-bold transition-colors"
                            >
                              {String.fromCharCode(65 + idx)}. {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            )}
          </div>

          {/* Right Column: Prize Pool Rules & Client's Gift Codes */}
          <div className="lg:col-span-5 space-y-4 text-left">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 space-y-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#137A4B] shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Kado &amp; Règ Sekirite Finansyè Jwèt yo
                </h3>
              </div>

              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">1,000 Goud Bonis Epay Bloke (6 mwa)</span>
                  <span className="font-semibold text-[#137A4B] shrink-0">Avantaj Souvan</span>
                </li>
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">Enskripsyon Prè Gratis</span>
                  <span className="font-semibold text-[#137A4B] shrink-0">Avantaj Souvan</span>
                </li>
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">Rediksyon 10% sou Enterè Prè</span>
                  <span className="font-semibold text-[#137A4B] shrink-0">Avantaj Souvan</span>
                </li>
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">1 Tikè Tournoi du Savoir</span>
                  <span className="font-semibold text-[#137A4B] shrink-0">Avantaj Souvan</span>
                </li>
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">JACKPOT : 10,000 Goud Kach</span>
                  <span className="font-semibold text-[#B45309] shrink-0 tabular-nums">
                    {metrics.canUnlockCash10000
                      ? 'Debloke ✅'
                      : `Bloke (${metrics.validatedRegistrationsCount}/${metrics.nextJackpotAtRegistrations})`}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                  <span className="font-bold text-[#0B2241]">Gwo Lo Kach 5,000 Goud</span>
                  <span className="font-semibold text-[#B45309] shrink-0 tabular-nums">
                    {metrics.canUnlockCash5000 ? 'Debloke ✅' : 'Rezèv ap Monte'}
                  </span>
                </li>
                <li className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-slate-600">Bonn Chans (Eseye Ankò)</span>
                  <span className="font-medium text-slate-500 shrink-0">Pa gen kado</span>
                </li>
              </ul>

              <p className="text-[11px] text-slate-600 leading-relaxed pt-1">
                Règ proteksyon kès la : JACKPOT 10,000 Goud Kach la debloke sèlman apre chak 127
                enskripsyon 157.50 Goud ki valide (20,002.50 Goud antre pou chak sik), pou biwo a
                toujou pwoteje balans li.
              </p>
            </div>

            {/* Client's Recent Gift Claims */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#0B2241] flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#C9931B]" />
                <span>Kòd Kado &amp; Verifikasyon 24h Mwen Yo ({myClaims.length})</span>
              </h4>

              {myClaims.length === 0 ? (
                <p className="text-xs text-slate-500 text-left">
                  Ou poko gen okenn kòd kado pou kounye a. Kou w genyen nan youn nan 4 jwèt yo,
                  Kòd Kado w la ap parèt isit la.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {myClaims.map((claim) => (
                    <div
                      key={claim.id}
                      className="p-3 rounded-2xl border border-slate-200 bg-slate-50 text-left space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0B2241] tabular-nums">
                          {claim.giftCode} · {claim.gameName}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold ${
                            claim.status === '✅ Valide & Kado Voye'
                              ? 'text-[#137A4B]'
                              : claim.status === '❌ Rejte'
                                ? 'text-red-600'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {claim.status}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#0B2241]">{claim.rewardLabel}</p>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        Felisitasyon ! Ou genyen {claim.rewardLabel} nan jwèt {claim.gameName}. Kòd
                        Kado w la se {claim.giftCode}. Administrasyon an ap verifye dosye w la epi w
                        ap resevwa kado w la nan 24 èdtan.
                      </p>
                      {claim.adminNote && (
                        <p className="text-[11px] font-semibold text-slate-700 pt-0.5">
                          Nòt Administrasyon: {claim.adminNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
