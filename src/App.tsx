/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { AlertTriangle, Bot, RefreshCw } from 'lucide-react';
import type { AdminSubTab } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';

import { lazyWithRetry } from './lib/lazyWithRetry';

const AssistantModal = lazyWithRetry(
  () => import('./components/AssistantModal').then((m) => ({ default: m.AssistantModal })),
  'AssistantModal'
);
const AdminView = lazyWithRetry(
  () => import('./components/AdminView').then((m) => ({ default: m.AdminView })),
  'AdminView'
);
const AgentContractGateModal = lazyWithRetry(
  () =>
    import('./components/AgentContractGateModal').then((m) => ({
      default: m.AgentContractGateModal,
    })),
  'AgentContractGateModal'
);
const AgentSupportModal = lazyWithRetry(
  () => import('./components/AgentSupportModal').then((m) => ({ default: m.AgentSupportModal })),
  'AgentSupportModal'
);
const BusinessIdeaModal = lazyWithRetry(
  () => import('./components/BusinessIdeaModal').then((m) => ({ default: m.BusinessIdeaModal })),
  'BusinessIdeaModal'
);
const CalculatorView = lazyWithRetry(
  () => import('./components/CalculatorView').then((m) => ({ default: m.CalculatorView })),
  'CalculatorView'
);
const ClientPaymentAlertModal = lazyWithRetry(
  () =>
    import('./components/ClientPaymentAlertModal').then((m) => ({
      default: m.ClientPaymentAlertModal,
    })),
  'ClientPaymentAlertModal'
);
const DemandView = lazyWithRetry(
  () => import('./components/DemandView').then((m) => ({ default: m.DemandView })),
  'DemandView'
);
const EvaluationTestModal = lazyWithRetry(
  () => import('./components/EvaluationTestModal').then((m) => ({ default: m.EvaluationTestModal })),
  'EvaluationTestModal'
);
const GroupView = lazyWithRetry(
  () => import('./components/GroupView').then((m) => ({ default: m.GroupView })),
  'GroupView'
);
const GuichetAgentView = lazyWithRetry(
  () => import('./components/GuichetAgentView').then((m) => ({ default: m.GuichetAgentView })),
  'GuichetAgentView'
);
const InsuranceModal = lazyWithRetry(
  () => import('./components/InsuranceModal').then((m) => ({ default: m.InsuranceModal })),
  'InsuranceModal'
);
const PartnerCashierView = lazyWithRetry(
  () => import('./components/PartnerCashierView').then((m) => ({ default: m.PartnerCashierView })),
  'PartnerCashierView'
);
const PWABanner = lazyWithRetry(
  () => import('./components/PWABanner').then((m) => ({ default: m.PWABanner })),
  'PWABanner'
);
const SecretStaffMenuModal = lazyWithRetry(
  () =>
    import('./components/SecretStaffMenuModal').then((m) => ({
      default: m.SecretStaffMenuModal,
    })),
  'SecretStaffMenuModal'
);
const ServicesView = lazyWithRetry(
  () => import('./components/ServicesView').then((m) => ({ default: m.ServicesView })),
  'ServicesView'
);
const TournamentModal = lazyWithRetry(
  () => import('./components/TournamentModal').then((m) => ({ default: m.TournamentModal })),
  'TournamentModal'
);
const WalletView = lazyWithRetry(
  () => import('./components/WalletView').then((m) => ({ default: m.WalletView })),
  'WalletView'
);
import { AuthProvider, useAuth } from './context/AuthContext';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  clearAgentLocalStorage,
  isLegacyDefaultAjan2026,
  isTestWitzerAgentName,
  purgeLegacyAjan2026FromLocalStorage,
  purgeWitzerFromLocalStorage,
  purgeWitzerTestAgents,
  removeAgentContractCompletely,
} from './lib/agentManagement';
import {
  db,
  isPermissionDeniedError,
  logFirestoreListenerError,
  OperationType,
} from './lib/firebase';
import {
  findActiveAuthorizedAgentByEmail,
  findBlockedAgentMatch,
  normalizeAgentEmail,
} from './lib/authorizedAgents';
import {
  isTestCasnackBlacklistEntry,
  isTestCasnackBlacklistName,
  runAutoBlacklistCheckForDelinquentLoans,
} from './lib/blacklist';
import { runSilentNightlyCloudBackupIfNeeded } from './lib/cloudBackup';
import { buildCaissesCountersFromSnapshot } from './lib/financialCounters';
import { buildGameStatsFromSnapshot, buildJackpotStateFromSnapshot } from './lib/fotresGames';
import { buildClientLoanSchedules } from './lib/loanRepaymentSchedule';
import { ensureLoyaltyProfile } from './lib/loyalty';
import { useInactivityAutoLogout } from './lib/security';
import {
  clearWalletCacheAndStaleSessions,
  sanitizeStaleBrowserStorage,
} from './lib/sessionRecovery';
import {
  ADMIN_GUICHET_PREVIEW_CODE,
  AGENT_MONTHLY_SALARY_GOUD,
  DEFAULT_MARKET_BULLETIN,
  DEFAULT_TESTIMONIALS_CONFIG,
  EMPTY_CAISSES_COUNTERS,
  EMPTY_GAME_STATS,
  EMPTY_JACKPOT_STATE,
  FIXED_LOAN_AMOUNT,
  getHaitiTimeInfo,
  isAdminEmail,
  type AgentContract,
  type AgentPresenceRecord,
  type AppTab,
  type AuditReceipt,
  type AuthorizedAgent,
  type BlacklistAppointment,
  type BlacklistEntry,
  type BlockedAgentRecord,
  type BlockedSavingsReservation,
  type CaissesCounters,
  type ClientIdArchiveEntry,
  type CloudBackupRecord,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DigitalReceipt,
  type DisciplineMessage,
  type GameGiftClaim,
  type GameStats,
  type GroupPost,
  type InsuranceClaim,
  type JackpotCycleEntry,
  type JackpotState,
  type JackpotWinnerRecord,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type LoyaltyOperation,
  type LoyaltyProfile,
  type MarketBulletin,
  type OfficeDossierBackup,
  type OfficeExpense,
  type OfficeReceiptArchiveEntry,
  type PartnerBusiness,
  type PartnerDirectoryEntry,
  type RegisteredGamePlay,
  type ServiceKey,
  type SolMembership,
  type SolPayment,
  type SolSeatLock,
  type SupportMessage,
  type TestimonialsConfig,
  type TournamentRegistration,
  type UserProfile,
} from './types/fotres';

const PUBLIC_POSTS_LIMIT = 30;
const PUBLIC_LOYALTY_LEADERBOARD_LIMIT = 20;
const ADMIN_RECENT_WINDOW_LIMIT = 30;
const ADMIN_LEDGER_WINDOW_LIMIT = 150;
const CLIENT_RECORDS_LIMIT = 50;

function readCachedJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeCachedJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode error
  }
}

