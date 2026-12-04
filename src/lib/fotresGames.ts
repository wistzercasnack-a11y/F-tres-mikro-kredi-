import {
  doc,
  runTransaction,
  serverTimestamp,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildCaissesCountersFromSnapshot } from './financialCounters';
import {
  EMPTY_GAME_STATS,
  GAME_CATALOG,
  generateClientCode,
  generateSafeId,
  getHaitiTimeInfo,
  REGISTRATION_TOTAL_FEE,
  SOLO_127_JACKPOT_STEP,
  type CaissesCounters,
  type GameGiftClaim,
  type GameId,
  type GameStats,
  type GameGiftRewardType,
  type LoanApplication,
  type LoanPayment,
  type LoyaltyOperation,
  type RegisteredGamePlay,
} from '../types/fotres';

export interface GameRewardOption {
  rewardType: GameGiftRewardType;
  rewardLabel: string;
  shortWheelLabel: string;
  cashValueGoud: number;
  isCash: boolean;
  weight: number;
  wheelColor: string;
  wheelTextColor: string;
}

export const GAME_REWARD_OPTIONS: readonly GameRewardOption[] = [
  {
    rewardType: 'cash_10000',
    rewardLabel: '10,000 Goud Kach',
    shortWheelLabel: '10,000 G',
    cashValueGoud: 10000,
    isCash: true,
    weight: 2,
    wheelColor: '#FACC15',
    wheelTextColor: '#0B2241',
  },
  {
    rewardType: 'bonus_epay_1000',
    rewardLabel: '1,000 Goud Bonis Epay Bloke (6 mwa)',
    shortWheelLabel: '1,000 G Epay',
    cashValueGoud: 0,
    isCash: false,
    weight: 24,
    wheelColor: '#137A4B',
    wheelTextColor: '#FFFFFF',
  },
  {
    rewardType: 'free_registration',
    rewardLabel: 'Enskripsyon Prè Gratis',
    shortWheelLabel: 'Ensk. Gratis',
    cashValueGoud: 0,
    isCash: false,
    weight: 20,
    wheelColor: '#0B2241',
    wheelTextColor: '#FACC15',
  },
  {
    rewardType: 'cash_5000',
    rewardLabel: '5,000 Goud Kach',
    shortWheelLabel: '5,000 G',
    cashValueGoud: 5000,
    isCash: true,
    weight: 4,
    wheelColor: '#D97706',
    wheelTextColor: '#FFFFFF',
  },
  {
    rewardType: 'interest_10pct_off',
    rewardLabel: 'Rediksyon 10% sou Enterè Prè',
    shortWheelLabel: '-10% Enterè',
    cashValueGoud: 0,
    isCash: false,
    weight: 22,
    wheelColor: '#1E3A8A',
    wheelTextColor: '#FFFFFF',
  },
  {
    rewardType: 'tourney_ticket',
    rewardLabel: '1 Tikè Tournoi du Savoir',
    shortWheelLabel: 'Tikè Tournoi',
    cashValueGoud: 0,
    isCash: false,
    weight: 14,
    wheelColor: '#0F766E',
    wheelTextColor: '#FFFFFF',
  },
  {
    rewardType: 'good_luck',
    rewardLabel: 'Bonn Chans (Eseye Ankò)',
    shortWheelLabel: 'Bonn Chans',
    cashValueGoud: 0,
    isCash: false,
    weight: 14,
    wheelColor: '#334155',
    wheelTextColor: '#F8FAFC',
  },
];

export interface GameCaisseMetrics {
  validatedRegistrationsCount: number;
  validatedRegistrationRevenueGoud: number;
  totalCashCommittedGoud: number;
  availableRegistrationPoolGoud: number;
  cash10000WonCount: number;
  nextJackpotAtRegistrations: number;
  registrationsNeededForNextJackpot: number;
  canUnlockCash5000: boolean;
  canUnlockCash10000: boolean;
}