function FotresShell() {
  const { user, profile, isAdmin, emailVerified, authReady, setAuthModalOpen, logout } = useAuth();
  const { isInstalled, isInstallable, isIOS, install } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<AppTab>('akey');
  const [activeService, setActiveService] = useState<ServiceKey>('pre_biznis');
  const [selectedZone, setSelectedZone] = useState<string>('Delmas 24');
  const [calcAmount, setCalcAmount] = useState<number>(FIXED_LOAN_AMOUNT);
  const [calcMonths, setCalcMonths] = useState<number>(5);

  const [ideaModalOpen, setIdeaModalOpen] = useState(false);
  const [tourneyModalOpen, setTourneyModalOpen] = useState(false);
  const [insuranceModalOpen, setInsuranceModalOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState<string | null>(null);
  const [agentSupportOpen, setAgentSupportOpen] = useState(false);
  const [agentSupportTopic, setAgentSupportTopic] = useState<string | undefined>(undefined);
  const [installBannerOpen, setInstallBannerOpen] = useState(false);
  const [evalTestOpen, setEvalTestOpen] = useState(false);
  const [evalTestApp, setEvalTestApp] = useState<LoanApplication | null>(null);
  const [evalTestPreview, setEvalTestPreview] = useState(false);
  const [activeAgentContract, setActiveAgentContract] = useState<AgentContract | null>(null);
  const [hasServerAgentContract, setHasServerAgentContract] = useState(false);
  const [agentGateOpen, setAgentGateOpen] = useState(false);
  const [staffMenuOpen, setStaffMenuOpen] = useState(false);
  const [pendingAdminRedirect, setPendingAdminRedirect] = useState(false);
  const [adminInitialSubTab, setAdminInitialSubTab] = useState<AdminSubTab | undefined>(
    undefined
  );
  const [guichetInitialSection, setGuichetInitialSection] = useState<'walkin' | 'workflow'>(
    'walkin'
  );
  const [pendingGuichetSection, setPendingGuichetSection] = useState<'walkin' | 'workflow'>(
    'walkin'
  );
  const [listenerRecoveryNotice, setListenerRecoveryNotice] = useState<string | null>(null);
  const [clearingSessionCache, setClearingSessionCache] = useState(false);

  useEffect(() => {
    const checkStaffQuery = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('acces')?.trim().toLowerCase() === 'staff') {
          setStaffMenuOpen(true);
        }
      } catch {
        // Ignore invalid URL query parsing
      }
    };
    checkStaffQuery();
    window.addEventListener('popstate', checkStaffQuery);
    return () => window.removeEventListener('popstate', checkStaffQuery);
  }, []);

  const prevIsAdminRef = useRef(false);

  useEffect(() => {
    if (isAdmin && !prevIsAdminRef.current) {
      setPendingAdminRedirect(false);
      setActiveTab('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (pendingAdminRedirect && isAdmin) {
      setPendingAdminRedirect(false);
      setActiveTab('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    prevIsAdminRef.current = isAdmin;
  }, [pendingAdminRedirect, isAdmin]);

  const reportListenerError = React.useCallback(
    (err: unknown, operationType: OperationType, path: string) => {
      logFirestoreListenerError(err, operationType, path);
      if (isPermissionDeniedError(err) && user && emailVerified) {
        setListenerRecoveryNotice(
          'Gen yon ansyen sesyon nan navigatè a ki bezwen rafrechi pou tout done Bous ou a parèt nèt.'
        );
      }
    },
    [user, emailVerified]
  );

  useEffect(() => {
    setListenerRecoveryNotice(null);
  }, [user?.uid, isAdmin, emailVerified, activeTab]);

  const openEvaluationTest = (app?: LoanApplication | null) => {
    const candidate =
      app ||
      (user
        ? loanApplications.find(
            (a) => a.userId === user.uid && a.status === 'Ankou'
          ) || null
        : null);
    if (candidate && candidate.status === 'Ankou') {
      setEvalTestApp(candidate);
      setEvalTestPreview(false);
    } else {
      setEvalTestApp(null);
      setEvalTestPreview(true);
    }
    setEvalTestOpen(true);
  };

  const openEvaluationPreview = () => {
    setEvalTestApp(null);
    setEvalTestPreview(true);
    setEvalTestOpen(true);
  };

  // Live Firestore states — Tournoi du Savoir starts at 0 / 400
  const [tournamentCount, setTournamentCount] = useState<number>(0);
  const [tournamentCapacity, setTournamentCapacity] = useState<number>(400);
  const [groupPosts, setGroupPosts] = useState<GroupPost[]>([]);
  const [loanApplications, setLoanApplications] = useState<LoanApplication[]>([]);
  const [tournamentRegistrations, setTournamentRegistrations] = useState<TournamentRegistration[]>([]);
  const [disciplineMessages, setDisciplineMessages] = useState<DisciplineMessage[]>([]);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [loanPayments, setLoanPayments] = useState<LoanPayment[]>([]);
  const [loanTopUpRequests, setLoanTopUpRequests] = useState<LoanTopUpRequest[]>([]);
  const [paymentAlertOpen, setPaymentAlertOpen] = useState(false);
  const [insuranceClaims, setInsuranceClaims] = useState<InsuranceClaim[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditReceipts, setAuditReceipts] = useState<AuditReceipt[]>([]);
  const [auditReady, setAuditReady] = useState<boolean>(false);
  const [loyaltyProfiles, setLoyaltyProfiles] = useState<LoyaltyProfile[]>([]);
  const [ownLoyaltyProfile, setOwnLoyaltyProfile] = useState<LoyaltyProfile | null>(null);
  const [loyaltyOperations, setLoyaltyOperations] = useState<LoyaltyOperation[]>([]);
  const [blockedSavings, setBlockedSavings] = useState<BlockedSavingsReservation[]>([]);
  const [kanneList, setKanneList] = useState<KanneSabotay[]>([]);
  const [digitalReceipts, setDigitalReceipts] = useState<DigitalReceipt[]>([]);
  const [ownDebitCard, setOwnDebitCard] = useState<DebitCardRecord | null>(null);
  const [adminDebitCards, setAdminDebitCards] = useState<DebitCardRecord[]>([]);
  const [partnerBusinesses, setPartnerBusinesses] = useState<PartnerBusiness[]>([]);
  const [partnerDirectory, setPartnerDirectory] = useState<PartnerDirectoryEntry[]>([]);
  const [debitTransactions, setDebitTransactions] = useState<DebitCardTransaction[]>([]);
  const [officeExpenses, setOfficeExpenses] = useState<OfficeExpense[]>([]);
  const [agentContracts, setAgentContracts] = useState<AgentContract[]>([]);
  const [idArchiveEntries, setIdArchiveEntries] = useState<ClientIdArchiveEntry[]>([]);
  const [officeReceiptArchive, setOfficeReceiptArchive] = useState<OfficeReceiptArchiveEntry[]>([]);
  const [blacklistEntries, setBlacklistEntries] = useState<BlacklistEntry[]>([]);
  const [blacklistAppointments, setBlacklistAppointments] = useState<BlacklistAppointment[]>([]);
  const [jenYoAnvanCount, setJenYoAnvanCount] = useState<number>(0);
  const [jenYoAnvanEntries, setJenYoAnvanEntries] = useState<JenYoAnvanEntry[]>([]);
  const [caissesCounters, setCaissesCounters] = useState<CaissesCounters>(EMPTY_CAISSES_COUNTERS);
  const [gameStats, setGameStats] = useState<GameStats>(EMPTY_GAME_STATS);
  const [gameGiftClaims, setGameGiftClaims] = useState<GameGiftClaim[]>([]);
  const [registeredGamePlays, setRegisteredGamePlays] = useState<RegisteredGamePlay[]>([]);
  const [solMemberships, setSolMemberships] = useState<SolMembership[]>([]);
  const [solSeatLocks, setSolSeatLocks] = useState<SolSeatLock[]>([]);
  const [solPayments, setSolPayments] = useState<SolPayment[]>([]);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupRecord[]>([]);
  const [authorizedAgents, setAuthorizedAgents] = useState<AuthorizedAgent[]>([]);
  const [authorizedAgentsLoaded, setAuthorizedAgentsLoaded] = useState<boolean>(false);
  const [blockedAgents, setBlockedAgents] = useState<BlockedAgentRecord[]>([]);
  const [blockedAgentsLoaded, setBlockedAgentsLoaded] = useState<boolean>(false);
  const [agentBlockedNotice, setAgentBlockedNotice] = useState<string | null>(null);
  const [agentPresences, setAgentPresences] = useState<AgentPresenceRecord[]>([]);
  const [officeDossierBackups, setOfficeDossierBackups] = useState<OfficeDossierBackup[]>([]);
  const [jackpotState, setJackpotState] = useState<JackpotState>(() =>
    readCachedJson('fotres_cache_jackpot_state', EMPTY_JACKPOT_STATE)
  );
  const [jackpotWinners, setJackpotWinners] = useState<JackpotWinnerRecord[]>([]);
  const [jackpotCycleEntries, setJackpotCycleEntries] = useState<JackpotCycleEntry[]>([]);
  const [marketBulletin, setMarketBulletin] = useState<MarketBulletin>(() =>
    readCachedJson('fotres_cache_market_bulletin', DEFAULT_MARKET_BULLETIN)
  );
  const [testimonialsConfig, setTestimonialsConfig] = useState<TestimonialsConfig>(() =>
    readCachedJson('fotres_cache_testimonials', DEFAULT_TESTIMONIALS_CONFIG)
  );
  const autoBlacklistRanRef = useRef(false);
  const [christmasBannerEnabled, setChristmasBannerEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('fotres_christmas_banner_enabled');
      if (saved === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });

  const openAgentSupport = (topic?: string) => {
    setAgentSupportTopic(topic);
    setAgentSupportOpen(true);
  };

  // Core public listeners needed immediately for HomeView & header badges
  useEffect(() => {
    if (!authReady) return;
    const unsubTourney = onSnapshot(
      doc(db, 'publicMeta', 'tournament'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { registeredCount?: number; maxCapacity?: number };
          setTournamentCount(Number(data.registeredCount ?? 0));
          setTournamentCapacity(Number(data.maxCapacity ?? 400));
        } else {
          setTournamentCount(0);
          setTournamentCapacity(400);
        }
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/tournament');
      }
    );

    const unsubChristmasBanner = onSnapshot(
      doc(db, 'publicMeta', 'christmasBanner'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { enabled?: boolean };
          const nextEnabled = data.enabled !== false;
          setChristmasBannerEnabled(nextEnabled);
          try {
            localStorage.setItem('fotres_christmas_banner_enabled', String(nextEnabled));
          } catch {
            // Ignore storage quota error
          }
        }
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/christmasBanner');
      }
    );

    const unsubJenYoAnvanMeta = onSnapshot(
      doc(db, 'publicMeta', 'jenYoAnvan'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { registeredCount?: number };
          setJenYoAnvanCount(Math.max(0, Number(data.registeredCount ?? 0)));
        } else {
          setJenYoAnvanCount(0);
        }
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/jenYoAnvan');
      }
    );

    const unsubMarketBulletin = onSnapshot(
      doc(db, 'publicMeta', 'marketBulletin'),
      (snap) => {
        const nextBulletin: MarketBulletin = snap.exists()
          ? (() => {
              const data = snap.data() as Partial<MarketBulletin>;
              return {
                ...DEFAULT_MARKET_BULLETIN,
                ...data,
                topSellingGoods:
                  Array.isArray(data.topSellingGoods) && data.topSellingGoods.length > 0
                    ? data.topSellingGoods
                    : DEFAULT_MARKET_BULLETIN.topSellingGoods,
              };
            })()
          : DEFAULT_MARKET_BULLETIN;
        setMarketBulletin(nextBulletin);
        writeCachedJson('fotres_cache_market_bulletin', nextBulletin);
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/marketBulletin');
      }
    );

    const unsubTestimonials = onSnapshot(
      doc(db, 'publicMeta', 'testimonials'),
      (snap) => {
        const nextTestimonials: TestimonialsConfig = snap.exists()
          ? (() => {
              const data = snap.data() as Partial<TestimonialsConfig>;
              return {
                ...DEFAULT_TESTIMONIALS_CONFIG,
                ...data,
                enabled: data.enabled !== false,
                items: Array.isArray(data.items) ? data.items : DEFAULT_TESTIMONIALS_CONFIG.items,
              };
            })()
          : DEFAULT_TESTIMONIALS_CONFIG;
        setTestimonialsConfig(nextTestimonials);
        writeCachedJson('fotres_cache_testimonials', nextTestimonials);
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/testimonials');
      }
    );

    const unsubJackpotState = onSnapshot(
      doc(db, 'publicMeta', 'jackpotState'),
      (snap) => {
        const nextState = buildJackpotStateFromSnapshot(snap);
        setJackpotState(nextState);
        writeCachedJson('fotres_cache_jackpot_state', nextState);
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/jackpotState');
      }
    );

    return () => {
      unsubTourney();
      unsubChristmasBanner();
      unsubJenYoAnvanMeta();
      unsubMarketBulletin();
      unsubTestimonials();
      unsubJackpotState();
    };
  }, [authReady, reportListenerError]);

  // Tab-scoped secondary public listeners (only fetched when user visits relevant tabs)
  useEffect(() => {
    if (!authReady) return;
    const needsGroupPosts = activeTab === 'gwoup' || activeTab === 'sevis' || (isAdmin && activeTab === 'admin');
    if (!needsGroupPosts) return;
    const unsubPosts = onSnapshot(
      query(collection(db, 'groupPosts'), orderBy('createdAt', 'desc'), limit(PUBLIC_POSTS_LIMIT)),
      (snap) => {
        setGroupPosts(snap.docs.map((d) => d.data() as GroupPost));
      },
      (err) => {
        reportListenerError(err, OperationType.LIST, 'groupPosts');
      }
    );
    return () => unsubPosts();
  }, [authReady, activeTab, isAdmin, reportListenerError]);

  useEffect(() => {
    if (!authReady) return;
    const needsLoyaltyLeaderboard = activeTab === 'bous' || activeTab === 'sevis' || (isAdmin && activeTab === 'admin');
    if (!needsLoyaltyLeaderboard) return;
    const unsubLoyaltyProfiles = onSnapshot(
      query(
        collection(db, 'loyaltyProfiles'),
        orderBy('points', 'desc'),
        limit(PUBLIC_LOYALTY_LEADERBOARD_LIMIT)
      ),
      (snap) => {
        setLoyaltyProfiles(snap.docs.map((d) => d.data() as LoyaltyProfile));
      },
      (err) => {
        reportListenerError(err, OperationType.LIST, 'loyaltyProfiles');
      }
    );
    return () => unsubLoyaltyProfiles();
  }, [authReady, activeTab, isAdmin, reportListenerError]);

  useEffect(() => {
    if (!authReady) return;
    const needsSolLocks = activeTab === 'sevis' || (isAdmin && activeTab === 'admin');
    if (!needsSolLocks) return;
    const unsubSolSeatLocks = onSnapshot(
      query(collection(db, 'solSeatLocks'), limit(150)),
      (snap) => {
        setSolSeatLocks(snap.docs.map((d) => d.data() as SolSeatLock));
      },
      (err) => {
        reportListenerError(err, OperationType.LIST, 'solSeatLocks');
      }
    );
    return () => unsubSolSeatLocks();
  }, [authReady, activeTab, isAdmin, reportListenerError]);

  useEffect(() => {
    if (!authReady || !isAdmin || activeTab !== 'admin') return;
    const unsubCaisses = onSnapshot(
      doc(db, 'publicMeta', 'caisses'),
      (snap) => {
        setCaissesCounters(buildCaissesCountersFromSnapshot(snap));
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/caisses');
      }
    );
    const unsubGameStats = onSnapshot(
      doc(db, 'publicMeta', 'gameStats'),
      (snap) => {
        setGameStats(buildGameStatsFromSnapshot(snap));
      },
      (err) => {
        reportListenerError(err, OperationType.GET, 'publicMeta/gameStats');
      }
    );
    return () => {
      unsubCaisses();
      unsubGameStats();
    };
  }, [authReady, isAdmin, activeTab, reportListenerError]);

  // Ensure verified non-admin client always has a 0/30 Kazye Pwen profile and bounded O(1) self-doc listener
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isAdmin) {
      setOwnLoyaltyProfile(null);
      return;
    }
    const displayName =
      (profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres').trim().slice(0, 100) ||
      'Kliyan Fòtres';
    let ensuredKey = '';
    let ensuring = false;

    const unsubOwnLoyalty = onSnapshot(
      doc(db, 'loyaltyProfiles', user.uid),
      (snap) => {
        const data = snap.exists() ? (snap.data() as LoyaltyProfile) : null;
        setOwnLoyaltyProfile(data);
        if (snap.metadata.fromCache || ensuring) {
          return;
        }
        const targetKey = `${user.uid}:${displayName}`;
        if ((!data || data.displayName !== displayName) && ensuredKey !== targetKey) {
          ensuring = true;
          void ensureLoyaltyProfile(user.uid, displayName)
            .then(() => {
              ensuredKey = targetKey;
            })
            .catch(() => {
              // Permission or real write errors are already logged via handleFirestoreError inside ensureLoyaltyProfile
            })
            .finally(() => {
              ensuring = false;
            });
        }
      },
      (err) => {
        reportListenerError(err, OperationType.GET, `loyaltyProfiles/${user.uid}`);
      }
    );
    return () => unsubOwnLoyalty();
  }, [authReady, user, profile?.displayName, isAdmin, reportListenerError]);

  // Purge any leftover "Witzer" test agent, legacy "ajan2026", or corrupt cache keys on mount
  useEffect(() => {
    purgeWitzerFromLocalStorage();
    purgeLegacyAjan2026FromLocalStorage();
    sanitizeStaleBrowserStorage(user?.uid || null);
  }, [user?.uid]);

  // Real-time listener on signed office agent contract so admin deletion immediately kicks active sessions
  useEffect(() => {
    purgeWitzerFromLocalStorage();
    purgeLegacyAjan2026FromLocalStorage();
    if (!authReady || !user || !emailVerified) {
      setActiveAgentContract(null);
      setHasServerAgentContract(false);
      return;
    }
    try {
      const cached = localStorage.getItem(`fotres_agent_contract_${user.uid}`);
      if (cached) {
        const parsed = JSON.parse(cached) as AgentContract;
        const isStaleLegacy =
          isTestWitzerAgentName(parsed?.fullName) ||
          isLegacyDefaultAjan2026(parsed) ||
          parsed?.agentUid !== user.uid ||
          (!isAdmin && !parsed?.authorizedAgentDocId);
        if (isStaleLegacy) {
          clearAgentLocalStorage(user.uid);
          void removeAgentContractCompletely(user.uid);
        } else if (parsed && parsed.acceptedRules && parsed.faceVerified) {
          setActiveAgentContract(parsed);
        }
      }
    } catch {
      clearAgentLocalStorage(user.uid);
    }

    const unsubOwnContract = onSnapshot(
      doc(db, 'agentContracts', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as AgentContract;
          const isStaleLegacy =
            isTestWitzerAgentName(data.fullName) ||
            isLegacyDefaultAjan2026(data) ||
            (!isAdmin && !data.authorizedAgentDocId);
          if (isStaleLegacy) {
            clearAgentLocalStorage(user.uid);
            setActiveAgentContract(null);
            setHasServerAgentContract(false);
            void removeAgentContractCompletely(user.uid);
          } else if (data.acceptedRules) {
            setActiveAgentContract(data);
            setHasServerAgentContract(true);
          }
        } else {
          clearAgentLocalStorage(user.uid);
          setActiveAgentContract(null);
          setHasServerAgentContract(false);
        }
      },
      () => {
        setHasServerAgentContract(false);
      }
    );

    return () => {
      unsubOwnContract();
    };
  }, [authReady, user, emailVerified, isAdmin]);

  // Private listeners: scoped strictly by role AND active screen/modal so startup & public navigation stay fast
  const needsAdminDashboard = isAdmin && (activeTab === 'admin' || activeTab === 'bous');
  const needsAdminBackgroundJobs = isAdmin && activeTab === 'admin';
  const needsClientPortalData =
    !isAdmin &&
    (activeTab === 'bous' ||
      activeTab === 'demand' ||
      activeTab === 'sevis' ||
      ideaModalOpen ||
      tourneyModalOpen ||
      insuranceModalOpen ||
      agentSupportOpen ||
      evalTestOpen);
  const needsSolData =
    needsAdminDashboard ||
    (activeTab === 'guichet' && (isAdmin || Boolean(activeAgentContract) || hasServerAgentContract)) ||
    (!isAdmin && activeTab === 'sevis');

  useEffect(() => {
    if (!authReady || !user || !emailVerified) {
      setLoanApplications([]);
      setTournamentRegistrations([]);
      setDisciplineMessages([]);
      setSupportMessages([]);
      setLoanPayments([]);
      setLoanTopUpRequests([]);
      setInsuranceClaims([]);
      setAllUsers([]);
      setAuditReceipts([]);
      setLoyaltyOperations([]);
      setBlockedSavings([]);
      setKanneList([]);
      setDigitalReceipts([]);
      setOwnDebitCard(null);
      setAdminDebitCards([]);
      setPartnerBusinesses([]);
      setPartnerDirectory([]);
      setDebitTransactions([]);
      setOfficeExpenses([]);
      setAgentContracts([]);
      setIdArchiveEntries([]);
      setOfficeReceiptArchive([]);
      setBlacklistEntries([]);
      setBlacklistAppointments([]);
      setJenYoAnvanEntries([]);
      setGameGiftClaims([]);
      setRegisteredGamePlays([]);
      setSolMemberships([]);
      setSolPayments([]);
      setCloudBackups([]);
      setAuthorizedAgents([]);
      setAuthorizedAgentsLoaded(false);
      setBlockedAgents([]);
      setBlockedAgentsLoaded(false);
      setAgentBlockedNotice(null);
      setAgentPresences([]);
      setJackpotWinners([]);
      setJackpotCycleEntries([]);
      return;
    }

    const toMillis = (val: unknown): number => {
      if (val && typeof val === 'object') {
        if ('toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
          return (val as { toMillis: () => number }).toMillis();
        }
        if ('seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
          return (val as { seconds: number }).seconds * 1000;
        }
      }
      return 0;
    };
    const sortDesc = <T extends { createdAt?: unknown }>(items: T[]): T[] =>
      [...items].sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));

    const unsubs: Array<() => void> = [];

    // 1. Lightweight always-on listeners when authenticated (home badges, kanne status & agent gate check)
    const kanneQ = needsAdminDashboard
      ? query(
          collection(db, 'kanneSabotay'),
          orderBy('createdAt', 'desc'),
          limit(ADMIN_LEDGER_WINDOW_LIMIT)
        )
      : !isAdmin
        ? query(
            collection(db, 'kanneSabotay'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (kanneQ) {
      unsubs.push(
        onSnapshot(
          kanneQ,
          (snap) => setKanneList(sortDesc(snap.docs.map((d) => d.data() as KanneSabotay))),
          (err) => reportListenerError(err, OperationType.LIST, 'kanneSabotay')
        )
      );
    }

    const jenYoAnvanQ = isAdmin
      ? query(collection(db, 'jenYoAnvan'), orderBy('createdAt', 'desc'), limit(25))
      : query(collection(db, 'jenYoAnvan'), where('userId', '==', user.uid), limit(5));
    unsubs.push(
      onSnapshot(
        jenYoAnvanQ,
        (snap) => setJenYoAnvanEntries(sortDesc(snap.docs.map((d) => d.data() as JenYoAnvanEntry))),
        (err) => reportListenerError(err, OperationType.LIST, 'jenYoAnvan')
      )
    );

    const jackpotWinnersQ = needsAdminDashboard
      ? query(collection(db, 'jackpotWinners'), orderBy('createdAt', 'desc'), limit(50))
      : query(collection(db, 'jackpotWinners'), where('userId', '==', user.uid), limit(6));
    unsubs.push(
      onSnapshot(
        jackpotWinnersQ,
        (snap) => setJackpotWinners(sortDesc(snap.docs.map((d) => d.data() as JackpotWinnerRecord))),
        (err) => reportListenerError(err, OperationType.LIST, 'jackpotWinners')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'authorizedAgents'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAuthorizedAgents(sortDesc(snap.docs.map((d) => d.data() as AuthorizedAgent)));
            setAuthorizedAgentsLoaded(true);
          },
          (err) => {
            setAuthorizedAgentsLoaded(true);
            reportListenerError(err, OperationType.LIST, 'authorizedAgents');
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'blockedAgents'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setBlockedAgents(sortDesc(snap.docs.map((d) => d.data() as BlockedAgentRecord)));
            setBlockedAgentsLoaded(true);
          },
          (err) => {
            setBlockedAgentsLoaded(true);
            reportListenerError(err, OperationType.LIST, 'blockedAgents');
          }
        )
      );
    } else {
      const normEmail = normalizeAgentEmail(user.email || '');
      if (normEmail) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'authorizedAgents'), where('emailNormalized', '==', normEmail), limit(5)),
            (snap) => {
              setAuthorizedAgents(snap.docs.map((d) => d.data() as AuthorizedAgent));
              setAuthorizedAgentsLoaded(true);
            },
            (err) => {
              setAuthorizedAgentsLoaded(true);
              reportListenerError(err, OperationType.LIST, 'authorizedAgents');
            }
          )
        );
        unsubs.push(
          onSnapshot(
            query(collection(db, 'blockedAgents'), where('emailNormalized', '==', normEmail), limit(5)),
            (snap) => {
              setBlockedAgents(snap.docs.map((d) => d.data() as BlockedAgentRecord));
              setBlockedAgentsLoaded(true);
            },
            (err) => {
              setBlockedAgentsLoaded(true);
              reportListenerError(err, OperationType.LIST, 'blockedAgents');
            }
          )
        );
      } else {
        setAuthorizedAgents([]);
        setAuthorizedAgentsLoaded(true);
        setBlockedAgents([]);
        setBlockedAgentsLoaded(true);
      }
    }

    // 1b. Always-on loan schedules, payments, discipline notifications, blacklist & Top-Up listeners for verified clients (powers Header Bell & auto reminder popups on any tab)
    const loansQ = needsAdminDashboard
      ? query(
          collection(db, 'loanApplications'),
          orderBy('createdAt', 'desc'),
          limit(ADMIN_LEDGER_WINDOW_LIMIT)
        )
      : !isAdmin
        ? query(
            collection(db, 'loanApplications'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (loansQ) {
      unsubs.push(
        onSnapshot(
          loansQ,
          (snap) => setLoanApplications(sortDesc(snap.docs.map((d) => d.data() as LoanApplication))),
          (err) => reportListenerError(err, OperationType.LIST, 'loanApplications')
        )
      );
    }

    const payQ = needsAdminDashboard
      ? query(
          collection(db, 'loanPayments'),
          orderBy('createdAt', 'desc'),
          limit(ADMIN_LEDGER_WINDOW_LIMIT)
        )
      : !isAdmin
        ? query(
            collection(db, 'loanPayments'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (payQ) {
      unsubs.push(
        onSnapshot(
          payQ,
          (snap) => setLoanPayments(sortDesc(snap.docs.map((d) => d.data() as LoanPayment))),
          (err) => reportListenerError(err, OperationType.LIST, 'loanPayments')
        )
      );
    }

    const discQ = needsAdminDashboard
      ? query(
          collection(db, 'disciplineMessages'),
          orderBy('createdAt', 'desc'),
          limit(ADMIN_RECENT_WINDOW_LIMIT)
        )
      : !isAdmin
        ? query(
            collection(db, 'disciplineMessages'),
            where('targetUserId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (discQ) {
      unsubs.push(
        onSnapshot(
          discQ,
          (snap) => setDisciplineMessages(sortDesc(snap.docs.map((d) => d.data() as DisciplineMessage))),
          (err) => reportListenerError(err, OperationType.LIST, 'disciplineMessages')
        )
      );
    }

    const blacklistEntriesQ = needsAdminDashboard
      ? query(collection(db, 'blacklistEntries'), limit(ADMIN_LEDGER_WINDOW_LIMIT))
      : !isAdmin
        ? query(
            collection(db, 'blacklistEntries'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (blacklistEntriesQ) {
      unsubs.push(
        onSnapshot(
          blacklistEntriesQ,
          (snap) =>
            setBlacklistEntries(
              sortDesc(
                snap.docs
                  .map((d) => d.data() as BlacklistEntry)
                  .filter((item) => !isTestCasnackBlacklistEntry(item))
              )
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'blacklistEntries')
        )
      );
    }

    const topUpQ = needsAdminDashboard
      ? query(
          collection(db, 'loanTopUpRequests'),
          orderBy('createdAt', 'desc'),
          limit(ADMIN_LEDGER_WINDOW_LIMIT)
        )
      : !isAdmin
        ? query(
            collection(db, 'loanTopUpRequests'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          )
        : null;
    if (topUpQ) {
      unsubs.push(
        onSnapshot(
          topUpQ,
          (snap) =>
            setLoanTopUpRequests(
              sortDesc(snap.docs.map((d) => ({ ...(d.data() as LoanTopUpRequest), id: d.id })))
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'loanTopUpRequests')
        )
      );
    }

    // 2. Client portal & Admin dashboard records (loaded when entering client tabs/modals or Admin tab)
    if (needsAdminDashboard || needsClientPortalData) {

      const tourneyQ = needsAdminDashboard
        ? query(
            collection(db, 'tournamentRegistrations'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'tournamentRegistrations'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          tourneyQ,
          (snap) =>
            setTournamentRegistrations(sortDesc(snap.docs.map((d) => d.data() as TournamentRegistration))),
          (err) => reportListenerError(err, OperationType.LIST, 'tournamentRegistrations')
        )
      );

      const supportQ = needsAdminDashboard
        ? query(
            collection(db, 'supportMessages'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_RECENT_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'supportMessages'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          supportQ,
          (snap) => setSupportMessages(sortDesc(snap.docs.map((d) => d.data() as SupportMessage))),
          (err) => reportListenerError(err, OperationType.LIST, 'supportMessages')
        )
      );

      const claimsQ = needsAdminDashboard
        ? query(
            collection(db, 'insuranceClaims'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'insuranceClaims'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          claimsQ,
          (snap) => setInsuranceClaims(sortDesc(snap.docs.map((d) => d.data() as InsuranceClaim))),
          (err) => reportListenerError(err, OperationType.LIST, 'insuranceClaims')
        )
      );

      const loyaltyOpsQ = needsAdminDashboard
        ? query(
            collection(db, 'loyaltyOperations'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_RECENT_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'loyaltyOperations'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          loyaltyOpsQ,
          (snap) => setLoyaltyOperations(sortDesc(snap.docs.map((d) => d.data() as LoyaltyOperation))),
          (err) => reportListenerError(err, OperationType.LIST, 'loyaltyOperations')
        )
      );

      const blockedSavingsQ = needsAdminDashboard
        ? query(
            collection(db, 'blockedSavings'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'blockedSavings'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          blockedSavingsQ,
          (snap) =>
            setBlockedSavings(sortDesc(snap.docs.map((d) => d.data() as BlockedSavingsReservation))),
          (err) => reportListenerError(err, OperationType.LIST, 'blockedSavings')
        )
      );

      const digitalReceiptsQ = needsAdminDashboard
        ? query(
            collection(db, 'digitalReceipts'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'digitalReceipts'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          digitalReceiptsQ,
          (snap) => setDigitalReceipts(sortDesc(snap.docs.map((d) => d.data() as DigitalReceipt))),
          (err) => reportListenerError(err, OperationType.LIST, 'digitalReceipts')
        )
      );

      if (!needsAdminDashboard) {
        unsubs.push(
          onSnapshot(
            doc(db, 'debitCards', user.uid),
            (snap) => setOwnDebitCard(snap.exists() ? (snap.data() as DebitCardRecord) : null),
            (err) => reportListenerError(err, OperationType.GET, `debitCards/${user.uid}`)
          )
        );
      }

      const debitTxnsQ = needsAdminDashboard
        ? query(
            collection(db, 'debitTransactions'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'debitTransactions'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          debitTxnsQ,
          (snap) =>
            setDebitTransactions(sortDesc(snap.docs.map((d) => d.data() as DebitCardTransaction))),
          (err) => reportListenerError(err, OperationType.LIST, 'debitTransactions')
        )
      );

      const blacklistAppointmentsQ = needsAdminDashboard
        ? query(collection(db, 'blacklistAppointments'), limit(ADMIN_LEDGER_WINDOW_LIMIT))
        : query(
            collection(db, 'blacklistAppointments'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          blacklistAppointmentsQ,
          (snap) =>
            setBlacklistAppointments(
              sortDesc(
                snap.docs
                  .map((d) => d.data() as BlacklistAppointment)
                  .filter((appt) => !isTestCasnackBlacklistName(appt.fullName))
              )
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'blacklistAppointments')
        )
      );

      const gameGiftClaimsQ = needsAdminDashboard
        ? query(
            collection(db, 'gameGiftClaims'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'gameGiftClaims'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          gameGiftClaimsQ,
          (snap) => setGameGiftClaims(sortDesc(snap.docs.map((d) => d.data() as GameGiftClaim))),
          (err) => reportListenerError(err, OperationType.LIST, 'gameGiftClaims')
        )
      );

      const registeredGamePlaysQ = needsAdminDashboard
        ? query(
            collection(db, 'registeredGamePlays'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          )
        : query(
            collection(db, 'registeredGamePlays'),
            where('userId', '==', user.uid),
            limit(CLIENT_RECORDS_LIMIT)
          );
      unsubs.push(
        onSnapshot(
          registeredGamePlaysQ,
          (snap) =>
            setRegisteredGamePlays(sortDesc(snap.docs.map((d) => d.data() as RegisteredGamePlay))),
          (err) => reportListenerError(err, OperationType.LIST, 'registeredGamePlays')
        )
      );
    }

    // 3. Sol Fòtres listeners (Admin tab, Guichet, or Client Services)
    if (needsSolData) {
      const solMembershipsQ =
        isAdmin || hasServerAgentContract || Boolean(activeAgentContract)
          ? query(
              collection(db, 'solMemberships'),
              orderBy('createdAt', 'desc'),
              limit(ADMIN_LEDGER_WINDOW_LIMIT)
            )
          : query(
              collection(db, 'solMemberships'),
              where('userId', '==', user.uid),
              limit(CLIENT_RECORDS_LIMIT)
            );
      unsubs.push(
        onSnapshot(
          solMembershipsQ,
          (snap) => setSolMemberships(sortDesc(snap.docs.map((d) => d.data() as SolMembership))),
          (err) => reportListenerError(err, OperationType.LIST, 'solMemberships')
        )
      );

      const solPaymentsQ =
        isAdmin || hasServerAgentContract || Boolean(activeAgentContract)
          ? query(
              collection(db, 'solPayments'),
              orderBy('createdAt', 'desc'),
              limit(ADMIN_LEDGER_WINDOW_LIMIT)
            )
          : query(
              collection(db, 'solPayments'),
              where('userId', '==', user.uid),
              limit(CLIENT_RECORDS_LIMIT)
            );
      unsubs.push(
        onSnapshot(
          solPaymentsQ,
          (snap) => setSolPayments(sortDesc(snap.docs.map((d) => d.data() as SolPayment))),
          (err) => reportListenerError(err, OperationType.LIST, 'solPayments')
        )
      );
    }

    // 4. Admin-only heavy back-office collections (loaded ONLY when Admin tab is open)
    if (needsAdminDashboard) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(ADMIN_RECENT_WINDOW_LIMIT)),
          (snap) =>
            setAllUsers(
              snap.docs
                .map((d) => d.data() as UserProfile)
                .filter((u) => !isAdminEmail(u.email))
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'users')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'auditReceipts'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_RECENT_WINDOW_LIMIT)
          ),
          (snap) => {
            setAuditReceipts(snap.docs.map((d) => d.data() as AuditReceipt));
            setAuditReady(true);
          },
          (err) => {
            setAuditReady(true);
            reportListenerError(err, OperationType.LIST, 'auditReceipts');
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'agentContracts'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_RECENT_WINDOW_LIMIT)
          ),
          (snap) => {
            const allContracts = snap.docs.map((d) => d.data() as AgentContract);
            const hasWitzer = allContracts.some((c) => isTestWitzerAgentName(c.fullName));
            if (hasWitzer) {
              void purgeWitzerTestAgents(allContracts);
            }
            setAgentContracts(allContracts.filter((c) => !isTestWitzerAgentName(c.fullName)));
          },
          (err) => reportListenerError(err, OperationType.LIST, 'agentContracts')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'debitCards'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => setAdminDebitCards(snap.docs.map((d) => d.data() as DebitCardRecord)),
          (err) => reportListenerError(err, OperationType.LIST, 'debitCards')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'partnerBusinesses'), limit(100)),
          (snap) => setPartnerBusinesses(sortDesc(snap.docs.map((d) => d.data() as PartnerBusiness))),
          (err) => reportListenerError(err, OperationType.LIST, 'partnerBusinesses')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'partnerDirectory'), limit(100)),
          (snap) => setPartnerDirectory(sortDesc(snap.docs.map((d) => d.data() as PartnerDirectoryEntry))),
          (err) => reportListenerError(err, OperationType.LIST, 'partnerDirectory')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminIdArchive'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) =>
            setIdArchiveEntries(
              snap.docs.map((d) => ({
                ...(d.data() as ClientIdArchiveEntry),
                id: d.id,
              }))
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'adminIdArchive')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'officeReceiptArchive'), orderBy('createdAt', 'desc'), limit(80)),
          (snap) =>
            setOfficeReceiptArchive(
              snap.docs.map((d) => ({
                ...(d.data() as OfficeReceiptArchiveEntry),
                id: d.id,
              }))
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'officeReceiptArchive')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'officeExpenses'),
            orderBy('createdAt', 'desc'),
            limit(ADMIN_LEDGER_WINDOW_LIMIT)
          ),
          (snap) => setOfficeExpenses(sortDesc(snap.docs.map((d) => d.data() as OfficeExpense))),
          (err) => reportListenerError(err, OperationType.LIST, 'officeExpenses')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'cloudBackups'), orderBy('createdAt', 'desc'), limit(10)),
          (snap) => setCloudBackups(sortDesc(snap.docs.map((d) => d.data() as CloudBackupRecord))),
          (err) => reportListenerError(err, OperationType.LIST, 'cloudBackups')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'agentPresence'), orderBy('lastSeenMs', 'desc'), limit(100)),
          (snap) => setAgentPresences(snap.docs.map((d) => d.data() as AgentPresenceRecord)),
          (err) => reportListenerError(err, OperationType.LIST, 'agentPresence')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'officeDossierBackups'), orderBy('createdAt', 'desc'), limit(80)),
          (snap) =>
            setOfficeDossierBackups(
              snap.docs.map((d) => ({ ...(d.data() as OfficeDossierBackup), id: d.id }))
            ),
          (err) => reportListenerError(err, OperationType.LIST, 'officeDossierBackups')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'jackpotCycleEntries'), orderBy('createdAt', 'desc'), limit(80)),
          (snap) =>
            setJackpotCycleEntries(sortDesc(snap.docs.map((d) => d.data() as JackpotCycleEntry))),
          (err) => reportListenerError(err, OperationType.LIST, 'jackpotCycleEntries')
        )
      );
    } else {
      setAuditReady(false);
      setAgentContracts([]);
      setAdminDebitCards([]);
      setPartnerBusinesses([]);
      setPartnerDirectory([]);
      setIdArchiveEntries([]);
      setOfficeReceiptArchive([]);
      setOfficeExpenses([]);
      setCloudBackups([]);
      setAgentPresences([]);
      setOfficeDossierBackups([]);
      setJackpotCycleEntries([]);
    }

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [
    authReady,
    user,
    isAdmin,
    hasServerAgentContract,
    activeAgentContract,
    needsAdminDashboard,
    needsClientPortalData,
    needsSolData,
    reportListenerError,
  ]);

  // Silent automatic nightly cloud backup when Administration is active (deferred so it never blocks UI paint)
  useEffect(() => {
    if (!authReady || !needsAdminBackgroundJobs) return;
    if (allUsers.length === 0 && loanApplications.length === 0 && solMemberships.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runSilentNightlyCloudBackupIfNeeded({
        isAdmin,
        users: allUsers,
        loanApplications,
        loanPayments,
        kanneList,
        solMemberships,
        solPayments,
        officeReceiptArchive,
        caissesCounters,
      });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [
    authReady,
    needsAdminBackgroundJobs,
    isAdmin,
    allUsers,
    loanApplications,
    loanPayments,
    kanneList,
    solMemberships,
    solPayments,
    officeReceiptArchive,
    caissesCounters,
  ]);

  // Automatic 15-minute inactivity auto-logout for Espas Administration and Gichè Ajan
  useInactivityAutoLogout({
    enabled: (activeTab === 'admin' && isAdmin) || activeTab === 'guichet',
    timeoutMs: 15 * 60 * 1000,
    onTimeout: () => {
      if (activeTab === 'admin' && isAdmin) {
        setActiveTab('akey');
        void logout();
      } else if (activeTab === 'guichet') {
        setActiveAgentContract(null);
        setActiveTab('akey');
        if (!isAdmin) {
          void logout();
        }
      }
    },
  });

  // Automatic Blacklist Sweep for severely delinquent / unpaid loans (deferred so Admin dashboard renders first)
  useEffect(() => {
    if (!authReady || !needsAdminBackgroundJobs || autoBlacklistRanRef.current) return;
    if (allUsers.length === 0 && loanApplications.length === 0) return;
    const timer = window.setTimeout(() => {
      autoBlacklistRanRef.current = true;
      void runAutoBlacklistCheckForDelinquentLoans({
        users: allUsers,
        loanApplications,
        loanPayments,
        existingBlacklist: blacklistEntries,
      });
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [authReady, needsAdminBackgroundJobs, allUsers, loanApplications, loanPayments, blacklistEntries]);

  const ownJenYoAnvanEntry = React.useMemo(() => {
    if (!user) return null;
    return jenYoAnvanEntries.find((e) => e.userId === user.uid) || null;
  }, [jenYoAnvanEntries, user]);

  const mergedLoyaltyProfiles = React.useMemo(() => {
    if (!ownLoyaltyProfile) return loyaltyProfiles;
    const exists = loyaltyProfiles.some((p) => p.userId === ownLoyaltyProfile.userId);
    return exists ? loyaltyProfiles : [...loyaltyProfiles, ownLoyaltyProfile];
  }, [loyaltyProfiles, ownLoyaltyProfile]);

  const clientLoanBundle = React.useMemo(
    () =>
      authReady && user?.emailVerified && !isAdmin
        ? buildClientLoanSchedules({
            loanApplications,
            loanPayments,
            profile,
            blacklistEntries,
          })
        : null,
    [authReady, user?.emailVerified, isAdmin, loanApplications, loanPayments, profile, blacklistEntries]
  );

  useEffect(() => {
    if (!authReady || !user?.emailVerified || isAdmin || activeTab === 'guichet') return;
    const rem = clientLoanBundle?.reminder;
    if (
      !rem ||
      (rem.urgency !== 'overdue' && rem.urgency !== 'today' && rem.urgency !== 'tomorrow_24h')
    ) {
      return;
    }
    const seenKey = `fotres_alert_seen_${user.uid}_${rem.dueDateKey}_${rem.urgency}`;
    try {
      if (sessionStorage.getItem(seenKey) === '1') return;
      sessionStorage.setItem(seenKey, '1');
    } catch {
      // Ignore sessionStorage error
    }
    setPaymentAlertOpen(true);
  }, [authReady, user?.emailVerified, user?.uid, isAdmin, activeTab, clientLoanBundle]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenService = (service: ServiceKey) => {
    setActiveService(service);
    setActiveTab('sevis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const matchedAuthorizedAgent = React.useMemo(
    () => findActiveAuthorizedAgentByEmail(user?.email, authorizedAgents),
    [user?.email, authorizedAgents]
  );

  const blockedAgentRecord = React.useMemo(
    () =>
      !isAdmin
        ? findBlockedAgentMatch({
            email: user?.email,
            agentCode: activeAgentContract?.agentCode,
            blockedAgents,
          })
        : null,
    [isAdmin, user?.email, activeAgentContract?.agentCode, blockedAgents]
  );

  // Immediately revoke & kick active agent session if Admin deletes or blocks their account
  useEffect(() => {
    if (!authReady || !user || isAdmin) {
      setAgentBlockedNotice(null);
      return;
    }
    const isBlocked = blockedAgentsLoaded && Boolean(blockedAgentRecord);
    const isRevoked =
      authorizedAgentsLoaded &&
      !matchedAuthorizedAgent &&
      Boolean(activeAgentContract || hasServerAgentContract || activeTab === 'guichet');

    if (isBlocked || isRevoked) {
      clearAgentLocalStorage(user.uid);
      setActiveAgentContract(null);
      setHasServerAgentContract(false);
      setAgentGateOpen(false);
      setAgentBlockedNotice(
        'Aksè Refize : Kont ajan sa a siprime pa Direction Administration. Ou pa gen otorizasyon ankò.'
      );
    } else if (
      matchedAuthorizedAgent &&
      activeAgentContract &&
      (isLegacyDefaultAjan2026(activeAgentContract) ||
        (activeAgentContract.agentCode || '').trim().toUpperCase() !==
          matchedAuthorizedAgent.agentCode.trim().toUpperCase())
    ) {
      clearAgentLocalStorage(user.uid);
      setActiveAgentContract(null);
      setHasServerAgentContract(false);
      void removeAgentContractCompletely(user.uid);
    } else if (matchedAuthorizedAgent && !isBlocked) {
      setAgentBlockedNotice(null);
    }
  }, [
    authReady,
    user,
    isAdmin,
    blockedAgentsLoaded,
    blockedAgentRecord,
    authorizedAgentsLoaded,
    matchedAuthorizedAgent,
    activeAgentContract,
    hasServerAgentContract,
    activeTab,
  ]);

  const effectiveAgentContract = React.useMemo<AgentContract | null>(() => {
    if (isAdmin && user) {
      if (activeAgentContract) return activeAgentContract;
      const haiti = getHaitiTimeInfo();
      return {
        id: user.uid,
        agentUid: user.uid,
        agentEmail: user.email || 'fotresmikrokredi@gmail.com',
        agentCode: ADMIN_GUICHET_PREVIEW_CODE,
        zone: 'Delmas 24',
        role: 'Toulede',
        fullName: profile?.displayName || user.displayName || 'Direksyon Jeneral Fòtres',
        phone: profile?.phone || '+509 0000-0000',
        cinNumber: 'ADMIN-DIREKSYON',
        branch: 'Biwo Delmas 24',
        idPhotoPreview: '',
        selfiePhotoPreview: '',
        faceVerified: true,
        faceMatchSummary: 'Aksè Sipèvizè Direksyon Jeneral',
        signatureDataUrl: '',
        acceptedRules: true,
        monthlySalaryGoud: AGENT_MONTHLY_SALARY_GOUD,
        signedAtLabel: `${haiti.dateLabel} · Aksè Direksyon`,
      };
    }
    if (blockedAgentRecord) {
      return null;
    }
    if (activeAgentContract && (!authorizedAgentsLoaded || matchedAuthorizedAgent)) {
      return {
        ...activeAgentContract,
        authorizedAgentDocId: matchedAuthorizedAgent?.id || activeAgentContract.authorizedAgentDocId,
        agentCode: matchedAuthorizedAgent?.agentCode || activeAgentContract.agentCode,
        zone: matchedAuthorizedAgent?.zone || activeAgentContract.zone || activeAgentContract.branch,
        role: matchedAuthorizedAgent?.role || activeAgentContract.role || 'Toulede',
      };
    }
    return null;
  }, [
    activeAgentContract,
    isAdmin,
    user,
    profile?.displayName,
    profile?.phone,
    blockedAgentRecord,
    authorizedAgentsLoaded,
    matchedAuthorizedAgent,
  ]);

  const agentConnectionInfo = React.useMemo(() => {
    if (!user?.uid || !effectiveAgentContract) return null;
    const storageKey = `fotres_agent_conn_${user.uid}_${effectiveAgentContract.agentCode}`;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { ms?: number; label?: string };
        if (parsed.ms && parsed.label) {
          return { ms: parsed.ms, label: parsed.label };
        }
      }
    } catch {
      // Ignore sessionStorage read failure
    }
    const haiti = getHaitiTimeInfo();
    const fresh = {
      ms: Date.now(),
      label: `${haiti.dateLabel} · ${haiti.timeLabel}`,
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(fresh));
    } catch {
      // Ignore sessionStorage write failure
    }
    return fresh;
  }, [user?.uid, effectiveAgentContract]);

  // Real-time workspace online/offline presence heartbeat for Admin monitoring
  useEffect(() => {
    if (!authReady || !user?.emailVerified || !effectiveAgentContract) return;
    if (!isAdmin && (!effectiveAgentContract.authorizedAgentDocId || blockedAgentRecord)) return;
    if (activeTab !== 'guichet') return;

    const writePresence = (isOnline: boolean) => {
      const haiti = getHaitiTimeInfo();
      const payload: Record<string, unknown> = {
        uid: user.uid,
        emailNormalized: normalizeAgentEmail(user.email || ''),
        agentCode: effectiveAgentContract.agentCode,
        zone: effectiveAgentContract.zone || effectiveAgentContract.branch,
        role: effectiveAgentContract.role || 'Toulede',
        online: isOnline,
        connectedAtMs: agentConnectionInfo?.ms || Date.now(),
        connectedAtLabel: agentConnectionInfo?.label || `${haiti.dateLabel} · ${haiti.timeLabel}`,
        lastSeenMs: Date.now(),
        lastSeenLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`,
        updatedAt: serverTimestamp(),
      };
      if (effectiveAgentContract.authorizedAgentDocId) {
        payload.authorizedAgentDocId = effectiveAgentContract.authorizedAgentDocId;
      }
      void setDoc(doc(db, 'agentPresence', user.uid), payload).catch(() => {
        // Non-blocking heartbeat error
      });
    };

    writePresence(true);
    const heartbeatTimer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        writePresence(true);
      }
    }, 30000);

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        writePresence(true);
      }
    };
    const handleLeavePage = () => {
      writePresence(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('pagehide', handleLeavePage);
    window.addEventListener('beforeunload', handleLeavePage);

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('pagehide', handleLeavePage);
      window.removeEventListener('beforeunload', handleLeavePage);
      writePresence(false);
    };
  }, [authReady, user, isAdmin, effectiveAgentContract, blockedAgentRecord, activeTab]);

  const handleOpenGuichetAccess = (targetSection: 'walkin' | 'workflow' = 'walkin') => {
    const roleSection =
      matchedAuthorizedAgent?.role === 'Anketè Teren'
        ? 'workflow'
        : matchedAuthorizedAgent?.role === 'Kesye Biwo'
        ? 'walkin'
        : targetSection;
    setGuichetInitialSection(roleSection);
    setPendingGuichetSection(roleSection);

    if (!isAdmin && (blockedAgentRecord || agentBlockedNotice)) {
      if (user) clearAgentLocalStorage(user.uid);
      setActiveAgentContract(null);
      setHasServerAgentContract(false);
      setAgentGateOpen(false);
      setAgentBlockedNotice(
        'Aksè Refize : Kont ajan sa a siprime pa Direction Administration. Ou pa gen otorizasyon ankò.'
      );
      handleSelectTab('guichet');
      return;
    }

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (!isAdmin && !matchedAuthorizedAgent && !effectiveAgentContract) {
      setAgentGateOpen(false);
      handleSelectTab('akey');
      return;
    }

    if (effectiveAgentContract) {
      handleSelectTab('guichet');
    } else {
      setAgentGateOpen(true);
    }
  };

  const handleOpenWorkflowDashboardAccess = () => {
    if (isAdmin) {
      setAdminInitialSubTab('workflow');
      handleSelectTab('admin');
    } else {
      handleOpenGuichetAccess('workflow');
    }
  };

  const handleToggleChristmasBanner = async (nextEnabled: boolean) => {
    setChristmasBannerEnabled(nextEnabled);
    try {
      localStorage.setItem('fotres_christmas_banner_enabled', String(nextEnabled));
    } catch {
      // Ignore storage error
    }
    await setDoc(doc(db, 'publicMeta', 'christmasBanner'), {
      enabled: nextEnabled,
      updatedAt: serverTimestamp(),
    });
  };

  const handleResetCurrentAgent = async () => {
    const targetUid = activeAgentContract?.agentUid || user?.uid || '';
    if (targetUid) {
      await removeAgentContractCompletely(targetUid);
      try {
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith(`fotres_agent_conn_${targetUid}_`)) {
            sessionStorage.removeItem(k);
          }
        });
      } catch {
        // Ignore sessionStorage cleanup failure
      }
    }
    purgeWitzerFromLocalStorage();
    setActiveAgentContract(null);
    if (activeTab === 'guichet') {
      setActiveTab('akey');
    }
  };

  const handleTriggerInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setInstallBannerOpen(true);
    } else {
      setInstallBannerOpen(true);
    }
  };

  const handleClearCacheAndRecover = async () => {
    setClearingSessionCache(true);
    try {
      await clearWalletCacheAndStaleSessions({ clearAgentState: false });
      setListenerRecoveryNotice(null);
      window.location.reload();
    } finally {
      setClearingSessionCache(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenInstall={() => void handleTriggerInstall()}
        isInstalled={isInstalled}
        onTriggerSecretStaffMenu={() => setStaffMenuOpen(true)}
        paymentReminder={clientLoanBundle?.reminder || null}
        unreadDisciplineCount={!isAdmin ? disciplineMessages.filter((m) => !m.acknowledged).length : 0}
        topUpUnlocked={Boolean(
          clientLoanBundle?.primaryActiveSchedule?.topUpEligible &&
            !loanTopUpRequests.some(
              (r) =>
                r.loanApplicationId === clientLoanBundle.primaryActiveSchedule?.loan.id &&
                (r.status === 'Ankou' || r.status === 'Apwouve')
            )
        )}
        onOpenCalendar={() => {
          handleSelectTab('bous');
          window.setTimeout(() => {
            document
              .getElementById('wallet-kalandriye')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 250);
        }}
        onOpenAlertModal={() => setPaymentAlertOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 pt-6 pb-28 md:pb-16">
        {listenerRecoveryNotice && (
          <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left no-print">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span className="font-semibold">{listenerRecoveryNotice}</span>
            </div>
            <button
              type="button"
              disabled={clearingSessionCache}
              onClick={() => void handleClearCacheAndRecover()}
              className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${clearingSessionCache ? 'animate-spin' : ''}`} />
              <span>{clearingSessionCache ? 'Ap Netwaye...' : 'Netwaye Cache & Rekonekte'}</span>
            </button>
          </div>
        )}
        {activeTab === 'akey' && (
          <HomeView
            selectedZone={selectedZone}
            onSelectZone={setSelectedZone}
            onNavigateTab={handleSelectTab}
            onOpenService={handleOpenService}
            onOpenAgentSupport={openAgentSupport}
            onOpenAssistant={(prompt) => {
              if (prompt) setAssistantPrompt(prompt);
              setAssistantOpen(true);
            }}
            onPrefillLoan={(amt, mos) => {
              setCalcAmount(amt);
              setCalcMonths(mos);
            }}
            tournamentCount={tournamentCount}
            tournamentCapacity={tournamentCapacity}
            jenYoAnvanCount={isAdmin ? Math.max(jenYoAnvanCount, jenYoAnvanEntries.length) : jenYoAnvanCount}
            ownJenYoAnvanEntry={ownJenYoAnvanEntry}
            kanneList={kanneList}
            christmasBannerEnabled={christmasBannerEnabled}
            marketBulletin={marketBulletin}
            testimonialsConfig={testimonialsConfig}
            caissesCounters={caissesCounters}
            gameStats={gameStats}
            jackpotState={jackpotState}
            jackpotWinners={jackpotWinners}
            loanApplications={loanApplications}
            loyaltyOperations={loyaltyOperations}
            loanPayments={loanPayments}
            playedRecords={registeredGamePlays}
            giftClaims={gameGiftClaims}
          />
        )}

        <Suspense
          fallback={
            <div className="py-12 text-left text-xs font-bold text-slate-500">
              Ap chaje seksyon an...
            </div>
          }
        >
          {activeTab === 'sevis' && (
            <ServicesView
              activeService={activeService}
              onSelectService={setActiveService}
              onNavigateTab={handleSelectTab}
              onOpenBusinessIdea={() => setIdeaModalOpen(true)}
              onOpenTournament={() => setTourneyModalOpen(true)}
              onOpenInsurance={() => setInsuranceModalOpen(true)}
              onOpenAssistant={(prompt) => {
                if (prompt) setAssistantPrompt(prompt);
                setAssistantOpen(true);
              }}
              onOpenAgentSupport={openAgentSupport}
              onStartEvaluationTest={openEvaluationTest}
              tournamentCount={tournamentCount}
              tournamentCapacity={tournamentCapacity}
              groupPosts={groupPosts}
              loanApplications={loanApplications}
              loyaltyProfiles={mergedLoyaltyProfiles}
              loyaltyOperations={loyaltyOperations}
              blockedSavings={blockedSavings}
              kanneList={kanneList}
              digitalReceipts={digitalReceipts}
              debitCard={ownDebitCard}
              debitTransactions={debitTransactions}
              marketBulletin={marketBulletin}
              solMemberships={solMemberships}
              solSeatLocks={solSeatLocks}
              activeBlacklistEntries={blacklistEntries.filter((e) => e.status === 'Aktif')}
              authorizedAgents={authorizedAgents}
            />
          )}

          {activeTab === 'gwoup' && (
            <GroupView posts={groupPosts} onNavigateTab={handleSelectTab} />
          )}

          {activeTab === 'kalkil' && (
            <CalculatorView
              initialAmount={calcAmount}
              initialMonths={calcMonths}
              onApplyWithCalculation={(amt, mos) => {
                setCalcAmount(amt);
                setCalcMonths(mos);
                handleSelectTab('demand');
              }}
              onOpenBlockedSavings={() => handleOpenService('epay_bloke')}
            />
          )}

          {activeTab === 'demand' && (
            <DemandView
              selectedZone={selectedZone}
              prefilledAmount={calcAmount}
              prefilledMonths={calcMonths}
              loanApplications={loanApplications}
              loyaltyOperations={loyaltyOperations}
              blacklistEntries={blacklistEntries}
              blacklistAppointments={blacklistAppointments}
              authorizedAgents={authorizedAgents}
              onNavigateTab={handleSelectTab}
              onOpenAgentSupport={openAgentSupport}
              onStartEvaluationTest={openEvaluationTest}
            />
          )}

          {activeTab === 'bous' && (
            <WalletView
              loanApplications={loanApplications}
              tournamentRegistrations={tournamentRegistrations}
              disciplineMessages={disciplineMessages}
              loanPayments={loanPayments}
              insuranceClaims={insuranceClaims}
              supportMessages={supportMessages}
              loyaltyProfiles={mergedLoyaltyProfiles}
              loyaltyOperations={loyaltyOperations}
              blockedSavings={blockedSavings}
              kanneList={kanneList}
              digitalReceipts={digitalReceipts}
              debitCard={ownDebitCard}
              debitTransactions={debitTransactions}
              blacklistEntries={blacklistEntries}
              blacklistAppointments={blacklistAppointments}
              authorizedAgents={authorizedAgents}
              loanTopUpRequests={loanTopUpRequests}
              caissesCounters={caissesCounters}
              officeExpenses={officeExpenses}
              partnerBusinesses={partnerBusinesses}
              adminDebitCards={adminDebitCards}
              tournamentCount={tournamentCount}
              tournamentCapacity={tournamentCapacity}
              onNavigateTab={handleSelectTab}
              onOpenAdminSection={(section) => {
                setAdminInitialSubTab(section);
                handleSelectTab('admin');
              }}
              onOpenService={handleOpenService}
              onOpenInsurance={() => setInsuranceModalOpen(true)}
              onOpenAgentSupport={openAgentSupport}
              onStartEvaluationTest={openEvaluationTest}
            />
          )}

          {activeTab === 'kesye' && <PartnerCashierView />}

          {activeTab === 'admin' && (
            <AdminView
              users={allUsers}
              loanApplications={loanApplications}
              tournamentRegistrations={tournamentRegistrations}
              tournamentCount={tournamentCount}
              groupPosts={groupPosts}
              disciplineMessages={disciplineMessages}
              supportMessages={supportMessages}
              loanPayments={loanPayments}
              insuranceClaims={insuranceClaims}
              auditReceipts={auditReceipts}
              auditReady={auditReady}
              loyaltyProfiles={mergedLoyaltyProfiles}
              loyaltyOperations={loyaltyOperations}
              blockedSavings={blockedSavings}
              kanneList={kanneList}
              digitalReceipts={digitalReceipts}
              debitTransactions={debitTransactions}
              officeExpenses={officeExpenses}
              debitCards={adminDebitCards}
              partnerBusinesses={partnerBusinesses}
              partnerDirectory={partnerDirectory}
              agentContracts={agentContracts}
              authorizedAgents={authorizedAgents}
              blockedAgents={blockedAgents}
              agentPresences={agentPresences}
              idArchiveEntries={idArchiveEntries}
              officeReceiptArchive={officeReceiptArchive}
              blacklistEntries={blacklistEntries}
              blacklistAppointments={blacklistAppointments}
              activeAgentContract={activeAgentContract}
              caissesCounters={caissesCounters}
              initialSubTab={adminInitialSubTab}
              onPreviewEvaluationTest={openEvaluationPreview}
              onResetCurrentAgent={handleResetCurrentAgent}
              onOpenGuichet={() => handleOpenGuichetAccess('walkin')}
              onOpenCashier={() => handleSelectTab('kesye')}
              christmasBannerEnabled={christmasBannerEnabled}
              onToggleChristmasBanner={handleToggleChristmasBanner}
              jenYoAnvanEntries={jenYoAnvanEntries}
              jenYoAnvanCount={jenYoAnvanCount}
              marketBulletin={marketBulletin}
              testimonialsConfig={testimonialsConfig}
              gameGiftClaims={gameGiftClaims}
              gameStats={gameStats}
              jackpotState={jackpotState}
              jackpotWinners={jackpotWinners}
              jackpotCycleEntries={jackpotCycleEntries}
              solMemberships={solMemberships}
              solPayments={solPayments}
              cloudBackups={cloudBackups}
              officeDossierBackups={officeDossierBackups}
              loanTopUpRequests={loanTopUpRequests}
            />
          )}

          {activeTab === 'guichet' &&
            (effectiveAgentContract ? (
              <GuichetAgentView
                agentContract={effectiveAgentContract}
                authorizedAgents={authorizedAgents}
                connectedAtLabel={agentConnectionInfo?.label || ''}
                initialSection={guichetInitialSection}
                solMemberships={solMemberships}
                solPayments={solPayments}
                onExitGuichet={() => handleSelectTab('akey')}
                onResetCurrentAgent={handleResetCurrentAgent}
              />
            ) : agentBlockedNotice || (!isAdmin && blockedAgentRecord) ? (
              <div className="max-w-xl mx-auto bg-red-50 rounded-3xl border-2 border-red-300 p-8 text-left space-y-4 shadow-sm">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#dc2626]">
                  🚫 Aksè Refize : Kont Ajan Siprime
                </h2>
                <p className="text-sm font-bold text-red-900 leading-relaxed">
                  {agentBlockedNotice ||
                    'Aksè Refize : Kont ajan sa a siprime pa Direction Administration. Ou pa gen otorizasyon ankò.'}
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectTab('akey')}
                  className="h-11 px-5 rounded-xl bg-[#0B2241] text-white text-xs font-extrabold hover:bg-[#13325b]"
                >
                  ← Retounen sou Sit Kliyan an
                </button>
              </div>
            ) : isAdmin || matchedAuthorizedAgent ? (
              <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-left space-y-4">
                <h2 className="text-xl font-extrabold text-[#0B2241]">
                  🖥️ Gichè Ajan Biwo Sekirize
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Konekte ak kòd ajan Administrasyon an ba ou a pou w louvri espas travay ou.
                </p>
                <button
                  type="button"
                  onClick={() => setAgentGateOpen(true)}
                  className="h-11 px-5 rounded-xl bg-[#0B2241] text-[#FACC15] text-xs font-extrabold"
                >
                  Louvri Gichè Ajan Biwo a
                </button>
              </div>
            ) : (
              <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-left space-y-4">
                <h2 className="text-xl font-extrabold text-[#0B2241]">
                  🔒 Aksè Rezève pou Administrasyon &amp; Anplwaye Otorize
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Espas kliyan an rezève pou sèvis kliyan yo sèlman (Prè, Epay, Sòl, Asirans, Akademi, Tablo Mache).
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectTab('akey')}
                  className="h-11 px-5 rounded-xl bg-[#0B2241] text-white text-xs font-extrabold hover:bg-[#13325b]"
                >
                  ← Retounen sou Espas Kliyan an
                </button>
              </div>
            ))}
        </Suspense>
      </main>

      <Footer
        onSelectTab={handleSelectTab}
        onOpenInstall={() => void handleTriggerInstall()}
        isInstalled={isInstalled}
      />

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
      />

      {!assistantOpen && !((activeTab === 'admin' && isAdmin) || activeTab === 'guichet') && (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 h-12 px-4 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white shadow-xl shadow-slate-900/20 flex items-center gap-2.5 text-xs font-bold transition-transform active:scale-95 no-print cursor-pointer"
        >
          <Bot className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span className="whitespace-nowrap">Asistan Fòtres</span>
        </button>
      )}

      <AuthModal />

      <Suspense fallback={null}>
        {assistantOpen && (
          <AssistantModal
            open={assistantOpen}
            onOpen={() => setAssistantOpen(true)}
            onClose={() => setAssistantOpen(false)}
            initialPrompt={assistantPrompt}
            onClearInitialPrompt={() => setAssistantPrompt(null)}
            hideTrigger
          />
        )}
        {agentSupportOpen && (
          <AgentSupportModal
            open={agentSupportOpen}
            onClose={() => setAgentSupportOpen(false)}
            onOpenAssistant={(prompt) => {
              if (prompt) setAssistantPrompt(prompt);
              setAssistantOpen(true);
            }}
            supportMessages={supportMessages}
            defaultTopic={agentSupportTopic}
          />
        )}

        {ideaModalOpen && (
          <BusinessIdeaModal
            open={ideaModalOpen}
            defaultZone={selectedZone}
            loanApplications={loanApplications}
            loyaltyOperations={loyaltyOperations}
            blacklistEntries={blacklistEntries}
            blacklistAppointments={blacklistAppointments}
            authorizedAgents={authorizedAgents}
            onClose={() => setIdeaModalOpen(false)}
            onSuccessToWallet={() => handleSelectTab('bous')}
            onOpenAgentSupport={openAgentSupport}
            onStartEvaluationTest={openEvaluationTest}
          />
        )}

        {insuranceModalOpen && (
          <InsuranceModal
            open={insuranceModalOpen}
            defaultZone={selectedZone}
            onClose={() => setInsuranceModalOpen(false)}
            onSuccessToWallet={() => handleSelectTab('bous')}
            onOpenAgentSupport={openAgentSupport}
          />
        )}

        {tourneyModalOpen && (
          <TournamentModal
            open={tourneyModalOpen}
            registeredCount={isAdmin ? tournamentRegistrations.length : tournamentCount}
            maxCapacity={tournamentCapacity}
            authorizedAgents={authorizedAgents}
            onClose={() => setTourneyModalOpen(false)}
            onSuccessToWallet={() => handleSelectTab('bous')}
            onOpenAgentSupport={openAgentSupport}
          />
        )}

        {agentGateOpen && (
          <AgentContractGateModal
            open={agentGateOpen}
            authorizedAgents={authorizedAgents}
            blockedAgents={blockedAgents}
            blockedNotice={agentBlockedNotice}
            onClose={() => setAgentGateOpen(false)}
            onContractSigned={(contract) => {
              setActiveAgentContract(contract);
              setHasServerAgentContract(true);
              const signedRole = contract.role;
              const targetSec =
                signedRole === 'Anketè Teren'
                  ? 'workflow'
                  : signedRole === 'Kesye Biwo'
                  ? 'walkin'
                  : pendingGuichetSection;
              setGuichetInitialSection(targetSec);
              setAgentGateOpen(false);
              handleSelectTab('guichet');
            }}
          />
        )}

        {installBannerOpen && (
          <PWABanner
            open={installBannerOpen}
            isInstallable={isInstallable}
            isIOS={isIOS}
            onInstall={install}
            onClose={() => setInstallBannerOpen(false)}
          />
        )}

        {evalTestOpen && (
          <EvaluationTestModal
            open={evalTestOpen}
            app={evalTestApp}
            previewMode={evalTestPreview}
            onClose={() => setEvalTestOpen(false)}
          />
        )}

        {staffMenuOpen && (
          <SecretStaffMenuModal
            open={staffMenuOpen}
            onClose={() => setStaffMenuOpen(false)}
            hasSignedAgentContract={Boolean(effectiveAgentContract)}
            isAuthorizedStaff={Boolean(isAdmin || matchedAuthorizedAgent || effectiveAgentContract)}
            onSelectAdmin={() => {
              setAdminInitialSubTab('overview');
              if (isAdmin) {
                handleSelectTab('admin');
              } else {
                setPendingAdminRedirect(true);
                setAuthModalOpen(true);
              }
            }}
            onSelectGuichet={() => handleOpenGuichetAccess('walkin')}
            onSelectWorkflowDashboard={handleOpenWorkflowDashboardAccess}
            onSelectTab={handleSelectTab}
          />
        )}

        {paymentAlertOpen && (
          <ClientPaymentAlertModal
            open={paymentAlertOpen}
            reminder={clientLoanBundle?.reminder || null}
            onClose={() => setPaymentAlertOpen(false)}
            onNavigateToCalendar={() => {
              handleSelectTab('bous');
              window.setTimeout(() => {
                document
                  .getElementById('wallet-kalandriye')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 250);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FotresShell />
    </AuthProvider>
  );
}