export function buildGameStatsFromSnapshot(
  snap: DocumentSnapshot | null | undefined
): GameStats {
  if (!snap || !snap.exists()) {
    return { ...EMPTY_GAME_STATS };
  }
  const d = snap.data() as Partial<GameStats>;
  return {
    totalGamesPlayed: Math.max(0, Math.round(Number(d.totalGamesPlayed ?? 0))),
    totalCashCommittedGoud: Math.max(0, Number(d.totalCashCommittedGoud ?? 0)),
    cash10000WonCount: Math.max(0, Math.round(Number(d.cash10000WonCount ?? 0))),
    updatedAt: d.updatedAt,
  };
}

export function computeGameCaisseMetrics(
  caissesCounters: CaissesCounters,
  gameStats: GameStats
): GameCaisseMetrics {
  const validatedRegistrationsCount = Math.max(
    0,
    Math.round(Number(caissesCounters.loanRegistrationsCount || 0))
  );
  const validatedRegistrationRevenueGoud =
    Math.round(validatedRegistrationsCount * REGISTRATION_TOTAL_FEE * 100) / 100;
  const totalCashCommittedGoud =
    Math.round(Math.max(0, Number(gameStats.totalCashCommittedGoud || 0)) * 100) / 100;
  const availableRegistrationPoolGoud = Math.max(
    0,
    Math.round((validatedRegistrationRevenueGoud - totalCashCommittedGoud) * 100) / 100
  );
  const cash10000WonCount = Math.max(
    0,
    Math.round(Number(gameStats.cash10000WonCount || 0))
  );
  const nextJackpotAtRegistrations = (cash10000WonCount + 1) * SOLO_127_JACKPOT_STEP;
  const registrationsNeededForNextJackpot = Math.max(
    0,
    nextJackpotAtRegistrations - validatedRegistrationsCount
  );

  return {
    validatedRegistrationsCount,
    validatedRegistrationRevenueGoud,
    totalCashCommittedGoud,
    availableRegistrationPoolGoud,
    cash10000WonCount,
    nextJackpotAtRegistrations,
    registrationsNeededForNextJackpot,
    canUnlockCash5000: availableRegistrationPoolGoud >= 5000 * 2,
    canUnlockCash10000:
      validatedRegistrationsCount >= nextJackpotAtRegistrations &&
      availableRegistrationPoolGoud >= 10000 * 2,
  };
}

export function drawWeightedReward(
  metrics: GameCaisseMetrics,
  options?: { excludeGoodLuck?: boolean; forceGoodLuck?: boolean }
): GameRewardOption {
  if (options?.forceGoodLuck) {
    return GAME_REWARD_OPTIONS.find((r) => r.rewardType === 'good_luck')!;
  }

  const eligiblePool = GAME_REWARD_OPTIONS.filter((opt) => {
    if (options?.excludeGoodLuck && opt.rewardType === 'good_luck') return false;
    if (opt.rewardType === 'cash_10000' && !metrics.canUnlockCash10000) {
      return false;
    }
    if (opt.rewardType === 'cash_5000' && !metrics.canUnlockCash5000) {
      return false;
    }
    if (opt.cashValueGoud > 0 && metrics.availableRegistrationPoolGoud < opt.cashValueGoud * 2) {
      return false;
    }
    return true;
  });

  const totalWeight = eligiblePool.reduce((sum, opt) => sum + opt.weight, 0);
  let cursor = Math.random() * totalWeight;
  for (const opt of eligiblePool) {
    cursor -= opt.weight;
    if (cursor <= 0) {
      return opt;
    }
  }
  return eligiblePool[0];
}

export function generateGiftCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `KADO-${num}`;
}

export function sanitizePlayKey(rawId: string): string {
  const cleaned = (rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `reg_${Date.now()}`;
}

export interface ValidatedRegistrationTicket {
  registrationId: string;
  label: string;
  sourceKind: 'MonCash / Natcash Valide' | 'Biwo Kach (157.50 G)' | 'Dosye Prè Valide';
}

export function getClientGameEligibility(params: {
  userId?: string | null;
  loanApplications: LoanApplication[];
  loyaltyOperations: LoyaltyOperation[];
  loanPayments: LoanPayment[];
  playedRecords: RegisteredGamePlay[];
  giftClaims: GameGiftClaim[];
}): {
  availableRegistrations: ValidatedRegistrationTicket[];
  totalValidatedCount: number;
  usedCount: number;
  hasPendingUnvalidated: boolean;
} {
  if (!params.userId) {
    return {
      availableRegistrations: [],
      totalValidatedCount: 0,
      usedCount: 0,
      hasPendingUnvalidated: false,
    };
  }

  const uid = params.userId;
  const playedSet = new Set<string>();
  for (const p of params.playedRecords) {
    if (p.userId === uid) {
      playedSet.add(sanitizePlayKey(p.sourceRegistrationId));
      playedSet.add(p.playKey);
    }
  }
  for (const c of params.giftClaims) {
    if (c.userId === uid) {
      playedSet.add(sanitizePlayKey(c.sourceRegistrationId));
    }
  }

  const ticketMap = new Map<string, ValidatedRegistrationTicket>();

  // 1. Confirmed 157.50 Goud registration payments in loyaltyOperations
  for (const op of params.loyaltyOperations) {
    if (
      op.userId === uid &&
      op.operationType === 'demand_no_loan' &&
      op.status === '✅ Kòb Konfime'
    ) {
      const regId = sanitizePlayKey(op.sourceRefId || op.id);
      if (!ticketMap.has(regId)) {
        ticketMap.set(regId, {
          registrationId: regId,
          label: `Enskripsyon Valide (${op.paymentMethod} · ${op.transactionCode || regId.slice(-6)})`,
          sourceKind: 'MonCash / Natcash Valide',
        });
      }
    }
  }

  // 2. Office walk-in cash 157.50 Goud registrations or already approved/qualified loan applications
  for (const app of params.loanApplications) {
    if (app.userId !== uid) continue;
    const isWalkInCash = app.receiptPhotoPreview === 'BIWO_KACH_157_50G';
    const isValidatedWorkflow =
      app.status === 'Apwouve' || app.status === '🎉 Kalifye pou Prè';
    if (isWalkInCash || isValidatedWorkflow) {
      const regId = sanitizePlayKey(app.id);
      if (!ticketMap.has(regId)) {
        ticketMap.set(regId, {
          registrationId: regId,
          label: isWalkInCash
            ? `Enskripsyon Kach Biwo (${app.officeReceiptNumber || app.transactionCode || regId.slice(-6)})`
            : `Dosye Prè Valide (${app.id.slice(-8)})`,
          sourceKind: isWalkInCash ? 'Biwo Kach (157.50 G)' : 'Dosye Prè Valide',
        });
      }
    }
  }

  // 3. Direct admin-recorded 157.50 G / 150 G registration payments in loanPayments
  // Avoid double-counting office walk-ins that already created a BIWO_KACH_157_50G LoanApplication
  const regPayments = params.loanPayments.filter(
    (p) =>
      p.userId === uid &&
      (p.category === 'Enskripsyon 157.50 G' || p.category === 'Enskripsyon 150 G')
  );
  if (regPayments.length > ticketMap.size) {
    for (const pay of regPayments) {
      if (ticketMap.size >= regPayments.length) break;
      const isWalkInPaymentNote = (pay.note || '').includes('Enskripsyon Kach nan Biwo');
      if (isWalkInPaymentNote && ticketMap.size > 0) continue;
      const regId = sanitizePlayKey(pay.id);
      if (!ticketMap.has(regId)) {
        ticketMap.set(regId, {
          registrationId: regId,
          label: `Peman Enskripsyon 157.50 G (${pay.method} · ${pay.dateKey})`,
          sourceKind: 'Biwo Kach (157.50 G)',
        });
      }
    }
  }

  const allValidated = Array.from(ticketMap.values());
  const availableRegistrations = allValidated.filter(
    (t) => !playedSet.has(t.registrationId)
  );
  const usedCount = allValidated.length - availableRegistrations.length;

  const hasPendingUnvalidated =
    params.loyaltyOperations.some(
      (op) =>
        op.userId === uid &&
        op.operationType === 'demand_no_loan' &&
        op.status === '⏳ Ap tann Verifikasyon Kòb'
    ) ||
    params.loanApplications.some(
      (app) => app.userId === uid && app.status === 'Ankou' && allValidated.length === 0
    );

  return {
    availableRegistrations,
    totalValidatedCount: allValidated.length,
    usedCount,
    hasPendingUnvalidated,
  };
}

export async function recordGamePlayAtomic(params: {
  userId: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  gameId: GameId;
  sourceRegistrationId: string;
  proposedReward: GameRewardOption;
}): Promise<{
  finalReward: GameRewardOption;
  giftCode: string;
  claim: GameGiftClaim | null;
  playRecord: RegisteredGamePlay;
}> {
  const playKey = sanitizePlayKey(params.sourceRegistrationId);
  const playRef = doc(db, 'registeredGamePlays', playKey);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const gameStatsRef = doc(db, 'publicMeta', 'gameStats');

  const gameMeta = GAME_CATALOG.find((g) => g.id === params.gameId) || GAME_CATALOG[0];
  const haiti = getHaitiTimeInfo();
  const playedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`;
  const claimId = generateSafeId('kado');
  const claimRef = doc(db, 'gameGiftClaims', claimId);
  const clientCode = (params.clientCode || generateClientCode(params.userId)).slice(0, 24);

  try {
    return await runTransaction(db, async (tx) => {
      const [playSnap, caissesSnap, gameStatsSnap] = await Promise.all([
        tx.get(playRef),
        tx.get(caissesRef),
        tx.get(gameStatsRef),
      ]);

      if (playSnap.exists()) {
        throw new Error(
          'Ou deja jwe 1 fwa avèk enskripsyon 157.50 Goud sa a. Chak kliyan ki gen pèman l valide gen dwa a 1 sèl jwèt sèlman.'
        );
      }

      const caissesCounters = buildCaissesCountersFromSnapshot(caissesSnap);
      const currentStats = buildGameStatsFromSnapshot(gameStatsSnap);
      const metrics = computeGameCaisseMetrics(caissesCounters, currentStats);

      // Server-authoritative 2x registration pool + 127-registration Jackpot caisse guard
      let finalReward = params.proposedReward;
      if (
        (finalReward.rewardType === 'cash_10000' && !metrics.canUnlockCash10000) ||
        (finalReward.rewardType === 'cash_5000' && !metrics.canUnlockCash5000) ||
        (finalReward.cashValueGoud > 0 &&
          metrics.availableRegistrationPoolGoud < finalReward.cashValueGoud * 2)
      ) {
        finalReward = GAME_REWARD_OPTIONS.find((r) => r.rewardType === 'bonus_epay_1000')!;
      }

      const giftCode =
        finalReward.rewardType === 'good_luck' ? '' : generateGiftCode();

      const playRecord: RegisteredGamePlay = {
        playKey,
        userId: params.userId,
        gameId: params.gameId,
        gameName: gameMeta.name,
        sourceRegistrationId: playKey,
        rewardType: finalReward.rewardType,
        rewardLabel: finalReward.rewardLabel,
        giftCode,
        createdAt: serverTimestamp(),
      };

      tx.set(playRef, playRecord);

      const nextGamesPlayed = currentStats.totalGamesPlayed + 1;
      const nextCashCommitted =
        Math.round(
          (currentStats.totalCashCommittedGoud + finalReward.cashValueGoud) * 100
        ) / 100;
      const nextCash10000WonCount =
        (currentStats.cash10000WonCount || 0) +
        (finalReward.rewardType === 'cash_10000' ? 1 : 0);

      if (gameStatsSnap.exists()) {
        tx.update(gameStatsRef, {
          totalGamesPlayed: nextGamesPlayed,
          totalCashCommittedGoud: nextCashCommitted,
          cash10000WonCount: nextCash10000WonCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(gameStatsRef, {
          totalGamesPlayed: nextGamesPlayed,
          totalCashCommittedGoud: nextCashCommitted,
          cash10000WonCount: nextCash10000WonCount,
          updatedAt: serverTimestamp(),
        });
      }

      let claim: GameGiftClaim | null = null;
      if (finalReward.rewardType !== 'good_luck' && giftCode) {
        claim = {
          id: claimId,
          userId: params.userId,
          clientCode,
          fullName: (params.fullName || 'Kliyan Fòtres').trim().slice(0, 100),
          phone: (params.phone || '').trim().slice(0, 30),
          gameId: params.gameId,
          gameName: gameMeta.name,
          sourceRegistrationId: playKey,
          giftCode,
          rewardType: finalReward.rewardType,
          rewardLabel: finalReward.rewardLabel,
          cashValueGoud: finalReward.cashValueGoud,
          status: '⏳ Tann Verifikasyon 24h',
          adminNote: '',
          verifiedByAdmin: '',
          playedAtLabel: playedAtLabel.slice(0, 60),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(claimRef, claim);
      }

      return {
        finalReward,
        giftCode,
        claim,
        playRecord,
      };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('deja jwe')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `registeredGamePlays/${playKey}`);
    throw err;
  }
}

export async function verifyGameGiftClaimAtomic(params: {
  claim: GameGiftClaim;
  decision: 'approve' | 'reject';
  adminName: string;
  adminNote: string;
}): Promise<void> {
  const claimRef = doc(db, 'gameGiftClaims', params.claim.id);
  const gameStatsRef = doc(db, 'publicMeta', 'gameStats');
  const haiti = getHaitiTimeInfo();
  const verifiedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`;

  try {
    await runTransaction(db, async (tx) => {
      const [claimSnap, gameStatsSnap] = await Promise.all([
        tx.get(claimRef),
        tx.get(gameStatsRef),
      ]);

      if (!claimSnap.exists()) {
        throw new Error('Reklamasyon kado sa a pa egziste ankò.');
      }

      const current = claimSnap.data() as GameGiftClaim;
      if (current.status !== '⏳ Tann Verifikasyon 24h') {
        throw new Error('Reklamasyon kado sa a deja trete.');
      }

      const nextStatus: GameGiftClaim['status'] =
        params.decision === 'approve' ? '✅ Valide & Kado Voye' : '❌ Rejte';

      tx.update(claimRef, {
        status: nextStatus,
        adminNote: params.adminNote.trim().slice(0, 400),
        verifiedByAdmin: (params.adminName || 'Administrasyon Fòtres').trim().slice(0, 100),
        verifiedAtLabel: verifiedAtLabel.slice(0, 60),
        updatedAt: serverTimestamp(),
      });

      if (params.decision === 'reject' && Number(current.cashValueGoud || 0) > 0 && gameStatsSnap.exists()) {
        const stats = buildGameStatsFromSnapshot(gameStatsSnap);
        const nextCommitted = Math.max(
          0,
          Math.round((stats.totalCashCommittedGoud - Number(current.cashValueGoud || 0)) * 100) / 100
        );
        const next10kCount =
          current.rewardType === 'cash_10000'
            ? Math.max(0, (stats.cash10000WonCount || 0) - 1)
            : stats.cash10000WonCount || 0;
        tx.update(gameStatsRef, {
          totalCashCommittedGoud: nextCommitted,
          cash10000WonCount: next10kCount,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('pa egziste') || err.message.includes('deja trete'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `gameGiftClaims/${params.claim.id}`);
    throw err;
  }
}

export interface QuizChallengeQuestion {
  id: string;
  category: 'Kilti Jeneral' | 'Spò' | 'Ayiti';
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export const QUIZ_CHALLENGE_BANK: readonly QuizChallengeQuestion[] = [
  {
    id: 'qk1',
    category: 'Ayiti',
    prompt: 'Nan ki dat peyi Ayiti te pran endepandans li?',
    options: ['1ye Janvye 1804', '18 Me 1803', '18 Novanm 1803', '12 Oktòb 1492'],
    correctIndex: 0,
  },
  {
    id: 'qk2',
    category: 'Spò',
    prompt: 'Ki peyi ki te genyen Koup di Mond Foutbòl 2022 nan Katar?',
    options: ['Brezil', 'Ajantin', 'Lafrans', 'Almay'],
    correctIndex: 1,
  },
  {
    id: 'qk3',
    category: 'Kilti Jeneral',
    prompt: 'Ki pi gwo oseyan sou planèt Latè a?',
    options: ['Oseyan Atlantik', 'Oseyan Endyen', 'Oseyan Pasifik', 'Oseyan Aktik'],
    correctIndex: 2,
  },
  {
    id: 'qk4',
    category: 'Ayiti',
    prompt: 'Kiyès ki te koud premye drapo Ayisyen an nan Akayè nan lane 1803?',
    options: ['Sanité Bélair', 'Catherine Flon', 'Cécile Fatiman', 'Défilée la Folle'],
    correctIndex: 1,
  },
  {
    id: 'qk5',
    category: 'Spò',
    prompt: 'Konbyen jwè ki sou teren an pou chak ekip nan yon match foutbòl ofisyèl?',
    options: ['9 jwè', '10 jwè', '11 jwè', '12 jwè'],
    correctIndex: 2,
  },
  {
    id: 'qk6',
    category: 'Ayiti',
    prompt: 'Nan ki depatman Ayiti Sitadèl Laferyè a chita?',
    options: ['Lwès', 'Nò', 'Latibonit', 'Sid'],
    correctIndex: 1,
  },
  {
    id: 'qk7',
    category: 'Spò',
    prompt: 'Nan baskètbòl NBA, konbyen pwen yon panyen ki tire deyò liy twa pwen an vo?',
    options: ['1 pwen', '2 pwen', '3 pwen', '4 pwen'],
    correctIndex: 2,
  },
  {
    id: 'qk8',
    category: 'Kilti Jeneral',
    prompt: 'Ki kapital peyi Ayiti?',
    options: ['Okap', 'Jakmèl', 'Pòtoprens', 'Okay'],
    correctIndex: 2,
  },
  {
    id: 'qk9',
    category: 'Spò',
    prompt: 'Ki non foutbolè Ayisyen ki te fè gòl kont Itali nan Koup di Mond 1974 la?',
    options: ['Emmanuel Sanon', 'Philippe Vorbe', 'Duckens Nazon', 'Johnny Placide'],
    correctIndex: 0,
  },
  {
    id: 'qk10',
    category: 'Kilti Jeneral',
    prompt: 'Ki non senbòl kòb ofisyèl peyi Ayiti?',
    options: ['Dola', 'Goud', 'Pesos', 'Ewo'],
    correctIndex: 1,
  },
  {
    id: 'qk11',
    category: 'Spò',
    prompt: 'Konbyen minit yon match foutbòl regilye dire (san tan adisyonèl)?',
    options: ['60 minit', '80 minit', '90 minit', '120 minit'],
    correctIndex: 2,
  },
  {
    id: 'qk12',
    category: 'Ayiti',
    prompt: 'Ki non batay final ki te bay Ayiti viktwa sou lame fransèz la 18 Novanm 1803?',
    options: ['Batay Vètyè', 'Batay Krètapyewo', 'Batay Ravinnakoulèv', 'Batay Lakrèt'],
    correctIndex: 0,
  },
];

export function pickThreeQuizQuestions(): QuizChallengeQuestion[] {
  const copy = [...QUIZ_CHALLENGE_BANK];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

// ============================================================================
// SISTÈM JACKPOT FÒTRES (3 NIVO — KAGNOT SILANSYE)
// ============================================================================
const INTERNAL_CYCLE_THRESHOLD_GOUD = 150000;

export function buildJackpotStateFromSnapshot(
  snap: DocumentSnapshot | null | undefined
): import('../types/fotres').JackpotState {
  if (!snap || !snap.exists()) {
    return {
      cycleNumber: 1,
      cyclePoolGoud: 0,
      totalCyclesCompleted: 0,
      lastDrawAtLabel: '',
    };
  }
  const d = snap.data() as Partial<import('../types/fotres').JackpotState>;
  return {
    cycleNumber: Math.max(1, Math.round(Number(d.cycleNumber ?? 1))),
    cyclePoolGoud: Math.max(0, Math.round(Number(d.cyclePoolGoud ?? 0) * 100) / 100),
    totalCyclesCompleted: Math.max(0, Math.round(Number(d.totalCyclesCompleted ?? 0))),
    lastDrawAtLabel: typeof d.lastDrawAtLabel === 'string' ? d.lastDrawAtLabel : '',
    updatedAt: d.updatedAt,
  };
}

/**
 * Adds a validated paid transaction amount to the live Jackpot Kagnot (`publicMeta/jackpotState`).
 * When the cycle total crosses the silent internal target, it automatically selects 3 distinct
 * qualifying clients for JACKPOT MAX (10,000G), JACKPOT SILVER (5,000G), and JACKPOT BRONZE (2,000G),
 * saves them in `jackpotWinners`, and resets the cycle kagnot to 0 for the next cycle.
 */
export async function recordJackpotContributionAndMaybeDrawAtomic(params: {
  entryRefId: string;
  userId: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  amountGoud: number;
  sourceService: string;
  candidateEntries?: import('../types/fotres').JackpotCycleEntry[];
}): Promise<{ drewWinners: boolean; nextPoolGoud: number }> {
  const amt = Math.round(Math.max(0, Number(params.amountGoud || 0)) * 100) / 100;
  if (amt <= 0 || !params.userId) {
    return { drewWinners: false, nextPoolGoud: 0 };
  }

  let loadedCandidates = params.candidateEntries;
  if (!loadedCandidates) {
    try {
      const { collection, getDocs, limit, query } = await import('firebase/firestore');
      const snap = await getDocs(query(collection(db, 'jackpotCycleEntries'), limit(250)));
      loadedCandidates = snap.docs.map(
        (d) => d.data() as import('../types/fotres').JackpotCycleEntry
      );
    } catch {
      loadedCandidates = [];
    }
  }

  const cleanRef = sanitizePlayKey(params.entryRefId);
  const entryDocRef = doc(db, 'jackpotCycleEntries', cleanRef);
  const stateDocRef = doc(db, 'publicMeta', 'jackpotState');
  const haiti = getHaitiTimeInfo();
  const drawnAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const clientCode = (params.clientCode || generateClientCode(params.userId)).slice(0, 24);

  try {
    return await runTransaction(db, async (tx) => {
      const [entrySnap, stateSnap] = await Promise.all([
        tx.get(entryDocRef),
        tx.get(stateDocRef),
      ]);

      if (entrySnap.exists()) {
        const current = buildJackpotStateFromSnapshot(stateSnap);
        return { drewWinners: false, nextPoolGoud: current.cyclePoolGoud };
      }

      const currentState = buildJackpotStateFromSnapshot(stateSnap);
      const updatedPool = Math.round((currentState.cyclePoolGoud + amt) * 100) / 100;

      const currentEntry: import('../types/fotres').JackpotCycleEntry = {
        id: cleanRef,
        cycleNumber: currentState.cycleNumber,
        userId: params.userId,
        clientCode,
        fullName: (params.fullName || 'Kliyan Fòtres').trim().slice(0, 100),
        phone: (params.phone || '').trim().slice(0, 30),
        amountGoud: amt,
        sourceService: params.sourceService.trim().slice(0, 80),
      };

      tx.set(entryDocRef, {
        ...currentEntry,
        createdAt: serverTimestamp(),
      });

      if (updatedPool >= INTERNAL_CYCLE_THRESHOLD_GOUD) {
        // Gather unique clients from current cycle candidates + current transaction
        const byUser = new Map<string, import('../types/fotres').JackpotCycleEntry>();
        const allCandidates = [
          ...(loadedCandidates || []).filter(
            (e) => Number(e.cycleNumber || 1) === currentState.cycleNumber
          ),
          currentEntry,
        ];
        for (const item of allCandidates) {
          if (item.userId && !byUser.has(item.userId)) {
            byUser.set(item.userId, item);
          }
        }
        const poolList = Array.from(byUser.values());
        // Shuffle pool cleanly
        for (let i = poolList.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [poolList[i], poolList[j]] = [poolList[j], poolList[i]];
        }

        const tiers: ReadonlyArray<{
          tier: import('../types/fotres').JackpotTier;
          prizeGoud: number;
        }> = [
          { tier: 'MAX', prizeGoud: 10000 },
          { tier: 'SILVER', prizeGoud: 5000 },
          { tier: 'BRONZE', prizeGoud: 2000 },
        ];

        for (let idx = 0; idx < tiers.length; idx++) {
          const winnerCandidate = poolList[idx] || poolList[idx % Math.max(1, poolList.length)] || currentEntry;
          const winnerId = `jw_c${currentState.cycleNumber}_${tiers[idx].tier.toLowerCase()}`;
          const winnerRef = doc(db, 'jackpotWinners', winnerId);
          const winnerDoc: import('../types/fotres').JackpotWinnerRecord = {
            id: winnerId,
            cycleNumber: currentState.cycleNumber,
            tier: tiers[idx].tier,
            prizeGoud: tiers[idx].prizeGoud,
            userId: winnerCandidate.userId,
            clientCode: winnerCandidate.clientCode,
            fullName: winnerCandidate.fullName,
            phone: winnerCandidate.phone,
            sourceService: winnerCandidate.sourceService,
            payoutStatus: 'Tann Pèman Biwo',
            drawnAtLabel,
            paidAtLabel: '',
            paidByAdmin: '',
          };
          tx.set(winnerRef, {
            ...winnerDoc,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(stateDocRef, {
          cycleNumber: currentState.cycleNumber + 1,
          cyclePoolGoud: 0,
          totalCyclesCompleted: currentState.totalCyclesCompleted + 1,
          lastDrawAtLabel: drawnAtLabel,
          updatedAt: serverTimestamp(),
        });

        return { drewWinners: true, nextPoolGoud: 0 };
      }

      tx.set(stateDocRef, {
        cycleNumber: currentState.cycleNumber,
        cyclePoolGoud: updatedPool,
        totalCyclesCompleted: currentState.totalCyclesCompleted,
        lastDrawAtLabel: currentState.lastDrawAtLabel || '',
        updatedAt: serverTimestamp(),
      });

      return { drewWinners: false, nextPoolGoud: updatedPool };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `jackpotCycleEntries/${cleanRef}`);
    return { drewWinners: false, nextPoolGoud: 0 };
  }
}

export async function triggerJackpotContributionSafe(params: {
  entryRefId: string;
  userId: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  amountGoud: number;
  sourceService: string;
}): Promise<void> {
  try {
    await recordJackpotContributionAndMaybeDrawAtomic(params);
  } catch {
    // Non-blocking background sync so main payment transaction never fails
  }
}

export async function confirmJackpotWinnerPayoutAtomic(params: {
  winnerId: string;
}): Promise<void> {
  const { auth } = await import('./firebase');
  const { isAdminEmail } = await import('../types/fotres');
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa valide pèman ganyan Jackpot la.');
  }
  const haiti = getHaitiTimeInfo();
  const paidAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const winnerRef = doc(db, 'jackpotWinners', params.winnerId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(winnerRef);
      if (!snap.exists()) {
        throw new Error('Ganyan sa a pa egziste ankò.');
      }
      tx.update(winnerRef, {
        payoutStatus: 'Peye',
        paidAtLabel,
        paidByAdmin: 'Direksyon Administrasyon',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jackpotWinners/${params.winnerId}`);
    throw err;
  }
}

