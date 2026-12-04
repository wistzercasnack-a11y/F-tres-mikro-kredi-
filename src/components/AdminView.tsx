import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Award,
  Bot,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Cloud,
  Copy,
  CreditCard,
  Database,
  Dices,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileImage,
  FileText,
  FolderOpen,
  Gift,
  Headphones,
  KeyRound,
  Landmark,
  LayoutGrid,
  Lightbulb,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  MessageSquareQuote,
  MinusCircle,
  Monitor,
  PauseCircle,
  Phone,
  PiggyBank,
  PlusCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Shield,
  Sparkles,
  Square,
  Store,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Unlock,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteDriveBackup,
  DriveAuthExpiredError,
  ensureFotresDriveFolder,
  listFotresDriveFiles,
  updateExistingDriveBackup,
  uploadNewDriveBackup,
  type DriveFileItem,
} from '../lib/googleDrive';
import {
  recordAdminPaymentAtomic,
  updateLoanStatusAtomic,
} from '../lib/financialCounters';
import {
  isLegacyDefaultAjan2026,
  isTestWitzerAgentName,
  purgeWitzerTestAgents,
} from '../lib/agentManagement';
import {
  authorizeAgentInFirestore,
  deleteAgentCompletelyPermanently,
  reactivateAgentInFirestore,
  reactivateBlockedAgentAtomic,
  revokeAgentInFirestore,
  suppressAndBlockAgentAtomic,
} from '../lib/authorizedAgents';
import {
  isTestCasnackBlacklistEntry,
  isTestCasnackBlacklistName,
  purgeTestCasnackBlacklistAppointments,
  purgeTestCasnackBlacklistEntries,
} from '../lib/blacklist';
import {
  backfillIdArchiveFromExistingRecordsForAdmin,
  deleteAllClientIdArchiveEntries,
  deleteClientArchiveEntriesByUser,
  deleteClientIdArchiveEntry,
  deleteMultipleClientIdArchiveEntries,
} from '../lib/idArchive';
import {
  backfillRegisteredIdsForAdmin,
  buildRegisteredIdKey,
  releaseRegisteredIdOnDelete,
  syncRegisteredIdForLoanApp,
} from '../lib/idRegistry';
import {
  deductLoyaltyPoints,
  enqueueLoyaltyOperation,
  rejectLoyaltyOperation,
  revertConfirmedLoyaltyOperation,
  verifyAndConfirmLoyaltyOperation,
} from '../lib/loyalty';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import {
  deletePartnerBusinessByAdmin,
  payoutPartnerCashByAdmin,
  togglePartnerStatusByAdmin,
} from '../lib/partners';
import {
  buildDynamicCashFlowEvents,
  computeAgentActivityByShift,
  computeDynamicSlotLedger,
} from '../lib/dynamicCaisse';
import { buildCloudBackupRecord, saveCloudBackupToFirestore } from '../lib/cloudBackup';
import {
  approveLoanDisbursementWithSchedule,
  runAutoExpire48hLoanSweep,
} from '../lib/loanWorkflow';
import { invalidateScalabilityCache } from '../lib/scalability';
import {
  adminMarkSeat1DailyPaymentAtomic,
  computeSolLateDays,
  getSolPlanById,
  removeSolDefaulterAndFreeSeatAtomic,
} from '../lib/solFotres';
import {
  AGENT_MONTHLY_SALARY_DOLLARS,
  BUSINESS_IDEA_LOGO,
  calculateAutoInsurancePauseDays,
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEFAULT_MARKET_BULLETIN,
  DEFAULT_TESTIMONIALS_CONFIG,
  EMPTY_CAISSES_COUNTERS,
  EMPTY_GAME_STATS,
  EMPTY_JACKPOT_STATE,
  formatGoud,
  formatGoudDecimal,
  formatTimestampHaiti,
  generateAutoInsuranceCode,
  generateAutoTournamentCode,
  generateClientCode,
  generateSafeId,
  getHaitiTimeInfo,
  getLoanEvaluationUnlockInfo,
  getLoanTestCooldown,
  getLoyaltyOperationLabel,
  INSURANCE_LOGO,
  isAdminEmail,
  LOYALTY_DEMANDS_THRESHOLD,
  LOYALTY_TARGET_POINTS,
  OFFICE_EXPENSE_CATEGORIES,
  OFFICIAL_LOGO,
  PERIOD_SLOTS,
  REPAYMENT_INSURANCE_RATE,
  resolveLoanWorkflowStage,
  SOL_PLANS,
  TOURNAMENT_LOGO,
  verifyIncidentDateAndYear,
  type AgentContract,
  type AgentPresenceRecord,
  type AuditReceipt,
  type AuthorizedAgent,
  type AuthorizedAgentRole,
  type BlockedAgentRecord,
  type BlockedSavingsReservation,
  type BlockedSavingsStatus,
  type CaissesCounters,
  type ClientIdArchiveEntry,
  type ClientStandingStatus,
  type CloudBackupRecord,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DigitalReceipt,
  type DisciplineMessage,
  type FieldInvestigationStatus,
  type GameGiftClaim,
  type GameStats,
  type GroupPost,
  type GroupPostCategory,
  type InsuranceClaim,
  type InsuranceClaimStatus,
  type InsuranceDateVerificationStatus,
  type JackpotCycleEntry,
  type JackpotState,
  type JackpotWinnerRecord,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanStatus,
  type LoanTopUpRequest,
  type LoyaltyOperation,
  type LoyaltyOperationType,
  type LoyaltyProfile,
  type MarketBulletin,
  type OfficeDossierBackup,
  type OfficeExpense,
  type OfficeExpenseCategory,
  type OfficeReceiptArchiveEntry,
  type PartnerBusiness,
  type PartnerDirectoryEntry,
  type PeriodSlot,
  type SolMembership,
  type SolPayment,
  type SolPlanId,
  type SupportMessage,
  type TestimonialsConfig,
  type TournamentRegistration,
  type TournamentStatus,
  type UserProfile,
} from '../types/fotres';

import {
  addClientToBlacklistAtomic,
  unblockUserFromBlacklistByUid,
} from '../lib/blacklist';
import {
  DEFAULT_TICKER_MESSAGE,
  loadTickerConfig,
  resetTickerConfig,
  saveTickerConfig,
} from '../lib/tickerStorage';
import type { BlacklistAppointment, BlacklistEntry } from '../types/fotres';
import { AdminAssistantPanel, type AdminSiteSnapshot } from './AdminAssistantPanel';
import { AdminDebitCardRegistrySection } from './AdminDebitCardRegistrySection';
import { AdminGameGiftsPanel } from './AdminGameGiftsPanel';
import { AdminRepaymentCalendarAndTopUpPanel } from './AdminRepaymentCalendarAndTopUpPanel';
import { AdminScalableBrowser } from './AdminScalableBrowser';
import { AdminWalletPanel } from './AdminWalletPanel';
import { BlacklistAdminPanel } from './BlacklistAdminPanel';
import { JenYoAnvanManagerPanel } from './JenYoAnvanManagerPanel';
import { LoanWorkflowDashboard } from './LoanWorkflowDashboard';
import { OfficeDossierBackupPanel } from './OfficeDossierBackupPanel';
import { OfficeReceiptArchivePanel } from './OfficeReceiptArchivePanel';
import { MarketBulletinAdminPanel } from './MarketBulletinAdminPanel';
import { SolidarityGroupSection } from './SolidarityGroupSection';
import { TestimonialsAdminPanel } from './TestimonialsAdminPanel';

export type AdminSubTab =
  | 'overview'
  | 'admin_wallet'
  | 'scalable'
  | 'all'
  | 'workflow'
  | 'repayment_calendar'
  | 'assistant'
  | 'market'
  | 'testimonials'
  | 'ticker'
  | 'agents'
  | 'agent_journal'
  | 'loyalty'
  | 'savings'
  | 'debit_cards'
  | 'partners'
  | 'sol_fotres'
  | 'cloud_backup'
  | 'audit'
  | 'insurance'
  | 'loans'
  | 'ideas'
  | 'rejected'
  | 'tournament'
  | 'jen_yo_anvan'
  | 'game_gifts'
  | 'support'
  | 'discipline'
  | 'group'
  | 'clients'
  | 'blacklist'
  | 'id_archive'
  | 'receipt_archive'
  | 'dossier_backup';

interface AdminViewProps {
  users: UserProfile[];
  loanApplications: LoanApplication[];
  tournamentRegistrations: TournamentRegistration[];
  tournamentCount: number;
  groupPosts: GroupPost[];
  disciplineMessages: DisciplineMessage[];
  supportMessages: SupportMessage[];
  loanPayments: LoanPayment[];
  insuranceClaims: InsuranceClaim[];
  auditReceipts: AuditReceipt[];
  auditReady: boolean;
  loyaltyProfiles: LoyaltyProfile[];
  loyaltyOperations: LoyaltyOperation[];
  blockedSavings: BlockedSavingsReservation[];
  kanneList?: KanneSabotay[];
  digitalReceipts?: DigitalReceipt[];
  debitTransactions?: DebitCardTransaction[];
  officeExpenses?: OfficeExpense[];
  debitCards?: DebitCardRecord[];
  partnerBusinesses?: PartnerBusiness[];
  partnerDirectory?: PartnerDirectoryEntry[];
  agentContracts?: AgentContract[];
  authorizedAgents?: AuthorizedAgent[];
  blockedAgents?: BlockedAgentRecord[];
  agentPresences?: AgentPresenceRecord[];
  idArchiveEntries?: ClientIdArchiveEntry[];
  officeReceiptArchive?: OfficeReceiptArchiveEntry[];
  blacklistEntries?: BlacklistEntry[];
  blacklistAppointments?: BlacklistAppointment[];
  activeAgentContract?: AgentContract | null;
  caissesCounters?: CaissesCounters;
  initialSubTab?: AdminSubTab;
  onPreviewEvaluationTest?: () => void;
  onResetCurrentAgent?: () => Promise<void> | void;
  onOpenGuichet?: () => void;
  onOpenCashier?: () => void;
  christmasBannerEnabled?: boolean;
  onToggleChristmasBanner?: (nextEnabled: boolean) => Promise<void> | void;
  jenYoAnvanEntries?: JenYoAnvanEntry[];
  jenYoAnvanCount?: number;
  marketBulletin?: MarketBulletin;
  testimonialsConfig?: TestimonialsConfig;
  gameGiftClaims?: GameGiftClaim[];
  gameStats?: GameStats;
  jackpotState?: JackpotState;
  jackpotWinners?: JackpotWinnerRecord[];
  jackpotCycleEntries?: JackpotCycleEntry[];
  solMemberships?: SolMembership[];
  solPayments?: SolPayment[];
  cloudBackups?: CloudBackupRecord[];
  officeDossierBackups?: OfficeDossierBackup[];
  loanTopUpRequests?: LoanTopUpRequest[];
}

interface ClaimDraft {
  treatingAgentName: string;
  investigatorName: string;
  fieldInvestigationStatus: FieldInvestigationStatus;
  insuranceCode: string;
  dateVerificationStatus: InsuranceDateVerificationStatus;
  dateVerificationNote: string;
  pauseDays: number;
  approvedAmount: number;
  pickupBranch: '' | 'Biwo Delmas 24' | 'Biwo Solino';
  adminNote: string;
}

interface TourneyDraft {
  verifyingAgentName: string;
  ticketCode: string;
  dataValidated: boolean;
}

type DeletableRecord =
  | { kind: 'loan'; id: string; label: string }
  | { kind: 'insurance'; id: string; label: string }
  | { kind: 'tournament'; id: string; label: string }
  | { kind: 'support'; id: string; label: string }
  | { kind: 'savings'; id: string; label: string }
  | { kind: 'loyaltyOp'; id: string; label: string; isConfirmed?: boolean }
  | { kind: 'loyaltyProfile'; id: string; label: string };

type InspectedRecord =
  | { kind: 'loan'; data: LoanApplication }
  | { kind: 'insurance'; data: InsuranceClaim }
  | { kind: 'tournament'; data: TournamentRegistration };

function extractHaitiSlotFromCreatedAt(createdAt: unknown) {
  const info = formatTimestampHaiti(createdAt);
  if (!info) return null;
  return { dateKey: info.dateKey, periodSlot: info.periodSlot };
}

const HaitiHeaderClock: React.FC = React.memo(() => {
  const [now, setNow] = useState(() => getHaitiTimeInfo());
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        setNow(getHaitiTimeInfo());
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-xs space-y-0.5 tabular-nums">
      <p className="font-bold text-[#FACC15]">
        Ayiti: {now.dateLabel} · {now.timeLabel}
      </p>
      <p className="text-slate-300">
        Tranch {now.periodSlot} · Chanjman nan {now.countdown}
      </p>
    </div>
  );
});

const HaitiSlotCountdownStrong: React.FC = React.memo(() => {
  const [countdown, setCountdown] = useState(() => getHaitiTimeInfo().countdown);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        setCountdown(getHaitiTimeInfo().countdown);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <strong className="text-[#0B2241]">{countdown}</strong>;
});

export const AdminView: React.FC<AdminViewProps> = ({
  users,
  loanApplications,
  tournamentRegistrations,
  tournamentCount,
  groupPosts,
  disciplineMessages,
  supportMessages,
  loanPayments,
  insuranceClaims,
  auditReceipts,
  auditReady,
  loyaltyProfiles,
  loyaltyOperations,
  blockedSavings,
  kanneList = [],
  digitalReceipts = [],
  debitTransactions = [],
  officeExpenses = [],
  debitCards = [],
  partnerBusinesses = [],
  partnerDirectory = [],
  agentContracts = [],
  authorizedAgents = [],
  blockedAgents = [],
  agentPresences = [],
  idArchiveEntries = [],
  officeReceiptArchive = [],
  blacklistEntries = [],
  blacklistAppointments = [],
  activeAgentContract = null,
  caissesCounters = EMPTY_CAISSES_COUNTERS,
  initialSubTab,
  onPreviewEvaluationTest,
  onResetCurrentAgent,
  onOpenGuichet,
  onOpenCashier,
  christmasBannerEnabled = true,
  onToggleChristmasBanner,
  jenYoAnvanEntries = [],
  jenYoAnvanCount = 0,
  marketBulletin: marketBulletinProp = DEFAULT_MARKET_BULLETIN,
  testimonialsConfig: testimonialsConfigProp = DEFAULT_TESTIMONIALS_CONFIG,
  gameGiftClaims = [],
  gameStats = EMPTY_GAME_STATS,
  jackpotState = EMPTY_JACKPOT_STATE,
  jackpotWinners = [],
  jackpotCycleEntries = [],
  solMemberships = [],
  solPayments = [],
  cloudBackups = [],
  officeDossierBackups = [],
  loanTopUpRequests = [],
}) => {
  const { user, profile, isAdmin, driveAccessToken, connectGoogleDrive, clearDriveToken } = useAuth();
  const [subTab, setSubTab] = useState<AdminSubTab>(initialSubTab || 'overview');
  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [scalableRefreshSignal, setScalableRefreshSignal] = useState(0);
  const [haitiNow, setHaitiNow] = useState(() => getHaitiTimeInfo());
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [agentResetBusy, setAgentResetBusy] = useState(false);
  const [togglingChristmasBanner, setTogglingChristmasBanner] = useState(false);
  const [solDefaulterBusyId, setSolDefaulterBusyId] = useState<string | null>(null);
  const [solSeat1BusyPlanId, setSolSeat1BusyPlanId] = useState<SolPlanId | null>(null);
  const [solPlanFilter, setSolPlanFilter] = useState<'ALL' | SolPlanId>('ALL');
  const [solSearch, setSolSearch] = useState('');
  const [authAgentFullName, setAuthAgentFullName] = useState('');
  const [authAgentEmail, setAuthAgentEmail] = useState('');
  const [authAgentCode, setAuthAgentCode] = useState('');
  const [authAgentZone, setAuthAgentZone] = useState('Delmas 24');
  const [authAgentRole, setAuthAgentRole] = useState<AuthorizedAgentRole>('Toulede');
  const [authAgentPhone, setAuthAgentPhone] = useState('');
  const [authAgentBusy, setAuthAgentBusy] = useState(false);
  const [authAgentFeedback, setAuthAgentFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [suppressingAgentKey, setSuppressingAgentKey] = useState<string | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<{
    label: string;
    email?: string;
    agentCode?: string;
    isCurrentActive?: boolean;
    authorizedAgent?: AuthorizedAgent | null;
    agentContract?: AgentContract | null;
    blockedAgent?: BlockedAgentRecord | null;
  } | null>(null);
  const [permanentDeletingBusy, setPermanentDeletingBusy] = useState(false);
  const [reactivatingBlockedId, setReactivatingBlockedId] = useState<string | null>(null);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [journalTabFilter, setJournalTabFilter] = useState<'ALL' | 'KESYE' | 'ANKETE'>('ALL');
  const [journalSearch, setJournalSearch] = useState('');
  const [journalLightboxPhoto, setJournalLightboxPhoto] = useState<{
    title: string;
    url: string;
  } | null>(null);
  const [journalActionBusyId, setJournalActionBusyId] = useState<string | null>(null);
  const [journalPickupDateById, setJournalPickupDateById] = useState<Record<string, string>>({});
  const [journalPickupTimeById, setJournalPickupTimeById] = useState<Record<string, string>>({});
  const [journalPickupBranchById, setJournalPickupBranchById] = useState<
    Record<string, 'Biwo Delmas 24' | 'Biwo Solino'>
  >({});
  const [cloudBackupBusy, setCloudBackupBusy] = useState(false);
  const [partnerBusyCode, setPartnerBusyCode] = useState<string | null>(null);
  const [confirmDeletePartnerCode, setConfirmDeletePartnerCode] = useState<string | null>(null);
  const [partnerSearch, setPartnerSearch] = useState('');
  const [showBlacklistCode, setShowBlacklistCode] = useState(false);
  const [copiedBlacklistCode, setCopiedBlacklistCode] = useState(false);
  const [partnerStatusFilter, setPartnerStatusFilter] = useState<'ALL' | 'Aktif' | 'Sispann'>('ALL');
  const [clientStatusFilter, setClientStatusFilter] = useState<'ALL' | 'A_JOU' | 'RETA'>('ALL');
  const [selectedClientUids, setSelectedClientUids] = useState<Set<string>>(() => new Set());
  const [deletingClientUids, setDeletingClientUids] = useState<Set<string>>(() => new Set());
  const [clientRapidDeleteMode, setClientRapidDeleteMode] = useState(false);
  const [confirmInlineClientUid, setConfirmInlineClientUid] = useState<string | null>(null);
  const [clientBatchBusy, setClientBatchBusy] = useState(false);
  const [confirmBatchClients, setConfirmBatchClients] = useState(false);
  const [expCategory, setExpCategory] = useState<OfficeExpenseCategory>(OFFICE_EXPENSE_CATEGORIES[0]);
  const [expBranch, setExpBranch] = useState<'Biwo Delmas 24' | 'Biwo Solino' | 'Administrasyon'>(
    'Biwo Delmas 24'
  );
  const [expAmount, setExpAmount] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [expBusy, setExpBusy] = useState(false);
  const [agentShiftFilter, setAgentShiftFilter] = useState<'ALL' | PeriodSlot>('ALL');
  const [idArchiveFilterType, setIdArchiveFilterType] = useState<
    'ALL' | 'CIN' | 'Lisans Kondwi' | 'Paspò'
  >('ALL');
  const [idArchiveSearch, setIdArchiveSearch] = useState('');
  const [idArchiveSyncBusy, setIdArchiveSyncBusy] = useState(false);
  const [inspectedIdArchive, setInspectedIdArchive] = useState<ClientIdArchiveEntry | null>(null);
  const [confirmDeleteIdArchiveId, setConfirmDeleteIdArchiveId] = useState<string | null>(null);
  const [deletingIdArchiveIds, setDeletingIdArchiveIds] = useState<Set<string>>(() => new Set());
  const [selectedIdArchiveIds, setSelectedIdArchiveIds] = useState<Set<string>>(() => new Set());
  const [idArchiveRapidDelete, setIdArchiveRapidDelete] = useState(false);
  const [idArchiveBatchBusy, setIdArchiveBatchBusy] = useState(false);
  const [confirmDeleteSelectedArchive, setConfirmDeleteSelectedArchive] = useState(false);
  const [confirmDeleteAllArchive, setConfirmDeleteAllArchive] = useState(false);
  const didAutoBackfillIdArchiveRef = useRef(false);
  const didAutoSweep48hRef = useRef(false);
  const lastAutoSigRef = useRef<string>('');
  const prevSlotRef = useRef<string>(`${haitiNow.dateKey}|${haitiNow.periodSlot}`);

  useEffect(() => {
    if (didAutoSweep48hRef.current || loanApplications.length === 0) return;
    didAutoSweep48hRef.current = true;
    void runAutoExpire48hLoanSweep(loanApplications);
  }, [loanApplications]);

  // Merge full partnerBusinesses with any partnerDirectory records so every PAT-... code is always visible & manageable
  const mergedPartners = useMemo<PartnerBusiness[]>(() => {
    const byCode = new Map<string, PartnerBusiness>();
    for (const biz of partnerBusinesses) {
      if (biz?.partnerCode) {
        byCode.set(biz.partnerCode, biz);
      }
    }
    for (const dir of partnerDirectory) {
      if (dir?.partnerCode && !byCode.has(dir.partnerCode)) {
        byCode.set(dir.partnerCode, {
          partnerCode: dir.partnerCode,
          businessName: dir.businessName || dir.partnerCode,
          businessType: dir.businessType || 'Lòt',
          ownerFullName: dir.ownerDisplayName || 'Mèt Biznis',
          whatsappPhone: '—',
          phoneNormalized: '',
          addressZone: dir.addressZone || '—',
          ownerIdPhotoPreview: '',
          ownerSignatureDataUrl: '',
          balanceGoud: Number(dir.balanceGoud || 0),
          totalSalesCount: Number(dir.totalSalesCount || 0),
          totalSalesVolumeGoud: Number(dir.totalSalesVolumeGoud || 0),
          totalPaidOutGoud: Number(dir.totalPaidOutGoud || 0),
          lastPaidOutAmount: dir.lastPaidOutAmount,
          lastPaidOutAtLabel: dir.lastPaidOutAtLabel,
          status: dir.status || 'Aktif',
          openedByAgentName: 'Gichè Biwo',
          openedByAgentCode: '—',
          openedByAgentBranch: 'Biwo Fòtres',
          openedAtLabel: dir.lastPaidOutAtLabel || 'Anrejistre nan Anyè Kesye',
          createdAt: dir.createdAt,
          updatedAt: dir.updatedAt,
        });
      }
    }
    return Array.from(byCode.values());
  }, [partnerBusinesses, partnerDirectory]);

  // Always exclude Administration emails from client lists & counts
  const clientUsers = useMemo(
    () => users.filter((u) => !isAdminEmail(u.email)),
    [users]
  );

  // Google Drive Backup State (Access token held in AuthContext memory only)
  const [driveFolderId, setDriveFolderId] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFileToUpdate, setDriveFileToUpdate] = useState<DriveFileItem | null>(null);
  const [driveFileToDelete, setDriveFileToDelete] = useState<DriveFileItem | null>(null);

  // Modals: Audit Receipt, Delete confirmations & Client Info Inspection
  const [activeReceipt, setActiveReceipt] = useState<AuditReceipt | null>(null);
  const [receiptToDelete, setReceiptToDelete] = useState<AuditReceipt | null>(null);
  const [deletingAuditReceiptIds, setDeletingAuditReceiptIds] = useState<Set<string>>(() => new Set());
  const [deletingAllAuditReceipts, setDeletingAllAuditReceipts] = useState(false);
  const [deletingCloudBackupIds, setDeletingCloudBackupIds] = useState<Set<string>>(() => new Set());
  const [deletingAllCloudBackups, setDeletingAllCloudBackups] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<UserProfile | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<DeletableRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [inspectedRecord, setInspectedRecord] = useState<InspectedRecord | null>(null);
  const [adminAssistantDrawerOpen, setAdminAssistantDrawerOpen] = useState(false);

  // Payment logging form state
  const [payClientId, setPayClientId] = useState('');
  const [payCategory, setPayCategory] = useState<LoanPayment['category']>('Peman Prè');
  const [payAmount, setPayAmount] = useState('1300');
  const [addTwoPercentInsurance, setAddTwoPercentInsurance] = useState(true);
  const [payMethod, setPayMethod] = useState<'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash'>('Biwo Delmas 24');
  const [payNote, setPayNote] = useState('');

  // Discipline message state
  const [discClientId, setDiscClientId] = useState('');
  const [discAgentName, setDiscAgentName] = useState('Direksyon Fòtres Delmas 24');
  const [discMessage, setDiscMessage] = useState('');

  // Support reply drafts
  const [supportDrafts, setSupportDrafts] = useState<
    Record<string, { replyAgentName: string; adminReply: string }>
  >({});

  // Group post state
  const [postCategory, setPostCategory] = useState<GroupPostCategory>('Anons Jeneral');
  const [postTitle, setPostTitle] = useState('');
  const [postMessage, setPostMessage] = useState('');
  const [postDuration, setPostDuration] = useState('7 Jou');
  const [postImagePreview, setPostImagePreview] = useState('');
  const [postPinned, setPostPinned] = useState(false);
  const [postSponsored, setPostSponsored] = useState(false);

  // Admin notes, insurance drafts, tournament drafts & search
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [claimDrafts, setClaimDrafts] = useState<Record<string, ClaimDraft>>({});
  const [tourneyDrafts, setTourneyDrafts] = useState<Record<string, TourneyDraft>>({});
  const [tourneySearch, setTourneySearch] = useState('');

  // Fòtres Fidelite verification queue & point correction state
  const [loyaltyAgentName, setLoyaltyAgentName] = useState(
    user?.displayName || 'Ajan Direksyon Fòtres'
  );
  const [loyaltyBusyId, setLoyaltyBusyId] = useState<string | null>(null);
  const [loyaltyFilter, setLoyaltyFilter] = useState<
    'all' | 'pending' | 'confirmed' | 'rejected' | 'reverted'
  >('all');
  const [loyaltyProofOp, setLoyaltyProofOp] = useState<LoyaltyOperation | null>(null);
  const [newLoyaltyClientId, setNewLoyaltyClientId] = useState('');
  const [newLoyaltyOpType, setNewLoyaltyOpType] = useState<LoyaltyOperationType>('paid_loan');
  const [newLoyaltyMethod, setNewLoyaltyMethod] =
    useState<LoyaltyOperation['paymentMethod']>('Biwo Delmas 24');
  const [newLoyaltyTxCode, setNewLoyaltyTxCode] = useState('');
  const [newLoyaltyAmount, setNewLoyaltyAmount] = useState('5000');
  const [newLoyaltyBusy, setNewLoyaltyBusy] = useState(false);
  const [deductClientId, setDeductClientId] = useState('');
  const [deductPointsCount, setDeductPointsCount] = useState('1');
  const [deductDemandsCount, setDeductDemandsCount] = useState('0');
  const [deductReason, setDeductReason] = useState('');
  const [deductBusy, setDeductBusy] = useState(false);
  const [confirmRevertOpId, setConfirmRevertOpId] = useState<string | null>(null);
  const [confirmCardDeductId, setConfirmCardDeductId] = useState<string | null>(null);
  const [savingsNotes, setSavingsNotes] = useState<Record<string, string>>({});
  const [savingsBusyId, setSavingsBusyId] = useState<string | null>(null);

  // Top Announcement Ticker management state (persisted in localStorage)
  const [tickerDraft, setTickerDraft] = useState<string>(() => loadTickerConfig().message);
  const [tickerVisible, setTickerVisible] = useState<boolean>(() => loadTickerConfig().visible);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getHaitiTimeInfo();
      setHaitiNow((prev) =>
        prev.dateKey === next.dateKey && prev.periodSlot === next.periodSlot ? prev : next
      );
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    if (agentContracts.some((c) => isTestWitzerAgentName(c.fullName) || isLegacyDefaultAjan2026(c))) {
      void purgeWitzerTestAgents(agentContracts);
    }
    if (blacklistEntries.some((e) => isTestCasnackBlacklistEntry(e))) {
      void purgeTestCasnackBlacklistEntries(blacklistEntries);
    }
    if (blacklistAppointments.some((a) => isTestCasnackBlacklistName(a.fullName))) {
      void purgeTestCasnackBlacklistAppointments(blacklistAppointments);
    }
  }, [isAdmin, agentContracts, blacklistEntries, blacklistAppointments]);

  // Automatically remove any administration profile doc if previously stored under /users
  useEffect(() => {
    if (!isAdmin) return;
    const leftoverAdmins = users.filter((u) => isAdminEmail(u.email));
    leftoverAdmins.forEach((adminProfile) => {
      void deleteDoc(doc(db, 'users', adminProfile.uid)).catch(() => {
        // Ignore if already deleted
      });
    });
  }, [isAdmin, users]);

  // Keep publicMeta/tournament synced with actual tournamentRegistrations count (0 if none registered)
  useEffect(() => {
    if (!isAdmin) return;
    if (tournamentCount !== tournamentRegistrations.length) {
      void setDoc(
        doc(db, 'publicMeta', 'tournament'),
        {
          registeredCount: tournamentRegistrations.length,
          maxCapacity: 400,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {
        // Ignore sync race
      });
    }
  }, [isAdmin, tournamentCount, tournamentRegistrations.length]);

  const activeLoyaltyProfiles = useMemo(
    () =>
      loyaltyProfiles
        .filter((lp) => !isAdminEmail(lp.displayName))
        .slice()
        .sort((a, b) => b.points - a.points || b.demandsAccumulated - a.demandsAccumulated),
    [loyaltyProfiles]
  );

  useEffect(() => {
    if (!payClientId && clientUsers.length > 0) setPayClientId(clientUsers[0].uid);
    if (!discClientId && clientUsers.length > 0) setDiscClientId(clientUsers[0].uid);
    if (!newLoyaltyClientId && clientUsers.length > 0) setNewLoyaltyClientId(clientUsers[0].uid);
  }, [clientUsers, payClientId, discClientId, newLoyaltyClientId]);

  useEffect(() => {
    if (
      (!deductClientId || !activeLoyaltyProfiles.some((lp) => lp.userId === deductClientId)) &&
      activeLoyaltyProfiles.length > 0
    ) {
      setDeductClientId(activeLoyaltyProfiles[0].userId);
    }
  }, [activeLoyaltyProfiles, deductClientId]);

  useEffect(() => {
    const targetLp = activeLoyaltyProfiles.find((lp) => lp.userId === deductClientId);
    if (!targetLp) return;
    if (targetLp.points === 0 && targetLp.demandsAccumulated > 0) {
      setDeductPointsCount('0');
      setDeductDemandsCount('1');
    } else if (targetLp.points > 0) {
      setDeductPointsCount('1');
      setDeductDemandsCount('0');
    } else {
      setDeductPointsCount('0');
      setDeductDemandsCount('0');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deductClientId]);

  const didBackfillIdsRef = useRef<string>('');
  useEffect(() => {
    if (!isAdmin || loanApplications.length === 0) return;
    const sig = `${loanApplications.length}:${loanApplications[0]?.id || ''}`;
    if (didBackfillIdsRef.current === sig) return;
    didBackfillIdsRef.current = sig;
    void backfillRegisteredIdsForAdmin(loanApplications);
  }, [isAdmin, loanApplications]);

  const duplicateIdCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of loanApplications) {
      const key = buildRegisteredIdKey(app.idType, app.idNumber);
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [loanApplications]);

  const showToast = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => setStatusFeedback(null), 3500);
  };

  // Computed metrics (Loans, Ideas, Tournament & Daily/8h Registrations + Per-Service Revenue in Haiti timezone)
  const businessLoans = loanApplications.filter((a) => a.type === 'business_loan');
  const businessIdeas = loanApplications.filter((a) => a.type === 'business_idea');
  const rejectedApps = loanApplications.filter(
    (a) => a.status === 'Pa Kalifye' || a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
  );
  const pendingCount = loanApplications.filter((a) => a.status === 'Ankou').length;
  const approvedCount = loanApplications.filter(
    (a) => a.status === 'Apwouve' || a.status === '🎉 Kalifye pou Prè'
  ).length;
  const rejectedCount = rejectedApps.length;

  const totalDisbursedAllTime = useMemo(
    () =>
      loanApplications
        .filter((a) => a.status === 'Apwouve')
        .reduce((sum, a) => sum + Number(a.amount || 0), 0),
    [loanApplications]
  );

  const computeServiceMetrics = React.useCallback(
    (dateKey: string, slotFilter?: PeriodSlot) => {
      const apps = loanApplications.filter((a) => {
        const slot = extractHaitiSlotFromCreatedAt(a.createdAt);
        if (!slot || slot.dateKey !== dateKey) return false;
        return slotFilter ? slot.periodSlot === slotFilter : true;
      });
      const tourneys = tournamentRegistrations.filter((r) => {
        const slot = extractHaitiSlotFromCreatedAt(r.createdAt);
        if (!slot || slot.dateKey !== dateKey) return false;
        return slotFilter ? slot.periodSlot === slotFilter : true;
      });
      const pays = loanPayments.filter((p) => {
        if (p.dateKey !== dateKey) return false;
        return slotFilter ? p.periodSlot === slotFilter : true;
      });
      const disbursedToday = loanApplications.filter((a) => {
        if (a.status !== 'Apwouve') return false;
        const slot = extractHaitiSlotFromCreatedAt(a.updatedAt || a.createdAt);
        if (!slot || slot.dateKey !== dateKey) return false;
        return slotFilter ? slot.periodSlot === slotFilter : true;
      });

      const manualLoanRegs = pays.filter(
        (p) =>
          (p.category === 'Enskripsyon 157.50 G' || p.category === 'Enskripsyon 150 G') &&
          !(p.note || '').startsWith('Enskripsyon Kach nan Biwo')
      );
      const manualTourneys = pays.filter((p) => p.category === 'Tournoi 500 G');
      const loanRepayments = pays.filter((p) => p.category === 'Peman Prè');
      const insurance2Percent = pays.filter((p) => p.category === 'Asirans 2%');

      const businessLoanAppsCount = apps.filter((a) => a.type === 'business_loan').length;
      const businessIdeaAppsCount = apps.filter((a) => a.type === 'business_idea').length;
      const loanRegCount = apps.length + manualLoanRegs.length;
      const tourneyCount = tourneys.length + manualTourneys.length;

      const loanRegAmount =
        apps.length * 157.5 + manualLoanRegs.reduce((s, p) => s + Number(p.amount || 0), 0);
      const tourneyAmount =
        tourneys.length * 500 + manualTourneys.reduce((s, p) => s + Number(p.amount || 0), 0);
      const loanPaymentAmount = loanRepayments.reduce((s, p) => s + Number(p.amount || 0), 0);

      const insFromReg5Percent =
        apps.length * 7.5 +
        pays.filter((p) => p.category === 'Enskripsyon 157.50 G').length * 7.5;
      const insFromRepay2Percent = insurance2Percent.reduce((s, p) => s + Number(p.amount || 0), 0);
      const insuranceAmount = insFromReg5Percent + insFromRepay2Percent;

      // Total collected: loanRegAmount already contains the 5% inside 157.50G, plus tourney + repayments + 2% insurance
      const regAmount = loanRegAmount + tourneyAmount;
      const totalAmount = regAmount + loanPaymentAmount + insFromRepay2Percent;
      const registrationsCount = loanRegCount + tourneyCount;

      const disbursedCount = disbursedToday.length;
      const disbursedAmount = disbursedToday.reduce((s, a) => s + Number(a.amount || 0), 0);

      const sumMethod = (methods: LoanPayment['method'][]) => {
        const repList = loanRepayments.filter((p) => methods.includes(p.method));
        const insList = insurance2Percent.filter((p) => methods.includes(p.method));
        return {
          count: repList.length,
          amount:
            repList.reduce((s, p) => s + Number(p.amount || 0), 0) +
            insList.reduce((s, p) => s + Number(p.amount || 0), 0),
        };
      };

      const mobilePaymentsCount =
        apps.filter((a) => a.paymentMethod === 'MonCash' || a.paymentMethod === 'Natcash').length +
        tourneys.filter((t) => t.paymentMethod === 'MonCash' || t.paymentMethod === 'Natcash')
          .length +
        loanRepayments.filter((p) => p.method === 'MonCash' || p.method === 'Natcash').length;

      const officeBreakdown = {
        delmas24: sumMethod(['Biwo Delmas 24']),
        solino: sumMethod(['Biwo Solino']),
        mobile: { count: mobilePaymentsCount },
      };

      const slotPending =
        apps.filter((a) => a.status === 'Ankou').length +
        tourneys.filter((t) => t.status === 'Ankou').length;
      const slotApproved =
        apps.filter((a) => a.status === 'Apwouve' || a.status === '🎉 Kalifye pou Prè').length +
        tourneys.filter((t) => t.status === 'Apwouve').length;
      const slotRejected =
        apps.filter((a) => a.status === 'Pa Kalifye' || a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)').length +
        tourneys.filter((t) => t.status === 'Pa Kalifye').length;

      return {
        registrationsCount,
        loanRegCount,
        businessLoanAppsCount,
        businessIdeaAppsCount,
        tourneyCount,
        loanRegAmount,
        tourneyAmount,
        insuranceAmount,
        loanPaymentAmount,
        regAmount,
        totalAmount,
        disbursedCount,
        disbursedAmount,
        officeBreakdown,
        slotPending,
        slotApproved,
        slotRejected,
      };
    },
    [loanApplications, tournamentRegistrations, loanPayments]
  );

  const periodMetrics = useMemo(
    () => computeServiceMetrics(haitiNow.dateKey, haitiNow.periodSlot),
    [computeServiceMetrics, haitiNow.dateKey, haitiNow.periodSlot]
  );
  const dayMetrics = useMemo(
    () => computeServiceMetrics(haitiNow.dateKey),
    [computeServiceMetrics, haitiNow.dateKey]
  );

  const periodRegistrationsCount = periodMetrics.registrationsCount;
  const dayRegistrationsCount = dayMetrics.registrationsCount;
  const periodLoanPaymentAmount = periodMetrics.loanPaymentAmount;
  const periodRegAmount = periodMetrics.regAmount;
  const periodTotalAmount = periodMetrics.totalAmount;
  const dayPaymentsTotal = dayMetrics.totalAmount;

  const cashFlowEvents = useMemo(
    () =>
      buildDynamicCashFlowEvents({
        loanApplications,
        tournamentRegistrations,
        loanPayments,
        insuranceClaims,
        blockedSavings,
        digitalReceipts,
        debitTransactions,
        officeExpenses,
        partnerBusinesses,
      }),
    [
      loanApplications,
      tournamentRegistrations,
      loanPayments,
      insuranceClaims,
      blockedSavings,
      digitalReceipts,
      debitTransactions,
      officeExpenses,
      partnerBusinesses,
    ]
  );

  const currentDynamicLedger = useMemo(
    () => computeDynamicSlotLedger(cashFlowEvents, haitiNow.dateKey, haitiNow.periodSlot),
    [cashFlowEvents, haitiNow.dateKey, haitiNow.periodSlot]
  );

  const dailyPeriodCycles = useMemo(
    () =>
      PERIOD_SLOTS.map((slot) => ({
        slot,
        isCurrent: slot === haitiNow.periodSlot,
        metrics: computeServiceMetrics(haitiNow.dateKey, slot),
        dynamic: computeDynamicSlotLedger(cashFlowEvents, haitiNow.dateKey, slot),
      })),
    [computeServiceMetrics, cashFlowEvents, haitiNow.dateKey, haitiNow.periodSlot]
  );

  const todayAgentActivities = useMemo(
    () =>
      computeAgentActivityByShift(
        cashFlowEvents,
        haitiNow.dateKey,
        agentShiftFilter === 'ALL' ? undefined : agentShiftFilter
      ),
    [cashFlowEvents, haitiNow.dateKey, agentShiftFilter]
  );

  const todayOperationsLog = useMemo(() => {
    interface DailyOpEntry {
      id: string;
      timeLabel: string;
      ms: number;
      kindLabel: string;
      clientName: string;
      detail: string;
      amountLabel: string;
      tone: 'tourney' | 'loan_reg' | 'repayment' | 'disbursed';
    }
    const entries: DailyOpEntry[] = [];

    for (const r of tournamentRegistrations) {
      const info = formatTimestampHaiti(r.createdAt);
      if (!info || info.dateKey !== haitiNow.dateKey) continue;
      entries.push({
        id: `op-tourney-${r.id}`,
        timeLabel: info.timeLabel,
        ms: info.ms,
        kindLabel: 'Tournoi du Savoir',
        clientName: `${r.firstName} ${r.lastName}`.trim(),
        detail: `${r.paymentMethod}${r.ticketCode ? ` · Kòd: ${r.ticketCode}` : ' · Anba Verifikasyon'}`,
        amountLabel: '+500 G',
        tone: 'tourney',
      });
    }

    for (const a of loanApplications) {
      const createdInfo = formatTimestampHaiti(a.createdAt);
      if (createdInfo && createdInfo.dateKey === haitiNow.dateKey) {
        entries.push({
          id: `op-app-${a.id}`,
          timeLabel: createdInfo.timeLabel,
          ms: createdInfo.ms,
          kindLabel:
            a.type === 'business_idea' ? 'Enskripsyon Ide Biznis' : 'Enskripsyon Prè Biznis',
          clientName: a.fullName,
          detail: `${a.zone} · Prè mande: ${formatGoud(a.amount)} G (${a.paymentMethod}${a.transactionCode ? ` · ID Tx: ${a.transactionCode}` : ''})`,
          amountLabel: '+157.50 G',
          tone: 'loan_reg',
        });
      }
      if (a.status === 'Apwouve') {
        const updInfo = formatTimestampHaiti(a.updatedAt || a.createdAt);
        if (updInfo && updInfo.dateKey === haitiNow.dateKey) {
          entries.push({
            id: `op-disb-${a.id}`,
            timeLabel: updInfo.timeLabel,
            ms: updInfo.ms + 1,
            kindLabel: 'Prè Debouse (Apwouve)',
            clientName: a.fullName,
            detail: `${a.zone} · ${a.months} mwa (${formatGoud(a.monthlyPayment)} G/mwa)`,
            amountLabel: `${formatGoud(a.amount)} G bay`,
            tone: 'disbursed',
          });
        }
      }
    }

    for (const p of loanPayments) {
      if (p.dateKey !== haitiNow.dateKey) continue;
      const info = formatTimestampHaiti(p.createdAt);
      entries.push({
        id: `op-pay-${p.id}`,
        timeLabel: info?.timeLabel || p.periodSlot,
        ms: info?.ms || 0,
        kindLabel: `${p.category} · ${p.method}`,
        clientName: p.userName,
        detail: p.note || p.method,
        amountLabel: `+${formatGoud(p.amount)} G`,
        tone:
          p.category === 'Tournoi 500 G'
            ? 'tourney'
            : p.category === 'Enskripsyon 157.50 G' || p.category === 'Enskripsyon 150 G'
              ? 'loan_reg'
              : 'repayment',
      });
    }

    return entries.sort((a, b) => b.ms - a.ms);
  }, [loanApplications, tournamentRegistrations, loanPayments, haitiNow.dateKey]);

  const buildSnapshotReceiptForSlot = (slot: PeriodSlot): AuditReceipt => {
    const liveNow = getHaitiTimeInfo();
    const m = computeServiceMetrics(liveNow.dateKey, slot);
    const dyn = computeDynamicSlotLedger(cashFlowEvents, liveNow.dateKey, slot);
    return {
      id: generateSafeId('audit'),
      dateKey: liveNow.dateKey,
      dateLabel: liveNow.dateLabel,
      periodSlot: slot,
      generatedAtLabel: `${liveNow.dateLabel} · ${liveNow.timeLabel}`,
      controlType:
        slot === liveNow.periodSlot
          ? 'Kontwòl Bilan 8 Èdtan Dinamik (Ankou Kounye a)'
          : 'Kontwòl Bilan 8 Èdtan Dinamik (An Dirèk)',
      periodRegistrations: m.registrationsCount,
      dayRegistrations: dayRegistrationsCount,
      pendingCount,
      approvedCount,
      rejectedCount,
      periodRegAmount: m.regAmount,
      periodLoanRegAmount: m.loanRegAmount,
      periodTourneyAmount: m.tourneyAmount,
      periodInsuranceAmount: m.insuranceAmount,
      periodLoanPaymentAmount: m.loanPaymentAmount,
      periodTotalAmount: m.totalAmount,
      dayLoanRegAmount: dayMetrics.loanRegAmount,
      dayTourneyAmount: dayMetrics.tourneyAmount,
      dayInsuranceAmount: dayMetrics.insuranceAmount,
      dayLoanPaymentAmount: dayMetrics.loanPaymentAmount,
      dayTotalAmount: dayPaymentsTotal,
      carriedOverBalance: dyn.carriedOverBalance,
      totalInflows: dyn.totalInflows,
      totalOutflows: dyn.totalOutflows,
      expectedOfficeBalance: dyn.expectedOfficeBalance,
      depositCashBalance: dyn.cumulativeDepoBalance,
      operationsProfitBalance: dyn.cumulativeOperasyonBalance,
      periodExpensesAmount: dyn.expensesAmount,
      periodWithdrawalsAmount: dyn.withdrawalsAmount,
      periodDisbursementsAmount: dyn.loanDisbursementsAmount,
      periodKanneDepositsAmount: dyn.kanneDepositsAmount,
      periodFeesAmount: dyn.feesAmount,
      createdAt: serverTimestamp(),
    };
  };

  // Automatic 8-Hour Audit Receipt Generator (100% Dynamic starting at 0.00 Goud)
  const saveAuditReceipt = async (controlLabel: string, openAfterSave: boolean) => {
    const liveNow = getHaitiTimeInfo();
    const receiptId = generateSafeId('audit');
    const dyn = currentDynamicLedger;
    const payload: AuditReceipt = {
      id: receiptId,
      dateKey: liveNow.dateKey,
      dateLabel: liveNow.dateLabel,
      periodSlot: liveNow.periodSlot,
      generatedAtLabel: `${liveNow.dateLabel} · ${liveNow.timeLabel}`,
      controlType: controlLabel,
      periodRegistrations: periodRegistrationsCount,
      dayRegistrations: dayRegistrationsCount,
      pendingCount,
      approvedCount,
      rejectedCount,
      periodRegAmount,
      periodLoanRegAmount: periodMetrics.loanRegAmount,
      periodTourneyAmount: periodMetrics.tourneyAmount,
      periodInsuranceAmount: periodMetrics.insuranceAmount,
      periodLoanPaymentAmount,
      periodTotalAmount,
      dayLoanRegAmount: dayMetrics.loanRegAmount,
      dayTourneyAmount: dayMetrics.tourneyAmount,
      dayInsuranceAmount: dayMetrics.insuranceAmount,
      dayLoanPaymentAmount: dayMetrics.loanPaymentAmount,
      dayTotalAmount: dayPaymentsTotal,
      carriedOverBalance: dyn.carriedOverBalance,
      totalInflows: dyn.totalInflows,
      totalOutflows: dyn.totalOutflows,
      expectedOfficeBalance: dyn.expectedOfficeBalance,
      depositCashBalance: dyn.cumulativeDepoBalance,
      operationsProfitBalance: dyn.cumulativeOperasyonBalance,
      periodExpensesAmount: dyn.expensesAmount,
      periodWithdrawalsAmount: dyn.withdrawalsAmount,
      periodDisbursementsAmount: dyn.loanDisbursementsAmount,
      periodKanneDepositsAmount: dyn.kanneDepositsAmount,
      periodFeesAmount: dyn.feesAmount,
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'auditReceipts', receiptId), payload);
      if (openAfterSave) {
        setActiveReceipt(payload);
        showToast('Resi bilan dinamik 8 èdtan an jenere epi sove nan sistèm biwo a!');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `auditReceipts/${receiptId}`);
    }
  };

  useEffect(() => {
    if (!isAdmin || !auditReady) return;

    const slotKey = `${haitiNow.dateKey}|${haitiNow.periodSlot}`;
    const slotChanged = prevSlotRef.current !== slotKey;
    if (slotChanged) {
      prevSlotRef.current = slotKey;
    }

    const latestInSlot = auditReceipts.find(
      (r) => r.dateKey === haitiNow.dateKey && r.periodSlot === haitiNow.periodSlot
    );

    const currentSig = [
      haitiNow.dateKey,
      haitiNow.periodSlot,
      periodRegistrationsCount,
      dayRegistrationsCount,
      pendingCount,
      approvedCount,
      rejectedCount,
      periodTotalAmount,
      dayPaymentsTotal,
      periodMetrics.insuranceAmount,
      periodMetrics.tourneyAmount,
      periodMetrics.loanRegAmount,
      currentDynamicLedger.carriedOverBalance,
      currentDynamicLedger.totalInflows,
      currentDynamicLedger.totalOutflows,
      currentDynamicLedger.expectedOfficeBalance,
      currentDynamicLedger.cumulativeDepoBalance,
      currentDynamicLedger.cumulativeOperasyonBalance,
    ].join('|');

    const alreadyRecordedExact =
      latestInSlot &&
      latestInSlot.periodRegistrations === periodRegistrationsCount &&
      latestInSlot.dayRegistrations === dayRegistrationsCount &&
      latestInSlot.pendingCount === pendingCount &&
      latestInSlot.approvedCount === approvedCount &&
      latestInSlot.rejectedCount === rejectedCount &&
      latestInSlot.periodTotalAmount === periodTotalAmount &&
      latestInSlot.dayTotalAmount === dayPaymentsTotal &&
      (latestInSlot.periodInsuranceAmount ?? -1) === periodMetrics.insuranceAmount &&
      (latestInSlot.carriedOverBalance ?? null) === currentDynamicLedger.carriedOverBalance &&
      (latestInSlot.totalInflows ?? null) === currentDynamicLedger.totalInflows &&
      (latestInSlot.totalOutflows ?? null) === currentDynamicLedger.totalOutflows &&
      (latestInSlot.expectedOfficeBalance ?? null) === currentDynamicLedger.expectedOfficeBalance;

    if (alreadyRecordedExact) {
      lastAutoSigRef.current = currentSig;
      return;
    }

    if (lastAutoSigRef.current === currentSig) return;

    const timer = window.setTimeout(() => {
      lastAutoSigRef.current = currentSig;
      const reason = slotChanged
        ? 'Kontwòl Otomatik Chanjman Tranch 8 Èdtan (Dinamik)'
        : 'Kontwòl Bilan Otomatik 8 Èdtan (Dinamik)';
      void saveAuditReceipt(reason, false);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    isAdmin,
    auditReady,
    auditReceipts,
    haitiNow.dateKey,
    haitiNow.periodSlot,
    periodRegistrationsCount,
    dayRegistrationsCount,
    pendingCount,
    approvedCount,
    rejectedCount,
    periodTotalAmount,
    dayPaymentsTotal,
    periodMetrics.insuranceAmount,
    periodMetrics.tourneyAmount,
    periodMetrics.loanRegAmount,
    currentDynamicLedger,
  ]);

  const filteredTournament = useMemo(() => {
    const q = tourneySearch.trim().toLowerCase();
    if (!q) return tournamentRegistrations;
    return tournamentRegistrations.filter(
      (r) =>
        `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
        r.ticketCode.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q)
    );
  }, [tournamentRegistrations, tourneySearch]);

  const handleGenerateAuditReceipt = async () => {
    await saveAuditReceipt('Kontwòl Bilan Otomatik 8 Èdtan (Manyèl)', true);
  };

  const handleRecordOfficeExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expBusy) return;
    const amt = Math.round(Number(expAmount) * 100) / 100;
    const desc = expDescription.trim();
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Tanpri antre yon montan depans ki pi gran pase 0.00 Goud.');
      return;
    }
    if (desc.length < 2) {
      showToast('Tanpri ekri rezon oswa deskripsyon depans biwo a.');
      return;
    }

    setExpBusy(true);
    const expenseId = generateSafeId('exp');
    const payload: OfficeExpense = {
      id: expenseId,
      category: expCategory,
      description: desc.slice(0, 300),
      amountGoud: amt,
      branch: expBranch,
      dateKey: haitiNow.dateKey,
      periodSlot: haitiNow.periodSlot,
      recordedBy: (user?.displayName || user?.email || 'Administrasyon').slice(0, 120),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'officeExpenses', expenseId), payload);
      setExpAmount('');
      setExpDescription('');
      showToast(
        `Depans ${formatGoudDecimal(amt)} Goud (${expCategory}) anrejistre epi dedwi nan Kès Operasyon an!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `officeExpenses/${expenseId}`);
    } finally {
      setExpBusy(false);
    }
  };

  const handleDeleteOfficeExpense = async (expense: OfficeExpense) => {
    try {
      await deleteDoc(doc(db, 'officeExpenses', expense.id));
      showToast(`Depans "${expense.description}" (${formatGoudDecimal(expense.amountGoud)} G) retire.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `officeExpenses/${expense.id}`);
    }
  };

  const handleManualCloudBackupNow = async () => {
    if (cloudBackupBusy) return;
    setCloudBackupBusy(true);
    try {
      const record = buildCloudBackupRecord({
        users: clientUsers,
        loanApplications,
        loanPayments,
        kanneList,
        solMemberships,
        solPayments,
        officeReceiptArchive,
        caissesCounters,
        trigger: 'manual_admin',
      });
      await saveCloudBackupToFirestore(record);
      showToast(`☁️ Sovgad nan nwaj la (${record.dateLabel}) anrejistre avèk siksè (san telechajman lokal)!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan sovgad nan nwaj la.');
    } finally {
      setCloudBackupBusy(false);
    }
  };

  const handleDeleteSingleCloudBackup = async (backup: CloudBackupRecord) => {
    if (deletingCloudBackupIds.has(backup.id) || deletingAllCloudBackups) return;
    setDeletingCloudBackupIds((prev) => {
      const next = new Set(prev);
      next.add(backup.id);
      return next;
    });
    try {
      await deleteDoc(doc(db, 'cloudBackups', backup.id));
      showToast(`🗑️ Sovgad ${backup.dateLabel} efase nèt nan sistèm biwo a.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cloudBackups/${backup.id}`);
    } finally {
      setDeletingCloudBackupIds((prev) => {
        const next = new Set(prev);
        next.delete(backup.id);
        return next;
      });
    }
  };

  const handleDeleteAllCloudBackups = async () => {
    if (cloudBackups.length === 0 || deletingAllCloudBackups) return;
    setDeletingAllCloudBackups(true);
    try {
      const targetIds = cloudBackups.map((bk) => bk.id);
      const CHUNK_SIZE = 10;
      let deletedCount = 0;
      for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
        const chunk = targetIds.slice(i, i + CHUNK_SIZE);
        const results = await Promise.allSettled(
          chunk.map((id) => deleteDoc(doc(db, 'cloudBackups', id)))
        );
        for (const r of results) {
          if (r.status === 'fulfilled') deletedCount += 1;
        }
      }
      showToast(`🗑️ Tout ${deletedCount} sovgad nan nwaj yo efase nèt nan sistèm biwo a!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'cloudBackups');
    } finally {
      setDeletingAllCloudBackups(false);
    }
  };

  const handleDeleteSingleAuditReceipt = async (receipt: AuditReceipt) => {
    if (deletingAuditReceiptIds.has(receipt.id) || deletingAllAuditReceipts) return;
    setDeletingAuditReceiptIds((prev) => {
      const next = new Set(prev);
      next.add(receipt.id);
      return next;
    });
    try {
      await deleteDoc(doc(db, 'auditReceipts', receipt.id));
      if (activeReceipt?.id === receipt.id) setActiveReceipt(null);
      if (receiptToDelete?.id === receipt.id) setReceiptToDelete(null);
      showToast(`🗑️ Bilan 8 èdtan (${receipt.dateLabel} · ${receipt.periodSlot}) efase nèt nan sistèm biwo a.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `auditReceipts/${receipt.id}`);
    } finally {
      setDeletingAuditReceiptIds((prev) => {
        const next = new Set(prev);
        next.delete(receipt.id);
        return next;
      });
    }
  };

  const handleDeleteAllAuditReceipts = async () => {
    if (auditReceipts.length === 0 || deletingAllAuditReceipts) return;
    setDeletingAllAuditReceipts(true);
    try {
      const targetIds = auditReceipts.map((r) => r.id);
      const CHUNK_SIZE = 10;
      let deletedCount = 0;
      for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
        const chunk = targetIds.slice(i, i + CHUNK_SIZE);
        const results = await Promise.allSettled(
          chunk.map((id) => deleteDoc(doc(db, 'auditReceipts', id)))
        );
        for (const r of results) {
          if (r.status === 'fulfilled') deletedCount += 1;
        }
      }
      setActiveReceipt(null);
      setReceiptToDelete(null);
      showToast(`🗑️ Tout ${deletedCount} bilan 8 èdtan yo efase nèt nan sistèm biwo a!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'auditReceipts');
    } finally {
      setDeletingAllAuditReceipts(false);
    }
  };

  const handleConfirmDeleteReceipt = async () => {
    if (!receiptToDelete) return;
    const id = receiptToDelete.id;
    try {
      await deleteDoc(doc(db, 'auditReceipts', id));
      if (activeReceipt?.id === id) setActiveReceipt(null);
      setReceiptToDelete(null);
      showToast('Resi bilan an siprime ak siksè.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `auditReceipts/${id}`);
    }
  };

  const handleConfirmDeleteClient = async () => {
    if (!clientToDelete || deleteBusy) return;
    const target = clientToDelete;
    setDeleteBusy(true);
    try {
      await deleteDoc(doc(db, 'users', target.uid));
      await deleteClientArchiveEntriesByUser(target.uid);
      invalidateScalabilityCache('users');
      invalidateScalabilityCache('adminIdArchive');
      setScalableRefreshSignal((s) => s + 1);
      setClientToDelete(null);
      showToast(`🗑️ Kliyan ${target.displayName} ak pyès achiv li yo siprime nèt nan sistèm nan.`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Pa t kapab siprime kliyan an: ${err.message}`
          : 'Erè pandan sipresyon kliyan an.'
      );
      setClientToDelete(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleDeleteSingleClientInline = async (target: UserProfile) => {
    setDeletingClientUids((prev) => {
      const next = new Set(prev);
      next.add(target.uid);
      return next;
    });
    try {
      await deleteDoc(doc(db, 'users', target.uid));
      await deleteClientArchiveEntriesByUser(target.uid);
      invalidateScalabilityCache('users');
      invalidateScalabilityCache('adminIdArchive');
      setConfirmInlineClientUid((prev) => (prev === target.uid ? null : prev));
      setSelectedClientUids((prev) => {
        const next = new Set(prev);
        next.delete(target.uid);
        return next;
      });
      setScalableRefreshSignal((s) => s + 1);
      showToast(`🗑️ Kliyan ${target.displayName} siprime nèt.`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Pa t kapab siprime kliyan an: ${err.message}`
          : 'Erè pandan sipresyon kliyan an.'
      );
    } finally {
      setDeletingClientUids((prev) => {
        const next = new Set(prev);
        next.delete(target.uid);
        return next;
      });
    }
  };

  const handleBatchDeleteClients = async (targetUids: string[]) => {
    if (targetUids.length === 0 || clientBatchBusy) return;
    setClientBatchBusy(true);
    const succeeded: string[] = [];
    let failedCount = 0;
    try {
      const CHUNK_SIZE = 10;
      for (let i = 0; i < targetUids.length; i += CHUNK_SIZE) {
        const chunk = targetUids.slice(i, i + CHUNK_SIZE);
        const results = await Promise.allSettled(
          chunk.map(async (uid) => {
            await deleteDoc(doc(db, 'users', uid));
            await deleteClientArchiveEntriesByUser(uid);
            return uid;
          })
        );
        for (const r of results) {
          if (r.status === 'fulfilled') succeeded.push(r.value);
          else failedCount += 1;
        }
      }
      if (succeeded.length > 0) {
        invalidateScalabilityCache('users');
        invalidateScalabilityCache('adminIdArchive');
        setSelectedClientUids((prev) => {
          const next = new Set(prev);
          succeeded.forEach((uid) => next.delete(uid));
          return next;
        });
        setScalableRefreshSignal((s) => s + 1);
      }
      setConfirmBatchClients(false);
      if (failedCount > 0 && succeeded.length > 0) {
        showToast(
          `🗑️ ${succeeded.length} kliyan siprime nèt, men ${failedCount} pa t kapab siprime.`
        );
      } else if (failedCount > 0) {
        showToast('Pa t kapab siprime kliyan yo. Verifye koneksyon oswa pèmisyon Admin.');
      } else {
        showToast(`🗑️ ${succeeded.length} kliyan ak pyès achiv yo siprime nèt yon sèl kou.`);
      }
    } finally {
      setClientBatchBusy(false);
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!recordToDelete || deleteBusy) return;
    const target = recordToDelete;
    const collectionName =
      target.kind === 'loan'
        ? 'loanApplications'
        : target.kind === 'insurance'
          ? 'insuranceClaims'
          : target.kind === 'support'
            ? 'supportMessages'
            : target.kind === 'savings'
              ? 'blockedSavings'
              : target.kind === 'loyaltyOp'
                ? 'loyaltyOperations'
                : target.kind === 'loyaltyProfile'
                  ? 'loyaltyProfiles'
                  : 'tournamentRegistrations';
    setDeleteBusy(true);
    try {
      const deletedLoanApp =
        target.kind === 'loan'
          ? loanApplications.find((a) => a.id === target.id)
          : undefined;
      await deleteDoc(doc(db, collectionName, target.id));
      if (deletedLoanApp) {
        await releaseRegisteredIdOnDelete(
          deletedLoanApp,
          loanApplications.filter((a) => a.id !== target.id)
        );
      }
      if (target.kind === 'tournament') {
        const metaRef = doc(db, 'publicMeta', 'tournament');
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(metaRef);
          if (snap.exists()) {
            const current = Number(snap.data().registeredCount || 0);
            if (current > 0) {
              tx.update(metaRef, {
                registeredCount: Math.max(0, current - 1),
                updatedAt: serverTimestamp(),
              });
            }
          }
        });
      }
      if (inspectedRecord && inspectedRecord.data.id === target.id) {
        setInspectedRecord(null);
      }
      setRecordToDelete(null);
      showToast(`Fich "${target.label}" efase nèt nan administrasyon an.`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Pa t kapab efase fich la: ${err.message}`
          : 'Erè pandan sipresyon fich la.'
      );
      handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${target.id}`);
    } finally {
      setDeleteBusy(false);
    }
  };

  const serializeForBackup = (value: unknown): unknown => {
    if (value === null || value === undefined) return value;
    if (typeof value === 'object' && value !== null) {
      const maybeTs = value as { toDate?: () => Date };
      if (typeof maybeTs.toDate === 'function') {
        try {
          return maybeTs.toDate().toISOString();
        } catch {
          return null;
        }
      }
      if (Array.isArray(value)) {
        return value.map((item) => serializeForBackup(item));
      }
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = serializeForBackup(v);
      }
      return out;
    }
    return value;
  };

  const buildCompleteDriveBackupJson = () => {
    const liveNow = getHaitiTimeInfo();
    return JSON.stringify(
      {
        institution: 'Fòtres Mikro Kredi S.A.',
        exportedAtHaiti: `${liveNow.dateLabel} · ${liveNow.timeLabel}`,
        dateKey: liveNow.dateKey,
        adminEmail: user?.email || '',
        dailySummary: dayMetrics,
        totalDisbursedAllTime,
        periodCycles: dailyPeriodCycles,
        counts: {
          users: clientUsers.length,
          loanApplications: loanApplications.length,
          tournamentRegistrations: tournamentRegistrations.length,
          insuranceClaims: insuranceClaims.length,
          loanPayments: loanPayments.length,
          groupPosts: groupPosts.length,
          disciplineMessages: disciplineMessages.length,
          supportMessages: supportMessages.length,
          auditReceipts: auditReceipts.length,
          blockedSavings: blockedSavings.length,
        },
        data: serializeForBackup({
          users: clientUsers,
          loanApplications,
          tournamentRegistrations,
          insuranceClaims,
          loanPayments,
          groupPosts,
          disciplineMessages,
          supportMessages,
          auditReceipts,
          blockedSavings,
        }),
      },
      null,
      2
    );
  };

  const buildDailyReportDriveTxt = () => {
    const liveNow = getHaitiTimeInfo();
    return [
      'FOTRES MIKRO KREDI S.A. - SOVGAD RAPO KONTWOL JOUNALYE (KES 100% DINAMIK)',
      '==========================================================================',
      `Dat & Le (Ayiti): ${liveNow.dateLabel} · ${liveNow.timeLabel}`,
      `Administrate: ${user?.email || 'Direksyon'}`,
      `Tranch 8h Aktif: ${liveNow.periodSlot}`,
      '--------------------------------------------------------------------------',
      '0. FOMIL KES DINAMIK (DEPA 0.00 GOUD - SAN MONTAN FIKS):',
      `  - Balans Repote (tranch 8h anvan): ${formatGoudDecimal(currentDynamicLedger.carriedOverBalance)} Goud`,
      `  - + Total Antre (8h): +${formatGoudDecimal(currentDynamicLedger.totalInflows)} Goud`,
      `  - - Total Soti (8h): -${formatGoudDecimal(currentDynamicLedger.totalOutflows)} Goud`,
      `  - = Balans Reyel Ki Dwe Nan Biwo a: ${formatGoudDecimal(currentDynamicLedger.expectedOfficeBalance)} Goud`,
      `  - Kes Depo Kliyan (Dinamik): ${formatGoudDecimal(currentDynamicLedger.cumulativeDepoBalance)} Goud`,
      `  - Kes Operasyon & Pwofi (Dinamik): ${formatGoudDecimal(currentDynamicLedger.cumulativeOperasyonBalance)} Goud`,
      '--------------------------------------------------------------------------',
      '1. DETEKSYON ENSKRIPSYON KI FET JODI A:',
      `  - Tournoi du Savoir (500 G chak): ${dayMetrics.tourneyCount} enskripsyon = ${formatGoud(dayMetrics.tourneyAmount)} Goud`,
      `  - Enskripsyon Pre & Ide (157.50 G): ${dayMetrics.loanRegCount} enskripsyon (Pre Biznis: ${dayMetrics.businessLoanAppsCount} | Ide Biznis: ${dayMetrics.businessIdeaAppsCount}) = ${formatGoud(dayMetrics.loanRegAmount)} Goud`,
      '--------------------------------------------------------------------------',
      '2. KOB PRE KI BAY & RANBOUSMAN NAN BIWO YO:',
      `  - Pre Apwouve / Debouse Jodi a: ${dayMetrics.disbursedCount} pre = ${formatGoud(dayMetrics.disbursedAmount)} Goud`,
      `  - Total Pre Debouse Tout Tan: ${approvedCount} pre = ${formatGoud(totalDisbursedAllTime)} Goud`,
      `  - Ranbousman Biwo Delmas 24: ${dayMetrics.officeBreakdown.delmas24.count} vesman = ${formatGoud(dayMetrics.officeBreakdown.delmas24.amount)} Goud`,
      `  - Ranbousman Biwo Solino: ${dayMetrics.officeBreakdown.solino.count} vesman = ${formatGoud(dayMetrics.officeBreakdown.solino.amount)} Goud`,
      `  - Peman MonCash / Natcash sou Sit la: ${dayMetrics.officeBreakdown.mobile.count} peman (Kantite selman · Okenn balans kont afiche)`,
      '--------------------------------------------------------------------------',
      `TOTAL ASIRANS TI MACHANN JODI A (5% + 2%): ${formatGoud(dayMetrics.insuranceAmount)} Goud`,
      `TOTAL LAJAN ANTRE NAN JOUNEN AN: ${formatGoud(dayPaymentsTotal)} Goud`,
      '==========================================================================',
      'Sovgad otomatik Nwaj Sekirize pou kontinye travay la nenpot le.',
    ].join('\n');
  };

  const loadDriveWorkspace = async (tokenOverride?: string) => {
    const token = tokenOverride || driveAccessToken;
    if (!token) return;
    setDriveBusy(true);
    setDriveError(null);
    try {
      const folderId = driveFolderId || (await ensureFotresDriveFolder(token));
      setDriveFolderId(folderId);
      const files = await listFotresDriveFiles(token, folderId);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveToken();
        setDriveFiles([]);
        setDriveFolderId(null);
        setDriveError(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Erè koneksyon ak Sovgad Nwaj la.');
      }
    } finally {
      setDriveBusy(false);
    }
  };

  useEffect(() => {
    if (isAdmin && driveAccessToken) {
      void loadDriveWorkspace(driveAccessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, driveAccessToken]);

  const handleConnectGoogleDrive = async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      const token = await connectGoogleDrive();
      await loadDriveWorkspace(token);
      showToast('Sovgad Nwaj Sekirize konekte! Ou ka sove tout travay Fòtres la kounye a.');
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Pa t kapab konekte ak Sovgad Nwaj Sekirize a.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleSaveNewDriveBackup = async (kind: 'json' | 'txt') => {
    if (!driveAccessToken) {
      setDriveError('Tanpri konekte ak Sovgad Nwaj Sekirize a anvan.');
      return;
    }
    setDriveBusy(true);
    setDriveError(null);
    try {
      const folderId = driveFolderId || (await ensureFotresDriveFolder(driveAccessToken));
      setDriveFolderId(folderId);
      const isJson = kind === 'json';
      const stamp = new Date().toISOString().slice(11, 16).replace(':', 'h');
      const fileName = isJson
        ? `fotres-travay-konple-${haitiNow.dateKey}-${stamp}.json`
        : `fotres-rapo-jounalye-${haitiNow.dateKey}-${stamp}.txt`;
      const mimeType = isJson ? 'application/json' : 'text/plain';
      const content = isJson ? buildCompleteDriveBackupJson() : buildDailyReportDriveTxt();

      const uploaded = await uploadNewDriveBackup(
        driveAccessToken,
        folderId,
        fileName,
        mimeType,
        content
      );
      setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);
      showToast(`Sovgad "${uploaded.name}" anrejistre nan Sovgad Nwaj Sekirize a!`);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearDriveToken();
        setDriveError(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Erè pandan Sovgad Nwaj la.');
      }
    } finally {
      setDriveBusy(false);
    }
  };

  const handleConfirmUpdateDriveFile = async () => {
    if (!driveFileToUpdate || !driveAccessToken) return;
    const target = driveFileToUpdate;
    setDriveBusy(true);
    setDriveError(null);
    try {
      const isTxt = target.name.toLowerCase().endsWith('.txt');
      const mimeType = isTxt ? 'text/plain' : 'application/json';
      const content = isTxt ? buildDailyReportDriveTxt() : buildCompleteDriveBackupJson();
      const updated = await updateExistingDriveBackup(
        driveAccessToken,
        target.id,
        mimeType,
        content
      );
      setDriveFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setDriveFileToUpdate(null);
      showToast(`Fichye "${updated.name}" mete ajou ak dènye travay ou!`);
    } catch (err) {
      setDriveFileToUpdate(null);
      if (err instanceof DriveAuthExpiredError) {
        clearDriveToken();
        setDriveError(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Erè mizajou fichye Sovgad Nwaj la.');
      }
    } finally {
      setDriveBusy(false);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!driveFileToDelete || !driveAccessToken) return;
    const target = driveFileToDelete;
    setDriveBusy(true);
    setDriveError(null);
    try {
      await deleteDriveBackup(driveAccessToken, target.id);
      setDriveFiles((prev) => prev.filter((f) => f.id !== target.id));
      setDriveFileToDelete(null);
      showToast(`Fichye "${target.name}" efase nan Sovgad Nwaj la.`);
    } catch (err) {
      setDriveFileToDelete(null);
      if (err instanceof DriveAuthExpiredError) {
        clearDriveToken();
        setDriveError(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Erè sipresyon fichye Sovgad Nwaj la.');
      }
    } finally {
      setDriveBusy(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser = clientUsers.find((u) => u.uid === payClientId);
    const amt = Math.round(Math.max(0.5, Number(payAmount) || 0) * 100) / 100;
    if (!targetUser || amt <= 0) return;

    await recordAdminPaymentAtomic({
      targetUser,
      category: payCategory,
      amount: amt,
      method: payMethod,
      note: payNote,
      dateKey: haitiNow.dateKey,
      periodSlot: haitiNow.periodSlot,
      recordedBy: user?.email || 'admin@fotres.ht',
      addTwoPercentInsurance,
    });
    invalidateScalabilityCache();
    setScalableRefreshSignal((s) => s + 1);
    setPayNote('');
    showToast(
      payCategory === 'Peman Prè' && addTwoPercentInsurance
        ? `Peman ${formatGoud(amt)} Goud + 2% Asirans Ti Machann pou ${targetUser.displayName} anrejistre atomikman!`
        : `Peman ${amt} Goud pou ${targetUser.displayName} anrejistre atomikman!`
    );
  };

  const handleUpdateLoanStatus = async (app: LoanApplication, nextStatus: LoanStatus) => {
    const note = (adminNotes[app.id] ?? app.adminNote ?? '').slice(0, 500);
    const evaluator = (user?.displayName || user?.email || 'Ajan Fòtres').slice(0, 100);
    const nextFailedAtMs =
      nextStatus === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
        ? Date.now()
        : nextStatus === '🎉 Kalifye pou Prè' || nextStatus === 'Apwouve' || nextStatus === 'Ankou'
          ? 0
          : Number(app.testFailedAtMs || 0);

    await updateLoanStatusAtomic({
      app,
      nextStatus,
      adminNote: note,
      evaluator,
      nextFailedAtMs,
    });
    void syncRegisteredIdForLoanApp(app, nextStatus);
    invalidateScalabilityCache();
    setScalableRefreshSignal((s) => s + 1);

    if (nextStatus === '⏳ Pa Pase Tès la (Bloke 15 Jou)') {
      showToast(
        `⏳ ${app.fullName} pa pase tès la — li bloke otomatikman pandan 15 jou anvan li ka re-enskri.`
      );
    } else if (nextStatus === '🎉 Kalifye pou Prè') {
      showToast(`✅ ${app.fullName} pase tès la! Estati a pase a "🎉 Kalifye pou Prè".`);
    } else {
      showToast(`Dosye ${app.fullName} mete ajou atomikman: ${nextStatus}.`);
    }
  };

  const handleSimulateThirtyDays = async (app: LoanApplication) => {
    try {
      await updateDoc(doc(db, 'loanApplications', app.id), {
        testUnlockedAtMs: Date.now() - 1000,
        updatedAt: serverTimestamp(),
      });
      invalidateScalabilityCache('loanApplications');
      setScalableRefreshSignal((s) => s + 1);
      showToast(
        `⚡ 30 jou simile pou ${app.fullName}! Tès evalyasyon otomatik la debloke kounye a nan Bous Dijital li.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `loanApplications/${app.id}`);
    }
  };

  const handleSimulateThirtyDaysAllPending = async () => {
    const pendingApps = loanApplications.filter((a) => a.status === 'Ankou');
    if (pendingApps.length === 0) {
      showToast('Pa gen okenn dosye ki nan estati "Ankou" kounye a pou debloke.');
      return;
    }
    const unlockTs = Date.now() - 1000;
    let count = 0;
    try {
      for (const app of pendingApps) {
        await updateDoc(doc(db, 'loanApplications', app.id), {
          testUnlockedAtMs: unlockTs,
          updatedAt: serverTimestamp(),
        });
        count++;
      }
      invalidateScalabilityCache('loanApplications');
      setScalableRefreshSignal((s) => s + 1);
      showToast(
        `⚡ 30 jou simile pou ${count} dosye "Ankou"! Tout kliyan sa yo ka pase tès evalyasyon otomatik la kounye a.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'loanApplications');
    }
  };

  const getTourneyDraft = (reg: TournamentRegistration): TourneyDraft => {
    const existing = tourneyDrafts[reg.id];
    if (existing) return existing;
    return {
      verifyingAgentName: reg.verifyingAgentName || '',
      ticketCode: reg.ticketCode || '',
      dataValidated: Boolean(reg.dataValidated),
    };
  };

  const updateTourneyDraft = (reg: TournamentRegistration, patch: Partial<TourneyDraft>) => {
    const base = getTourneyDraft(reg);
    setTourneyDrafts((prev) => ({
      ...prev,
      [reg.id]: { ...base, ...patch },
    }));
  };

  const handleUpdateTournamentStatus = async (
    reg: TournamentRegistration,
    nextStatus: TournamentStatus
  ) => {
    const draft = getTourneyDraft(reg);
    const agentName = draft.verifyingAgentName.trim();

    if (nextStatus === 'Apwouve') {
      if (agentName.length < 2) {
        showToast('Tanpri ekri non ajan k ap verifye dosye patisipan an anvan.');
        return;
      }
      if (!draft.dataValidated) {
        showToast('Tanpri peze bwat "Done kliyan yo bon" pou valide enfòmasyon patisipan an anvan.');
        return;
      }
    }

    let finalTicketCode = draft.ticketCode.trim().toUpperCase();
    if (nextStatus === 'Apwouve') {
      if (!finalTicketCode) {
        finalTicketCode = generateAutoTournamentCode();
        updateTourneyDraft(reg, { ticketCode: finalTicketCode });
      }
      if (!/^TDS-2026-[A-Z0-9]+$/.test(finalTicketCode)) {
        showToast('Kòd Tournoi a dwe nan fòma TDS-2026-XXXX (eg: TDS-2026-4821) oswa kite l vid pou jenere otomatik.');
        return;
      }
    }

    try {
      await updateDoc(doc(db, 'tournamentRegistrations', reg.id), {
        status: nextStatus,
        ticketCode: nextStatus === 'Apwouve' ? finalTicketCode : reg.ticketCode || '',
        verifyingAgentName: agentName.slice(0, 100),
        dataValidated: nextStatus === 'Apwouve' ? true : Boolean(draft.dataValidated),
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextStatus === 'Apwouve'
          ? `Patisipan ${reg.firstName} ${reg.lastName} valide! Kòd ${finalTicketCode} voye nan Bous li.`
          : `Enskripsyon ${reg.firstName} ${reg.lastName} make kòm Pa Kalifye.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tournamentRegistrations/${reg.id}`);
    }
  };

  const handleFillDisciplineTemplate = () => {
    const targetUser = clientUsers.find((u) => u.uid === discClientId);
    const name = targetUser?.displayName || 'Kliyan';
    setDiscMessage(
      `AVÈTISMAN DISIPLIN FÒTRES: Bonjou ${name}, ou gen yon reta sou peman prè w la. Tanpri regilarize sitiyasyon w rapidman nan Biwo Delmas 24 oswa Biwo Solino pou w pa pèdi avantaj ou nan Fòtres Mikro Kredi S.A.`
    );
  };

  const handleSendDiscipline = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser = clientUsers.find((u) => u.uid === discClientId);
    if (!targetUser || discMessage.trim().length < 2) return;

    const msgId = generateSafeId('disc');
    const payload: DisciplineMessage = {
      id: msgId,
      targetUserId: targetUser.uid,
      targetUserName: targetUser.displayName.slice(0, 100),
      targetUserEmail: targetUser.email.slice(0, 120),
      agentName: (discAgentName.trim() || 'Direksyon Fòtres').slice(0, 100),
      message: discMessage.trim().slice(0, 1500),
      acknowledged: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'disciplineMessages', msgId), payload);
      setDiscMessage('');
      showToast(`Mesaj disiplin voye bay ${targetUser.displayName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `disciplineMessages/${msgId}`);
    }
  };

  const handleReplySupportMessage = async (msg: SupportMessage) => {
    const draft = supportDrafts[msg.id] || {
      replyAgentName: msg.replyAgentName || 'Ajan Fòtres',
      adminReply: msg.adminReply || '',
    };
    if (draft.adminReply.trim().length < 2) {
      showToast('Tanpri ekri repons ou anvan ou voye l bay kliyan an.');
      return;
    }
    try {
      await updateDoc(doc(db, 'supportMessages', msg.id), {
        adminReply: draft.adminReply.trim().slice(0, 1500),
        replyAgentName: (draft.replyAgentName.trim() || 'Ajan Fòtres').slice(0, 100),
        status: 'Reponn',
        updatedAt: serverTimestamp(),
      });
      showToast(`Repons voye bay ${msg.userName}!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `supportMessages/${msg.id}`);
    }
  };

  const handlePostImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: user?.uid || 'admin',
        folder: 'posts',
      });
      setPostImagePreview(uploaded.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè imaj.');
    }
  };

  const handlePublishGroupPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (postTitle.trim().length < 2 || postMessage.trim().length < 2) return;
    const postId = generateSafeId('post');
    const payload: GroupPost = {
      id: postId,
      category: postCategory,
      title: postTitle.trim().slice(0, 160),
      message: postMessage.trim().slice(0, 2000),
      duration: postDuration.slice(0, 60),
      imagePreview: postImagePreview.slice(0, 350000),
      isPinned: postPinned,
      isSponsored: postSponsored || postCategory === 'Piblisite Sponsorize',
      authorEmail: (user?.email || 'fotresmikrokredi@gmail.com').slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'groupPosts', postId), payload);
      setPostTitle('');
      setPostMessage('');
      setPostImagePreview('');
      setPostPinned(false);
      setPostSponsored(false);
      showToast('Piblikasyon pibliye nan Gwoup Fòtres la!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `groupPosts/${postId}`);
    }
  };

  const handleDeleteGroupPost = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'groupPosts', id));
      showToast('Piblikasyon siprime.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `groupPosts/${id}`);
    }
  };

  const getClaimDraft = (claim: InsuranceClaim): ClaimDraft => {
    const existing = claimDrafts[claim.id];
    if (existing) return existing;
    return {
      treatingAgentName: claim.treatingAgentName || '',
      investigatorName: claim.investigatorName || '',
      fieldInvestigationStatus: claim.fieldInvestigationStatus || 'Tann Anketè Teren',
      insuranceCode: claim.insuranceCode || '',
      dateVerificationStatus: claim.dateVerificationStatus,
      dateVerificationNote: claim.dateVerificationNote,
      pauseDays: claim.pauseDays || 0,
      approvedAmount: claim.approvedAmount || 0,
      pickupBranch: claim.pickupBranch || 'Biwo Delmas 24',
      adminNote: claim.adminNote || '',
    };
  };

  const updateClaimDraft = (claim: InsuranceClaim, patch: Partial<ClaimDraft>) => {
    const base = getClaimDraft(claim);
    setClaimDrafts((prev) => ({
      ...prev,
      [claim.id]: { ...base, ...patch },
    }));
  };

  const handleSaveInsuranceClaim = async (
    claim: InsuranceClaim,
    nextStatus?: InsuranceClaimStatus
  ) => {
    const draft = getClaimDraft(claim);
    const targetStatus = nextStatus || claim.status;

    if (!draft.treatingAgentName.trim()) {
      showToast('Tanpri make non ajan k ap trete ak idantifye demand asirans lan anvan.');
      return;
    }

    let finalCode = draft.insuranceCode.trim();
    if (!finalCode && (targetStatus === 'Apwouve Debousman' || targetStatus === 'Poz Prè')) {
      finalCode = generateAutoInsuranceCode(claim.documentYear);
      updateClaimDraft(claim, { insuranceCode: finalCode });
    }

    const autoPause = calculateAutoInsurancePauseDays({
      hardshipType: claim.hardshipType,
      description: claim.description,
      fieldInvestigationStatus: draft.fieldInvestigationStatus,
    });

    const requestedPauseDays = Math.round(Number(draft.pauseDays) || 0);
    const finalPauseDays =
      targetStatus === 'Poz Prè'
        ? Math.max(1, Math.min(365, requestedPauseDays > 0 ? requestedPauseDays : autoPause.days || 14))
        : Math.max(0, Math.min(365, requestedPauseDays));

    if (targetStatus === 'Poz Prè' && requestedPauseDays <= 0) {
      updateClaimDraft(claim, { pauseDays: finalPauseDays });
    }

    const finalAmount =
      targetStatus === 'Apwouve Debousman'
        ? Math.max(0, Math.round(Number(draft.approvedAmount) || 0))
        : Math.max(0, Math.round(Number(draft.approvedAmount) || 0));

    const finalBranch: '' | 'Biwo Delmas 24' | 'Biwo Solino' =
      targetStatus === 'Apwouve Debousman'
        ? draft.pickupBranch || 'Biwo Delmas 24'
        : draft.pickupBranch;

    try {
      await updateDoc(doc(db, 'insuranceClaims', claim.id), {
        status: targetStatus,
        treatingAgentName: draft.treatingAgentName.trim().slice(0, 100),
        investigatorName: draft.investigatorName.trim().slice(0, 100),
        fieldInvestigationStatus: draft.fieldInvestigationStatus,
        insuranceCode: finalCode.slice(0, 40),
        dateVerificationStatus: draft.dateVerificationStatus,
        dateVerificationNote: draft.dateVerificationNote.slice(0, 300),
        pauseDays: finalPauseDays,
        approvedAmount: finalAmount,
        pickupBranch: finalBranch,
        adminNote: draft.adminNote.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Demand asirans ${claim.userName} mete ajou (${targetStatus}${
          targetStatus === 'Poz Prè' ? ` · ${finalPauseDays} jou poz` : ''
        }) · Kòd: ${finalCode || 'Poko genyen'}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `insuranceClaims/${claim.id}`);
    }
  };

  const pendingLoyaltyOps = loyaltyOperations.filter(
    (op) => op.status === '⏳ Ap tann Verifikasyon Kòb'
  );
  const confirmedLoyaltyOps = loyaltyOperations.filter((op) => op.status === '✅ Kòb Konfime');
  const rejectedLoyaltyOps = loyaltyOperations.filter(
    (op) => op.status === '❌ Rejte — Pa gen Pwen'
  );
  const revertedLoyaltyOps = loyaltyOperations.filter(
    (op) => op.status === '↩️ Pwen Retire (Erè Ajan)'
  );
  const qualifiedLoyaltyClients = loyaltyProfiles.filter(
    (lp) => lp.points >= LOYALTY_TARGET_POINTS && !isAdminEmail(lp.displayName)
  );

  const filteredLoyaltyOps = loyaltyOperations.filter((op) => {
    if (loyaltyFilter === 'pending') return op.status === '⏳ Ap tann Verifikasyon Kòb';
    if (loyaltyFilter === 'confirmed') return op.status === '✅ Kòb Konfime';
    if (loyaltyFilter === 'rejected') return op.status === '❌ Rejte — Pa gen Pwen';
    if (loyaltyFilter === 'reverted') return op.status === '↩️ Pwen Retire (Erè Ajan)';
    return true;
  });

  const handleConfirmLoyaltyOp = async (op: LoyaltyOperation) => {
    const cleanAgent = loyaltyAgentName.trim() || user?.displayName || 'Ajan Fòtres';
    setLoyaltyBusyId(op.id);
    try {
      const res = await verifyAndConfirmLoyaltyOperation(op, cleanAgent);
      showToast(
        res.convertedToPoint
          ? `✅ Kòb Konfime pou ${op.userName}! 7èm demann nan konvèti an +1 Pwen (${res.nextPoints} / 30 Pwen).`
          : `✅ Kòb Konfime pou ${op.userName}! Kazye aktyèl: ${res.nextPoints} / 30 Pwen · Demann: ${res.nextDemands} / 7.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè nan verifikasyon operasyon fidelite a.');
    } finally {
      setLoyaltyBusyId(null);
    }
  };

  const handleRejectLoyaltyOp = async (op: LoyaltyOperation) => {
    const cleanAgent = loyaltyAgentName.trim() || user?.displayName || 'Ajan Fòtres';
    setLoyaltyBusyId(op.id);
    try {
      await rejectLoyaltyOperation(op, cleanAgent, 'Kòb pa rive oswa pa valide pa ajan an');
      showToast(`❌ Operasyon ${op.userName} rejte — Pa gen Pwen ajoute.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè nan rejè operasyon fidelite a.');
    } finally {
      setLoyaltyBusyId(null);
    }
  };

  const handleRevertConfirmedLoyaltyOp = async (op: LoyaltyOperation) => {
    const cleanAgent = loyaltyAgentName.trim() || user?.displayName || 'Administrasyon Fòtres';
    setLoyaltyBusyId(op.id);
    try {
      const res = await revertConfirmedLoyaltyOperation(
        op,
        cleanAgent,
        'Koreksyon erè ajan — operasyon konfime anile pa administrasyon an'
      );
      setConfirmRevertOpId(null);
      showToast(
        `↩️ Pwen retire sou operasyon ${op.userName}! (${res.prevPoints}→${res.nextPoints} Pwen · Demann: ${res.prevDemands}→${res.nextDemands} / 7)`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan retrè pwen sou operasyon an.');
    } finally {
      setLoyaltyBusyId(null);
    }
  };

  const handleManualDeductPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetLp = activeLoyaltyProfiles.find((lp) => lp.userId === deductClientId);
    if (!targetLp) {
      showToast('Tanpri chwazi yon kliyan ki gen kazye pwen.');
      return;
    }
    const cleanAgent = loyaltyAgentName.trim() || user?.displayName || 'Administrasyon Fòtres';
    const matchedClient = clientUsers.find((u) => u.uid === targetLp.userId);
    const ptsToRemove = Math.max(0, Math.round(Number(deductPointsCount || 0)));
    const demToRemove = Math.max(0, Math.round(Number(deductDemandsCount || 0)));

    if (ptsToRemove === 0 && demToRemove === 0) {
      showToast('Tanpri chwazi omwen 1 Pwen oswa 1 Demann pou retire.');
      return;
    }
    if (targetLp.points === 0 && targetLp.demandsAccumulated === 0) {
      showToast(
        `${targetLp.displayName} deja gen 0 Pwen ak 0 Demann — pa gen anyen pou retire.`
      );
      return;
    }
    if (targetLp.points === 0 && ptsToRemove > 0 && demToRemove === 0) {
      showToast(
        `${targetLp.displayName} gen 0 Pwen deja (${targetLp.demandsAccumulated} / 7 Demann). Chwazi "Demann pou Retire" si ou vle retire yon demann.`
      );
      return;
    }

    setDeductBusy(true);
    try {
      const res = await deductLoyaltyPoints({
        userId: targetLp.userId,
        displayName: targetLp.displayName,
        phone: matchedClient?.phone || '',
        pointsToRemove: ptsToRemove,
        demandsToRemove: demToRemove,
        agentName: cleanAgent,
        reason: deductReason.trim() || 'Koreksyon erè ajan nan administrasyon an',
      });
      setDeductReason('');
      showToast(
        `↩️ Koreksyon fèt pou ${targetLp.displayName}: ${res.prevPoints}→${res.nextPoints} Pwen · Demann: ${res.prevDemands}→${res.nextDemands} / 7.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan retrè pwen kliyan an.');
    } finally {
      setDeductBusy(false);
    }
  };

  const handleQuickDeductOne = async (lp: LoyaltyProfile) => {
    const cleanAgent = loyaltyAgentName.trim() || user?.displayName || 'Administrasyon Fòtres';
    const matchedClient = clientUsers.find((u) => u.uid === lp.userId);
    const removePts = lp.points > 0 ? 1 : 0;
    const removeDem = lp.points === 0 && lp.demandsAccumulated > 0 ? 1 : 0;
    setLoyaltyBusyId(`card_${lp.userId}`);
    try {
      const res = await deductLoyaltyPoints({
        userId: lp.userId,
        displayName: lp.displayName,
        phone: matchedClient?.phone || '',
        pointsToRemove: removePts,
        demandsToRemove: removeDem,
        agentName: cleanAgent,
        reason: 'Retire rapid depi kazye kliyan (Koreksyon erè ajan)',
      });
      setConfirmCardDeductId(null);
      showToast(
        `↩️ Pwen retire pou ${lp.displayName}: ${res.prevPoints}→${res.nextPoints} Pwen · Demann: ${res.prevDemands}→${res.nextDemands} / 7.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan retrè rapid pwen an.');
    } finally {
      setLoyaltyBusyId(null);
    }
  };

  const handleAgentEnqueueLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUser = clientUsers.find((u) => u.uid === newLoyaltyClientId);
    if (!targetUser) return;
    const amt = Math.max(0, Math.round(Number(newLoyaltyAmount || 0) * 100) / 100);
    setNewLoyaltyBusy(true);
    try {
      await enqueueLoyaltyOperation({
        userId: targetUser.uid,
        userName: targetUser.displayName,
        phone: targetUser.phone || 'N/A',
        operationType: newLoyaltyOpType,
        sourceRefId: `agent_${Date.now()}`,
        paymentMethod: newLoyaltyMethod,
        transactionCode: newLoyaltyTxCode.trim() || 'Verifikasyon Biwo',
        amount: amt,
        agentNote: `Anrejistre nan fil datant pa ${loyaltyAgentName.trim() || 'Ajan'}`,
      });
      setNewLoyaltyTxCode('');
      showToast(
        `Operasyon pou ${targetUser.displayName} ajoute nan fil datant ("⏳ Ap tann Verifikasyon Kòb"). Peze bouton vèt la pou valide aprè verifikasyon kòb la.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan ajout operasyon fidelite a.');
    } finally {
      setNewLoyaltyBusy(false);
    }
  };

  const handleUpdateBlockedSavingsStatus = async (
    res: BlockedSavingsReservation,
    nextStatus: BlockedSavingsStatus
  ) => {
    setSavingsBusyId(res.id);
    const note = (savingsNotes[res.id] ?? res.agentNote ?? '').trim().slice(0, 400);
    try {
      await updateDoc(doc(db, 'blockedSavings', res.id), {
        status: nextStatus,
        agentNote: note,
        updatedAt: serverTimestamp(),
      });
      showToast(`Epay Bloke ${res.fullName} mete ajou: ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `blockedSavings/${res.id}`);
    } finally {
      setSavingsBusyId(null);
    }
  };

  const handleQueueBlockedSavingsLoyalty = async (res: BlockedSavingsReservation) => {
    setSavingsBusyId(res.id);
    try {
      await enqueueLoyaltyOperation({
        userId: res.userId,
        userName: res.fullName,
        phone: res.phone,
        operationType: 'blocked_savings_finished',
        sourceRefId: res.id,
        paymentMethod: res.preferredBranch,
        transactionCode: res.id,
        amount: res.totalReturn,
        agentNote: `Epay Bloke ${res.months} Mwa fini (${formatGoudDecimal(res.amount)} G -> ${formatGoudDecimal(res.totalReturn)} G)`,
      });
      showToast(
        `Operasyon Epay Bloke pou ${res.fullName} ajoute nan fil datant ("⏳ Ap tann Verifikasyon Kòb"). Peze bouton vèt la nan 🛡️ Verifikasyon Peman & Pwen Fidelite pou mete +1 Pwen.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan ajout operasyon Epay Bloke a.');
    } finally {
      setSavingsBusyId(null);
    }
  };

  const adminSiteSnapshot = useMemo<AdminSiteSnapshot>(() => {
    const blockedSavingsTodayCount = blockedSavings.filter((res) => {
      const info = formatTimestampHaiti(res.createdAt);
      return info?.dateKey === haitiNow.dateKey;
    }).length;

    const qualifiedForTestPassCount = loanApplications.filter(
      (a) => a.status === '🎉 Kalifye pou Prè'
    ).length;
    const approvedDisbursedOnlyCount = loanApplications.filter(
      (a) => a.status === 'Apwouve'
    ).length;
    const blocked15DaysCount = loanApplications.filter(
      (a) => a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
    ).length;
    const rejectedPaKalifyeCount = loanApplications.filter(
      (a) => a.status === 'Pa Kalifye'
    ).length;

    const idStatusCounts = {
      Bon: loanApplications.filter((a) => a.idVerificationStatus === 'Bon').length,
      Espire: loanApplications.filter((a) => a.idVerificationStatus === 'Espire').length,
      PaKle: loanApplications.filter((a) => a.idVerificationStatus === 'Pa Klè').length,
      PaValid: loanApplications.filter((a) => a.idVerificationStatus === 'Pa Valid').length,
      TannVerifikasyon: loanApplications.filter(
        (a) => !a.idVerificationStatus || a.idVerificationStatus === 'Tann Verifikasyon'
      ).length,
    };

    const dupGroups = new Map<string, { idType: string; names: Set<string> }>();
    for (const app of loanApplications) {
      const key = buildRegisteredIdKey(app.idType, app.idNumber);
      if (!key) continue;
      if ((duplicateIdCounts.get(key) || 0) > 1) {
        const cur = dupGroups.get(key) || { idType: app.idType, names: new Set<string>() };
        cur.names.add(app.fullName);
        dupGroups.set(key, cur);
      }
    }

    const fmtHaiti = (ts: unknown) => {
      const info = formatTimestampHaiti(ts);
      return info ? `${info.dateLabel} ${info.timeLabel}` : 'Kounye a';
    };

    const allTimeRepayments = loanPayments
      .filter((p) => p.category === 'Peman Prè')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const allTimeIns2 = loanPayments
      .filter((p) => p.category === 'Asirans 2%')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const allTimeTourneyManual = loanPayments
      .filter((p) => p.category === 'Tournoi 500 G')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const allTimeRegManual = loanPayments
      .filter((p) => p.category === 'Enskripsyon 157.50 G' || p.category === 'Enskripsyon 150 G')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const allTimeTotalRecorded = loanPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

    const liveNow = getHaitiTimeInfo();
    return {
      generatedAtHaiti: {
        dateKey: haitiNow.dateKey,
        dateLabel: haitiNow.dateLabel,
        timeLabel: liveNow.timeLabel,
        periodSlot: haitiNow.periodSlot,
        countdown: liveNow.countdown,
      },
      summary: {
        clientsCount: clientUsers.length,
        totalRegistrationsAllTime:
          loanApplications.length + tournamentRegistrations.length + blockedSavings.length,
        todayRegistrationsCount: dayRegistrationsCount + blockedSavingsTodayCount,
        currentPeriod8hRegistrationsCount: periodRegistrationsCount,
        loanApplications: {
          total: loanApplications.length,
          businessLoanCount: businessLoans.length,
          businessIdeaCount: businessIdeas.length,
          pendingAnkou: pendingCount,
          qualifiedForTestPass: qualifiedForTestPassCount,
          approvedDisbursed: approvedDisbursedOnlyCount,
          blocked15Days: blocked15DaysCount,
          rejectedPaKalifye: rejectedPaKalifyeCount,
          totalDisbursedAllTimeGoud: totalDisbursedAllTime,
          todayDisbursedCount: dayMetrics.disbursedCount,
          todayDisbursedAmountGoud: dayMetrics.disbursedAmount,
          idStatusCounts,
          duplicateIdKeysCount: dupGroups.size,
        },
        tournament: {
          registeredCount: tournamentRegistrations.length,
          maxCapacity: 400,
          remainingSeats: Math.max(0, 400 - tournamentRegistrations.length),
          todayCount: dayMetrics.tourneyCount,
          ankouCount: tournamentRegistrations.filter((t) => t.status === 'Ankou').length,
          apwouveCount: tournamentRegistrations.filter((t) => t.status === 'Apwouve').length,
          paKalifyeCount: tournamentRegistrations.filter((t) => t.status === 'Pa Kalifye').length,
        },
        blockedSavings: {
          totalReservations: blockedSavings.length,
          todayCount: blockedSavingsTodayCount,
          reservedCount: blockedSavings.filter((b) => b.status === 'Rezève pou Biwo').length,
          activeSignedCount: blockedSavings.filter((b) => b.status === 'Kontra Siyen (Aktif)')
            .length,
          finishedPaidCount: blockedSavings.filter((b) => b.status === 'Fini — Peye nan Biwo')
            .length,
          canceledCount: blockedSavings.filter((b) => b.status === 'Anile').length,
          totalPrincipalGoud: blockedSavings
            .filter((b) => b.status !== 'Anile')
            .reduce((s, b) => s + Number(b.amount || 0), 0),
          totalReturnGoud: blockedSavings
            .filter((b) => b.status !== 'Anile')
            .reduce((s, b) => s + Number(b.totalReturn || 0), 0),
        },
        insuranceClaims: {
          total: insuranceClaims.length,
          ankouCount: insuranceClaims.filter((c) => c.status === 'Ankou').length,
          pozPreCount: insuranceClaims.filter((c) => c.status === 'Poz Prè').length,
          apwouveDebousmanCount: insuranceClaims.filter((c) => c.status === 'Apwouve Debousman')
            .length,
          paKalifyeCount: insuranceClaims.filter((c) => c.status === 'Pa Kalifye').length,
          totalApprovedAmountGoud: insuranceClaims
            .filter((c) => c.status === 'Apwouve Debousman')
            .reduce((s, c) => s + Number(c.approvedAmount || 0), 0),
        },
        loyalty: {
          profilesCount: activeLoyaltyProfiles.length,
          qualified30PlusCount: qualifiedLoyaltyClients.length,
          pendingOpsCount: pendingLoyaltyOps.length,
          confirmedOpsCount: confirmedLoyaltyOps.length,
          rejectedOpsCount: rejectedLoyaltyOps.length,
          revertedOpsCount: revertedLoyaltyOps.length,
        },
        communications: {
          supportTotal: supportMessages.length,
          supportUnansweredNouvoCount: supportMessages.filter((m) => m.status === 'Nouvo').length,
          supportAnsweredCount: supportMessages.filter((m) => m.status === 'Reponn').length,
          disciplineTotal: disciplineMessages.length,
          disciplineUnacknowledgedCount: disciplineMessages.filter((m) => !m.acknowledged).length,
          groupPostsTotal: groupPosts.length,
          auditReceiptsTotal: auditReceipts.length,
        },
        todayFinancialsGoud: {
          registrationsCount: dayMetrics.registrationsCount,
          loanRegCount: dayMetrics.loanRegCount,
          businessLoanAppsCount: dayMetrics.businessLoanAppsCount,
          businessIdeaAppsCount: dayMetrics.businessIdeaAppsCount,
          tourneyCount: dayMetrics.tourneyCount,
          loanRegAmount: dayMetrics.loanRegAmount,
          tourneyAmount: dayMetrics.tourneyAmount,
          insuranceAmount: dayMetrics.insuranceAmount,
          loanPaymentAmount: dayMetrics.loanPaymentAmount,
          totalAmount: dayMetrics.totalAmount,
          officeBreakdown: {
            delmas24: dayMetrics.officeBreakdown.delmas24,
            solino: dayMetrics.officeBreakdown.solino,
            mobile: { count: dayMetrics.officeBreakdown.mobile.count },
          },
        },
        today8hPeriods: dailyPeriodCycles.map((c) => ({
          slot: c.slot,
          isCurrent: c.isCurrent,
          registrationsCount: c.metrics.registrationsCount,
          loanRegCount: c.metrics.loanRegCount,
          tourneyCount: c.metrics.tourneyCount,
          totalAmount: c.metrics.totalAmount,
          loanPaymentAmount: c.metrics.loanPaymentAmount,
          insuranceAmount: c.metrics.insuranceAmount,
        })),
        allTimeRecordedPaymentsGoud: {
          totalCount: loanPayments.length,
          totalAmount: allTimeTotalRecorded,
          repaymentAmount: allTimeRepayments,
          insurance2PercentAmount: allTimeIns2,
          tourneyManualAmount: allTimeTourneyManual,
          registrationManualAmount: allTimeRegManual,
        },
        debitCardActivationRule: DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
        idArchiveSummary: {
          totalArchivedIds: idArchiveEntries.length,
          cinCount: idArchiveEntries.filter((e) => e.idType === 'CIN').length,
          licenseCount: idArchiveEntries.filter((e) => e.idType === 'Lisans Kondwi').length,
          passportCount: idArchiveEntries.filter((e) => e.idType === 'Paspò').length,
        },
        partners: {
          totalCount: partnerBusinesses.length,
          activeCount: partnerBusinesses.filter((biz) => {
            const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
            return (dir?.status || biz.status) === 'Aktif';
          }).length,
          suspendedCount: partnerBusinesses.filter((biz) => {
            const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
            return (dir?.status || biz.status) === 'Sispann';
          }).length,
          totalPayableBalanceGoud: partnerBusinesses.reduce((sum, biz) => {
            const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
            return sum + Math.max(Number(dir?.balanceGoud || 0), Number(biz.balanceGoud || 0));
          }, 0),
          totalPaidOutGoud: partnerBusinesses.reduce((sum, biz) => {
            const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
            return (
              sum + Math.max(Number(dir?.totalPaidOutGoud || 0), Number(biz.totalPaidOutGoud || 0))
            );
          }, 0),
            totalSalesVolumeGoud: partnerBusinesses.reduce((sum, biz) => {
              const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
              return (
                sum +
                Math.max(Number(dir?.totalSalesVolumeGoud || 0), Number(biz.totalSalesVolumeGoud || 0))
              );
            }, 0),
          },
          dynamicCaisse: {
            startingBalanceRule: '0.00 Goud depa strict — Okenn montan fiks ni simule',
            carriedOverBalanceGoud: currentDynamicLedger.carriedOverBalance,
            currentSlotInflowsGoud: currentDynamicLedger.totalInflows,
            currentSlotOutflowsGoud: currentDynamicLedger.totalOutflows,
            expectedOfficeBalanceGoud: currentDynamicLedger.expectedOfficeBalance,
            depositCashBalanceGoud: currentDynamicLedger.cumulativeDepoBalance,
            operationsProfitBalanceGoud: currentDynamicLedger.cumulativeOperasyonBalance,
            currentSlotExpensesGoud: currentDynamicLedger.expensesAmount,
            totalRecordedExpensesCount: officeExpenses.length,
          },
        },
      details: {
        recentLoanApplications: loanApplications.slice(0, 35).map((a) => {
          const cd = getLoanTestCooldown([a], a.userId);
          return {
            id: a.id,
            type: a.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis',
            fullName: a.fullName,
            phone: a.phone,
            zone: a.zone,
            businessType: a.businessType,
            amount: a.amount,
            months: a.months,
            monthlyPayment: a.monthlyPayment,
            status: a.status,
            idType: a.idType,
            idVerificationStatus: a.idVerificationStatus || 'Tann Verifikasyon',
            paymentMethod: a.paymentMethod,
            transactionCode: a.transactionCode,
            createdAtHaiti: fmtHaiti(a.createdAt),
            isBlocked15Days: a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)' && cd.isBlocked,
            remainingCooldownDays: cd.isBlocked ? cd.remainingDays : 0,
          };
        }),
        recentTournamentRegistrations: tournamentRegistrations.slice(0, 30).map((r) => ({
          id: r.id,
          fullName: `${r.firstName} ${r.lastName}`.trim(),
          age: r.age,
          grade: r.grade,
          phone: r.phone,
          ticketCode: r.ticketCode || 'Poko jenere',
          status: r.status,
          paymentMethod: r.paymentMethod,
          transactionCode: r.transactionCode,
          dataValidated: Boolean(r.dataValidated),
          createdAtHaiti: fmtHaiti(r.createdAt),
        })),
        recentBlockedSavings: blockedSavings.slice(0, 25).map((b) => ({
          id: b.id,
          fullName: b.fullName,
          phone: b.phone,
          preferredBranch: b.preferredBranch,
          amount: b.amount,
          months: b.months,
          totalInterest: b.totalInterest,
          totalReturn: b.totalReturn,
          status: b.status,
          createdAtHaiti: fmtHaiti(b.createdAt),
        })),
        recentInsuranceClaims: insuranceClaims.slice(0, 25).map((c) => ({
          id: c.id,
          userName: c.userName,
          phone: c.phone,
          zone: c.zone,
          hardshipType: c.hardshipType,
          incidentDate: c.incidentDate,
          status: c.status,
          fieldInvestigationStatus: c.fieldInvestigationStatus,
          pauseDays: c.pauseDays,
          approvedAmount: c.approvedAmount,
          pickupBranch: c.pickupBranch,
          createdAtHaiti: fmtHaiti(c.createdAt),
        })),
        pendingAndRecentLoyaltyOps: loyaltyOperations.slice(0, 25).map((op) => ({
          id: op.id,
          userName: op.userName,
          operationType: getLoyaltyOperationLabel(op.operationType),
          amount: op.amount,
          paymentMethod: op.paymentMethod,
          transactionCode: op.transactionCode,
          status: op.status,
          agentNote: op.agentNote,
          createdAtHaiti: fmtHaiti(op.createdAt),
        })),
        topLoyaltyProfiles: activeLoyaltyProfiles.slice(0, 25).map((lp) => ({
          displayName: lp.displayName,
          points: lp.points,
          demandsAccumulated: lp.demandsAccumulated,
          prizeQualified: lp.prizeQualified,
        })),
        recentSupportMessages: supportMessages.slice(0, 20).map((m) => ({
          id: m.id,
          userName: m.userName,
          phone: m.phone,
          topic: m.topic,
          message: m.message.slice(0, 140),
          status: m.status,
          adminReply: m.adminReply.slice(0, 100),
          createdAtHaiti: fmtHaiti(m.createdAt),
        })),
        recentDisciplineMessages: disciplineMessages.slice(0, 15).map((d) => ({
          id: d.id,
          targetUserName: d.targetUserName,
          agentName: d.agentName,
          message: d.message.slice(0, 140),
          acknowledged: d.acknowledged,
          createdAtHaiti: fmtHaiti(d.createdAt),
        })),
        recentPayments: loanPayments.slice(0, 25).map((p) => ({
          id: p.id,
          userName: p.userName,
          category: p.category,
          amount: p.amount,
          method: p.method,
          dateKey: p.dateKey,
          periodSlot: p.periodSlot,
          note: p.note,
        })),
        clientsDirectory: clientUsers.slice(0, 35).map((u) => ({
          displayName: u.displayName,
          email: u.email,
          phone: u.phone,
          zone: u.zone,
          walletBalance: u.walletBalance,
          totalLoanDisbursed: u.totalLoanDisbursed,
          totalPaymentsMade: u.totalPaymentsMade,
        })),
        duplicateIdAlerts: Array.from(dupGroups.values()).map((g) => ({
          idType: g.idType,
          count: g.names.size,
          applicantNames: Array.from(g.names),
        })),
        partnerBusinesses: partnerBusinesses.slice(0, 25).map((biz) => {
          const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
          return {
            partnerCode: biz.partnerCode,
            businessName: biz.businessName,
            businessType: biz.businessType,
            ownerFullName: biz.ownerFullName,
            addressZone: biz.addressZone,
            status: dir?.status || biz.status,
            balanceGoud: Math.max(Number(dir?.balanceGoud || 0), Number(biz.balanceGoud || 0)),
            totalSalesCount: Math.max(
              Number(dir?.totalSalesCount || 0),
              Number(biz.totalSalesCount || 0)
            ),
            totalSalesVolumeGoud: Math.max(
              Number(dir?.totalSalesVolumeGoud || 0),
              Number(biz.totalSalesVolumeGoud || 0)
            ),
          };
        }),
      },
    };
  }, [
    haitiNow.dateKey,
    haitiNow.dateLabel,
    haitiNow.periodSlot,
    clientUsers,
    loanApplications,
    tournamentRegistrations,
    blockedSavings,
    insuranceClaims,
    activeLoyaltyProfiles,
    qualifiedLoyaltyClients.length,
    loyaltyOperations,
    pendingLoyaltyOps.length,
    confirmedLoyaltyOps.length,
    rejectedLoyaltyOps.length,
    revertedLoyaltyOps.length,
    supportMessages,
    disciplineMessages,
    groupPosts.length,
    auditReceipts.length,
    dayRegistrationsCount,
    periodRegistrationsCount,
    businessLoans.length,
    businessIdeas.length,
    pendingCount,
    totalDisbursedAllTime,
    dayMetrics,
    dailyPeriodCycles,
    loanPayments,
    duplicateIdCounts,
    partnerBusinesses,
    partnerDirectory,
    idArchiveEntries,
    currentDynamicLedger,
    officeExpenses.length,
  ]);

  // Auto-backfill on mount disabled intentionally so deleted archive entries
  // stay permanently deleted across devices/sessions. Use "Senkronize Ansyen Pyès yo" manually if needed.

  const handleSyncIdArchive = async () => {
    setIdArchiveSyncBusy(true);
    try {
      const res = await backfillIdArchiveFromExistingRecordsForAdmin({
        loanApplications,
        kanneList,
        partnerBusinesses,
        agentContracts,
        existingArchiveIds: idArchiveEntries.map((e) => e.id),
      });
      setScalableRefreshSignal((s) => s + 1);
      showToast(
        res.createdCount > 0
          ? `✅ ${res.createdCount} nouvo foto pyès idantite senkronize nan Achiv Administrasyon an.`
          : `✅ Tout ${res.scannedCount} pyès idantite ki egziste yo deja byen sere nan Achiv Administrasyon an.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan senkronizasyon achiv pyès ID a.');
    } finally {
      setIdArchiveSyncBusy(false);
    }
  };

  const handleDeleteIdArchiveEntry = async (entry: ClientIdArchiveEntry) => {
    setDeletingIdArchiveIds((prev) => {
      const next = new Set(prev);
      next.add(entry.id);
      return next;
    });
    try {
      await deleteClientIdArchiveEntry(entry.id);
      invalidateScalabilityCache('adminIdArchive');
      if (inspectedIdArchive?.id === entry.id) {
        setInspectedIdArchive(null);
      }
      setConfirmDeleteIdArchiveId((prev) => (prev === entry.id ? null : prev));
      setSelectedIdArchiveIds((prev) => {
        const next = new Set(prev);
        next.delete(entry.id);
        return next;
      });
      setScalableRefreshSignal((s) => s + 1);
      showToast(`🗑️ Pyès ${entry.idType} (${entry.fullName}) efase nèt nan Achiv Administrasyon an.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erè pandan efasman pyès idantite a nan achiv la.'
      );
    } finally {
      setDeletingIdArchiveIds((prev) => {
        const next = new Set(prev);
        next.delete(entry.id);
        return next;
      });
    }
  };

  const handleBatchDeleteSelectedIdArchive = async () => {
    const ids = Array.from(selectedIdArchiveIds);
    if (ids.length === 0 || idArchiveBatchBusy) return;
    setIdArchiveBatchBusy(true);
    try {
      const res = await deleteMultipleClientIdArchiveEntries(ids);
      invalidateScalabilityCache('adminIdArchive');
      if (inspectedIdArchive && res.deletedIds.includes(inspectedIdArchive.id)) {
        setInspectedIdArchive(null);
      }
      setSelectedIdArchiveIds((prev) => {
        const next = new Set(prev);
        res.deletedIds.forEach((id) => next.delete(id));
        return next;
      });
      setConfirmDeleteSelectedArchive(false);
      setScalableRefreshSignal((s) => s + 1);
      if (res.failedCount > 0 && res.deletedCount > 0) {
        showToast(
          `🗑️ ${res.deletedCount} pyès efase nèt, men ${res.failedCount} pa t kapab efase.`
        );
      } else if (res.failedCount > 0) {
        showToast('Pa t kapab efase pyès yo. Verifye pèmisyon Admin.');
      } else {
        showToast(`🗑️ ${res.deletedCount} pyès idantite efase nèt yon sèl kou nan Achiv la.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan efasman gwoup achiv la.');
    } finally {
      setIdArchiveBatchBusy(false);
    }
  };

  const handleDeleteAllIdArchive = async () => {
    if (idArchiveBatchBusy) return;
    setIdArchiveBatchBusy(true);
    try {
      const res = await deleteAllClientIdArchiveEntries();
      invalidateScalabilityCache('adminIdArchive');
      setInspectedIdArchive(null);
      setSelectedIdArchiveIds(new Set());
      setConfirmDeleteAllArchive(false);
      setScalableRefreshSignal((s) => s + 1);
      if (res.failedCount > 0) {
        showToast(
          `🗑️ ${res.deletedCount} pyès efase nan Achiv la, men ${res.failedCount} rete.`
        );
      } else {
        showToast(`🗑️ Tout ${res.deletedCount} pyès nan Achiv la efase nèt yon sèl kou.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erè pandan efasman tout achiv la.');
    } finally {
      setIdArchiveBatchBusy(false);
    }
  };

  const filteredIdArchiveEntries = useMemo(() => {
    const q = idArchiveSearch.trim().toLowerCase();
    return idArchiveEntries.filter((entry) => {
      if (idArchiveFilterType !== 'ALL' && entry.idType !== idArchiveFilterType) return false;
      if (!q) return true;
      const hay = [
        entry.fullName,
        entry.phone,
        entry.clientCode,
        entry.idNumber,
        entry.idType,
        entry.sourceModule,
        entry.userEmail,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [idArchiveEntries, idArchiveFilterType, idArchiveSearch]);

  interface ClassifiedAdminService {
    id: AdminSubTab;
    title: string;
    description: string;
    metricLabel: string;
    metricValue: string;
    accentBg: string;
    accentText: string;
    icon: React.ReactNode;
    alertCount?: number;
  }

  interface ClassifiedAdminCategory {
    key: string;
    code: string;
    title: string;
    subtitle: string;
    services: ClassifiedAdminService[];
  }

  const adminCategories: ClassifiedAdminCategory[] = [
    {
      key: 'loans-clients',
      code: 'Kategori 1',
      title: 'Prè, Ide Biznis & Dosye Kliyan',
      subtitle: 'Tretman demann prè, evalyasyon pwojè, dosye bloke ak lis manm sit la.',
      services: [
        {
          id: 'workflow',
          title: '🗺️ Suivi Prè: Tès → Teren → Biwo',
          description:
            'Swiv dosye ki pase Tès Evalyasyon an, valide vizit Anketè Teren epi fikse Dat & Lè retrè kòb nan biwo a.',
          metricLabel: 'Pou Trete',
          metricValue: `${
            loanApplications.filter((a) => {
              const st = resolveLoanWorkflowStage(a);
              return st === 'sipevizyon_ankete_teren' || st === 'verifikasyon_administrasyon';
            }).length
          }`,
          alertCount: loanApplications.filter((a) => {
            const st = resolveLoanWorkflowStage(a);
            return st === 'sipevizyon_ankete_teren' || st === 'verifikasyon_administrasyon';
          }).length,
          accentBg: 'bg-sky-50 border-sky-200',
          accentText: 'text-sky-700',
          icon: <ClipboardCheck className="w-5 h-5 text-sky-700" />,
        },
        {
          id: 'repayment_calendar',
          title: '📅 Suivi Kalandriye & Alèt Peman + Ralonj Top-Up',
          description:
            'Swiv kliyan ki dwe peye jodi a / 24h oswa an reta (50G/j) epi apwouve/rejte demann Ralonj Kapital (Top-Up) yo.',
          metricLabel: 'Ralonj Ankou',
          metricValue: `${loanTopUpRequests.filter((r) => r.status === 'Ankou').length}`,
          alertCount: loanTopUpRequests.filter((r) => r.status === 'Ankou').length,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <CalendarCheck2 className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'loans',
          title: 'Demann Prè Biznis',
          description: 'Verifye pyès idantite, simile 30 jou tès evalyasyon epi apwouve debousman.',
          metricLabel: 'Dosye Prè',
          metricValue: `${businessLoans.length}`,
          alertCount: businessLoans.filter((a) => a.status === 'Ankou').length,
          accentBg: 'bg-blue-50 border-blue-200',
          accentText: 'text-[#0B2241]',
          icon: <Briefcase className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'ideas',
          title: 'Prè Ide Biznis',
          description: 'Revize pwojè kreyasyon antrepriz epi pwograme vizit teren 15 jou a.',
          metricLabel: 'Pwojè',
          metricValue: `${businessIdeas.length}`,
          alertCount: businessIdeas.filter((a) => a.status === 'Ankou').length,
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-amber-700',
          icon: <Lightbulb className="w-5 h-5 text-amber-600" />,
        },
        {
          id: 'rejected',
          title: 'Pa Kalifye & Bloke 15 Jou',
          description: 'Swiv dosye ki pa pase tès evalyasyon oswa ki pa kalifye pou prè.',
          metricLabel: 'Dosye',
          metricValue: `${rejectedApps.length}`,
          accentBg: 'bg-red-50 border-red-200',
          accentText: 'text-red-700',
          icon: <XCircle className="w-5 h-5 text-red-600" />,
        },
        {
          id: 'clients',
          title: 'Kliyan & Manm Sit la',
          description: 'Gade kont kliyan yo, pyès yo ak estati Fidèl / Reta / Lis Nwa.',
          metricLabel: 'Manm',
          metricValue: `${Math.max(clientUsers.length, caissesCounters.totalClientsCount)}`,
          accentBg: 'bg-slate-100 border-slate-200',
          accentText: 'text-[#0B2241]',
          icon: <Users className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'blacklist',
          title: '🚫 Lis Nwa & Randevou Biwo',
          description:
            'Ajoute kliyan pa fyab manyèlman oswa otomatikman, gade dèt ak randevou yo epi debloke yo.',
          metricLabel: 'Sou Lis Nwa',
          metricValue: `${blacklistEntries.filter((e) => e.status === 'Aktif').length}`,
          alertCount:
            blacklistEntries.filter((e) => e.status === 'Aktif').length +
            blacklistAppointments.filter((a) => a.status === 'Konfime').length,
          accentBg: 'bg-red-50 border-red-200',
          accentText: 'text-red-700',
          icon: <AlertOctagon className="w-5 h-5 text-red-600" />,
        },
        {
          id: 'id_archive',
          title: '🪪 Achiv Pyès Idantite Kliyan',
          description:
            'Tout foto CIN, Lisans Kondwi ak Paspò kliyan yo mete sou sit la (sere pou toutan nan Administrasyon).',
          metricLabel: 'Pyès Sere',
          metricValue: `${idArchiveEntries.length}`,
          accentBg: 'bg-sky-50 border-sky-200',
          accentText: 'text-[#0B2241]',
          icon: <FolderOpen className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'receipt_archive',
          title: '🧾 Baz Achiv Biwo (Foto Resi)',
          description:
            'Achiv foto resi MonCash ak Natcash kliyan yo voye ak kòd tranzaksyon yo (pa janm efase).',
          metricLabel: 'Foto Resi',
          metricValue: `${officeReceiptArchive.length}`,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <FileImage className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'dossier_backup',
          title: '🗄️ Achiv & Sòvgad Dosye Biwo',
          description:
            'Tout dosye fizik ak dijital Kesye Biwo & Anketè Teren yo ak ekspòtasyon Excel/CSV.',
          metricLabel: 'Dosye Sòvgade',
          metricValue: `${officeDossierBackups.length}`,
          accentBg: 'bg-sky-50 border-sky-200',
          accentText: 'text-[#0B2241]',
          icon: <FileArchive className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'agents',
          title: 'Dosye & Kontra Anplwaye yo',
          description: 'Anrejistre ajan Kesye / Anketè Teren, siprime & bloke aksè oswa re-aktive yo.',
          metricLabel: 'Anplwaye',
          metricValue: `${authorizedAgents.filter((a) => a.active).length}`,
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-[#0B2241]',
          icon: <Briefcase className="w-5 h-5 text-[#f39c12]" />,
        },
        {
          id: 'agent_journal',
          title: '📋 Journal & Swivi Ajan yo (KESYE-01 / ANKETE-01)',
          description:
            'Swiv tout operasyon kesye yo (KESYE-01) ak rapò ankèt teren yo (ANKETE-01) avèk foto kay/biznis an dirèk.',
          metricLabel: 'Rapò Teren',
          metricValue: `${loanApplications.filter((a) => Boolean(a.fieldSupervisionAtLabel || a.fieldHousePhotoUrl || a.fieldBusinessPhotoUrl)).length}`,
          alertCount: loanApplications.filter(
            (a) => resolveLoanWorkflowStage(a) === 'verifikasyon_administrasyon'
          ).length,
          accentBg: 'bg-indigo-50 border-indigo-200',
          accentText: 'text-indigo-800',
          icon: <ClipboardCheck className="w-5 h-5 text-indigo-700" />,
        },
        {
          id: 'scalable',
          title: 'Rechèch 1M+ & Pajinasyon Sèvè',
          description: 'Chèche pa telefòn oswa kòd FMK-... nan tout baz done a (20–50 dosye/paj).',
          metricLabel: '3 Kès Atomik',
          metricValue: `${formatGoud(caissesCounters.caissePreTotalGoud + caissesCounters.caisseAsiransTotalGoud + caissesCounters.caisseEpayTournoiTotalGoud)} G`,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <Database className="w-5 h-5 text-[#137A4B]" />,
        },
      ],
    },
    {
      key: 'programs',
      code: 'Kategori 2',
      title: 'Epay, Fidelite, Asirans & Konkou',
      subtitle: 'Pwogram finansye, pwoteksyon Ti Machann, pwen prim ak konkou ofisyèl.',
      services: [
        {
          id: 'savings',
          title: 'Epay Bloke 10%',
          description: 'Jere rezèvasyon epay bloke, dat liberasyon ak enterè anyèl kliyan yo.',
          metricLabel: 'Rezèvasyon',
          metricValue: `${blockedSavings.length}`,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <PiggyBank className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'debit_cards',
          title: '💳 Rejis Kat Debi Kliyan yo',
          description:
            'Kondisyon aktivasyon: premye depo minimòm 500.00 Goud (100 Dola Ayisyen). Jere kat 16 chif, bloke oswa efase.',
          metricLabel: 'Kat Debi',
          metricValue: `${debitCards.length}`,
          alertCount: debitCards.filter((c) => c.status === 'Bloke').length,
          accentBg: 'bg-[#0b3c5d]/5 border-[#0b3c5d]/20',
          accentText: 'text-[#0b3c5d]',
          icon: <CreditCard className="w-5 h-5 text-[#0b3c5d]" />,
        },
        {
          id: 'partners',
          title: '🏪 Patnè Biznis (Boutik & Makèt)',
          description:
            'Gade tout Kont Patnè Biznis ajan yo ouvri, balans pou touche yo, peye kach, sispann, oswa efase kont patnè ki pa fyab yo.',
          metricLabel: 'Patnè',
          metricValue: `${mergedPartners.length}`,
          alertCount: partnerDirectory.filter((d) => Number(d.balanceGoud || 0) > 0).length,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <Store className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'loyalty',
          title: 'Fidelite & Pwen (30 Pwen)',
          description: 'Valide operasyon fidelite, dedwi pwen epi debloke prim 5,000 Goud la.',
          metricLabel: 'Pwofil',
          metricValue: `${loyaltyProfiles.length}`,
          alertCount: pendingLoyaltyOps.length,
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-amber-800',
          icon: <Award className="w-5 h-5 text-amber-600" />,
        },
        {
          id: 'insurance',
          title: 'Kès Asirans Ti Machann',
          description: 'Trete deklarasyon sinis, ankèt teren ak pwolongasyon jou poz kredi.',
          metricLabel: 'Reklamasyon',
          metricValue: `${insuranceClaims.length}`,
          accentBg: 'bg-sky-50 border-sky-200',
          accentText: 'text-sky-800',
          icon: <Shield className="w-5 h-5 text-sky-700" />,
        },
        {
          id: 'tournament',
          title: 'Tournoi du Savoir',
          description: 'Kontwole enskripsyon patisipan yo (400 plas) epi jenere tikè konkou.',
          metricLabel: 'Patisipan',
          metricValue: `${tournamentRegistrations.length} / 400`,
          accentBg: 'bg-indigo-50 border-indigo-200',
          accentText: 'text-indigo-800',
          icon: <Trophy className="w-5 h-5 text-indigo-700" />,
        },
        {
          id: 'jen_yo_anvan',
          title: '🌟 JÈN YO ANVAN (20 Plas · Bonus 1,000 G)',
          description:
            'Swiv 20 jèn ki nan pwogram Ti Kanè Sabotay la (> 2,000.00 Goud) epi remèt bonus 1,000.00 Goud la.',
          metricLabel: 'Jèn Enskri',
          metricValue: `${Math.max(jenYoAnvanEntries.length, jenYoAnvanCount)} / 20`,
          alertCount: jenYoAnvanEntries.filter((entry) => {
            if (entry.bonusStatus === 'Bonus Remèt') return false;
            const liveKanne =
              kanneList.find((k) => k.id === entry.kanneId) ||
              kanneList.find((k) => k.userId === entry.userId && k.status !== 'Retire') ||
              kanneList.find((k) => k.userId === entry.userId);
            const bal = liveKanne ? Number(liveKanne.currentBalance || 0) : Number(entry.kanneBalanceSnapshot || 0);
            return bal > 2000;
          }).length,
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-[#0B2241]',
          icon: <Sparkles className="w-5 h-5 text-amber-600" />,
        },
        {
          id: 'sol_fotres',
          title: '🤝 Kontwòl & Disiplin Sòl Fòtres',
          description:
            'Siveye tout manm Sòl (100G rive 1,000G), detekte reta ≥ 2 jou an wouj epi siprime kliyan malonèt pou libere plas.',
          metricLabel: 'Manm Sòl',
          metricValue: `${solMemberships.length}`,
          alertCount: solMemberships.filter((m) => computeSolLateDays(m).isSeverelyLate).length,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <Users className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'game_gifts',
          title: '🏆 Sistèm Jackpot Fòtres (3 Nivo)',
          description:
            'Swiv tiraj otomatik Jackpot MAX (10,000 G), SILVER (5,000 G) ak BRONZE (2,000 G) epi valide pèman ganyan yo.',
          metricLabel: 'Ganyan',
          metricValue: `${jackpotWinners.length}`,
          alertCount: jackpotWinners.filter((w) => w.payoutStatus === 'Tann Pèman Biwo').length,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <Gift className="w-5 h-5 text-[#137A4B]" />,
        },
      ],
    },
    {
      key: 'finance-backup',
      code: 'Kategori 3',
      title: 'Kontwòl Finansye, Peman & Sovgad nan Nwaj',
      subtitle: 'Anrejistre peman, kontwole kesye pa tranch 8 èdtan ak sovgad otomatik nan nwaj la.',
      services: [
        {
          id: 'admin_wallet',
          title: '💼 Bous Administrasyon (Trezòri)',
          description:
            'Wè Kès Depo Kliyan, Kès Operasyon & Pwofi, Balans Reyèl Biwo 8h epi netwaye memwa navigatè a dirèkteman.',
          metricLabel: 'Balans Biwo 8h',
          metricValue: `${formatGoud(currentDynamicLedger.expectedOfficeBalance)} G`,
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-[#0B2241]',
          icon: <Wallet className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'audit',
          title: 'Kontwòl Jounalye, Resi 8h & Sòvgad Sekirize',
          description: 'Anrejistre antre lajan, jenere resi ofisyèl 8h ak sòvgad sekirize.',
          metricLabel: 'Jodi a',
          metricValue: `${formatGoud(dayPaymentsTotal)} G`,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <ClipboardCheck className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'cloud_backup',
          title: '☁️ Sovgad Otomatik nan Sistèm Biwo a',
          description:
            'Sovgad otomatik chak swa nan baz done sekirize biwo a (san okenn telechajman fichye CSV/JSON sou òdinatè a).',
          metricLabel: 'Sovgad Nwaj',
          metricValue: `${cloudBackups.length}`,
          accentBg: 'bg-sky-50 border-sky-200',
          accentText: 'text-[#0B2241]',
          icon: <Cloud className="w-5 h-5 text-[#0B2241]" />,
        },
      ],
    },
    {
      key: 'comms-ai',
      code: 'Kategori 4',
      title: 'Kominikasyon, Banyè & Asistan Fòtres',
      subtitle: 'Asistan dijital pou ajan, mesaj defilan anlè sit la, sipò, disiplin ak gwoup.',
      services: [
        {
          id: 'assistant',
          title: 'Asistan Dijital Ajan',
          description: 'Poze kesyon sou chif, enskripsyon, demann ak aktivite sit la an tan reyèl.',
          metricLabel: 'Statut',
          metricValue: 'Prè',
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-[#0B2241]',
          icon: <Bot className="w-5 h-5 text-[#0B2241]" />,
        },
        {
          id: 'market',
          title: 'Tablo Mache & To Dola',
          description: 'Modifye to dola jounen an, tandans machandiz ak Konsèy Bòs la pou kliyan yo.',
          metricLabel: 'Referans',
          metricValue: `${marketBulletinProp.usdReferenceRate.toFixed(2)} G`,
          accentBg: 'bg-emerald-50 border-emerald-200',
          accentText: 'text-[#137A4B]',
          icon: <TrendingUp className="w-5 h-5 text-[#137A4B]" />,
        },
        {
          id: 'testimonials',
          title: 'Temwayaj Kliyan (Akèy)',
          description: 'Ajoute, modifye, kache oswa afiche seksyon « Sa Ti Machann Nou Yo Di » la.',
          metricLabel: 'Afichaj',
          metricValue: testimonialsConfigProp.enabled
            ? `Aktif (${testimonialsConfigProp.items.length})`
            : 'Kache',
          accentBg: 'bg-amber-50 border-amber-200',
          accentText: 'text-[#B45309]',
          icon: <MessageSquareQuote className="w-5 h-5 text-[#B45309]" />,
        },
        {
          id: 'ticker',
          title: 'Mesaj Defilan Anlè Sit la',
          description: 'Modifye, kache oswa remèt mesaj avètisman wouj ki anlè tèt sit la.',
          metricLabel: 'Banyè',
          metricValue: tickerVisible ? 'Aktif' : 'Kache',
          accentBg: 'bg-red-50 border-red-200',
          accentText: 'text-red-700',
          icon: <Megaphone className="w-5 h-5 text-red-600" />,
        },
        {
          id: 'support',
          title: 'Mesaj Sipò Kliyan',
          description: 'Li epi reponn tout mesaj kliyan yo voye nan espas sèvis kliyan an.',
          metricLabel: 'Mesaj',
          metricValue: `${supportMessages.length}`,
          accentBg: 'bg-blue-50 border-blue-200',
          accentText: 'text-blue-700',
          icon: <Headphones className="w-5 h-5 text-blue-700" />,
        },
        {
          id: 'discipline',
          title: 'Mesaj Disiplin & Avètisman',
          description: 'Voye notifikasyon ofisyèl oswa avètisman reta dirèkteman bay kliyan.',
          metricLabel: 'Avètisman',
          metricValue: `${disciplineMessages.length}`,
          accentBg: 'bg-orange-50 border-orange-200',
          accentText: 'text-orange-700',
          icon: <AlertTriangle className="w-5 h-5 text-orange-600" />,
        },
        {
          id: 'group',
          title: 'Pataje Nouvèl Sou Gwoup',
          description: 'Pibliye anons, foto ak mesaj ofisyèl nan espas Gwoup Kliyan Fòtres la.',
          metricLabel: 'Piblikasyon',
          metricValue: `${groupPosts.length}`,
          accentBg: 'bg-slate-100 border-slate-200',
          accentText: 'text-[#0B2241]',
          icon: <MessageSquare className="w-5 h-5 text-[#0B2241]" />,
        },
      ],
    },
  ];

  const activeServiceMeta = adminCategories
    .flatMap((cat) => cat.services.map((svc) => ({ category: cat, service: svc })))
    .find((entry) => entry.service.id === subTab);

  const handleSetChristmasBanner = async (next: boolean) => {
    if (!onToggleChristmasBanner || togglingChristmasBanner) return;
    setTogglingChristmasBanner(true);
    try {
      await onToggleChristmasBanner(next);
      showToast(
        next
          ? '🎄 Dekorasyon Nwèl la aktive sou paj Akèy sit la!'
          : '✅ Dekorasyon Nwèl la efase — sit la retounen nan tèm nòmal li.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'publicMeta/christmasBanner');
    } finally {
      setTogglingChristmasBanner(false);
    }
  };

  const handleToggleChristmasBannerClick = async () => {
    await handleSetChristmasBanner(!christmasBannerEnabled);
  };

  const handleUpdateClientStatus = async (
    client: UserProfile,
    nextStatus: ClientStandingStatus
  ) => {
    try {
      const latestApp = loanApplications.find((a) => a.userId === client.uid);
      if (nextStatus === '🔴 Lis Nwa') {
        const remainingDebt = Math.max(
          0,
          Number(latestApp?.totalRepayment || client.totalLoanDisbursed || 0) -
            Number(client.totalPaymentsMade || 0)
        );
        await addClientToBlacklistAtomic({
          userId: client.uid,
          clientCode: client.clientCode,
          fullName: client.displayName || latestApp?.fullName || 'Kliyan',
          idNumber: latestApp?.idNumber || 'PA-DISPONIB',
          phone: client.phone || latestApp?.phone || '',
          debtAmountGoud: remainingDebt,
          reason: 'Mete sou Lis Nwa manyèlman pa Administrasyon Fòtres.',
          source: 'manyel_ajan',
          addedByName: user?.displayName || user?.email || 'Administrasyon Fòtres',
          addedByCode: activeAgentContract?.agentCode || 'ADMIN',
        });
      } else {
        if (client.clientStatus === '🔴 Lis Nwa') {
          await unblockUserFromBlacklistByUid({
            userId: client.uid,
            resolvedByName: user?.displayName || user?.email || 'Administrasyon Fòtres',
          });
        }
        await updateDoc(doc(db, 'users', client.uid), {
          clientStatus: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      invalidateScalabilityCache('users');
      setScalableRefreshSignal((s) => s + 1);
      showToast(`Estati ${client.displayName} mete ajou: ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${client.uid}`);
    }
  };

  const renderLoanCard = (app: LoanApplication) => {
    const idStat = app.idVerificationStatus || 'Tann Verifikasyon';
    const appCooldown = getLoanTestCooldown([app], app.userId);
    return (
      <div key={app.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15] mr-2">
              {app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'}
            </span>
            <span className="text-sm font-extrabold text-[#0B2241]">{app.fullName}</span>
            <span className="text-[11px] font-mono-tabular font-bold text-[#137A4B] ml-2">
              {app.clientCode || generateClientCode(app.userId)}
            </span>
            <span className="text-xs text-slate-500 ml-2">· {app.phone} · {app.zone}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                idStat === 'Bon'
                  ? 'bg-emerald-50 text-[#137A4B] border border-[#2ecc71]/60'
                  : idStat === 'Espire'
                    ? 'bg-red-50 text-red-700 border border-red-300'
                    : idStat === 'Pa Klè' || idStat === 'Pa Valid'
                      ? 'bg-orange-50 text-orange-800 border border-orange-300'
                      : 'bg-slate-100 text-slate-600'
              }`}
            >
              {idStat === 'Bon'
                ? '✅ PYÈS LA BON'
                : idStat === 'Espire'
                  ? '❌ PYÈS LA EKSPIRE'
                  : idStat === 'Pa Klè' || idStat === 'Pa Valid'
                    ? '⚠️ PYÈS LA MAL PARÈT'
                    : '⏳ Tann Verifikasyon'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                app.status === 'Apwouve' || app.status === '🎉 Kalifye pou Prè'
                  ? 'bg-emerald-100 text-[#137A4B]'
                  : app.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
                    ? 'bg-orange-100 text-orange-800 border border-orange-300'
                    : app.status === 'Pa Kalifye'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-800'
              }`}
            >
              {app.status}
            </span>
          </div>
        </div>

        {app.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)' && appCooldown.isBlocked && (
          <div className="p-2.5 rounded-xl bg-orange-50 border border-orange-300 text-xs text-orange-950 font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-orange-600 shrink-0" />
            <span>
              Kliyan sa a bloke otomatikman pou 15 jou · Rete{' '}
              <strong>{appCooldown.remainingDays} jou ankò</strong> (ouvèti:{' '}
              {appCooldown.unlockDateLabel}).
            </span>
          </div>
        )}

        <div className="grid sm:grid-cols-4 gap-2 text-xs text-slate-700">
          <div><strong>Komès:</strong> {app.businessType}</div>
          <div><strong>Montan:</strong> {formatGoud(app.amount)} G ({app.months} mwa)</div>
          <div><strong>Vèsman/m:</strong> {formatGoud(app.monthlyPayment)} G</div>
          <div><strong>{app.paymentMethod}:</strong> {app.transactionCode}</div>
        </div>

        <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5">
          <span>
            <strong>Adrès:</strong> {app.address} · <strong>{app.idType}:</strong>{' '}
            {app.idNumber || 'N/A'}
            {app.idExpiryDate ? ` · Ekspirasyon: ${app.idExpiryDate}` : ''}
          </span>
          {(() => {
            const key = buildRegisteredIdKey(app.idType, app.idNumber);
            const dupCount = key ? duplicateIdCounts.get(key) || 0 : 0;
            if (dupCount <= 1) return null;
            return (
              <span className="px-2 py-0.5 rounded-lg bg-red-100 border border-red-300 text-red-800 font-extrabold text-[10px]">
                ⚠️ Pyès Enskri {dupCount} Fwa nan Sistèm nan
              </span>
            );
          })()}
        </p>
        {app.projectDetails && (
          <p className="text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200">
            {app.projectDetails}
          </p>
        )}

        {(app.idPhotoPreview || app.selfiePhotoPreview || app.receiptPhotoPreview) && (
          <div className="flex flex-wrap gap-3 items-start">
            {app.idPhotoPreview && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-500">Kat ID</p>
                <img
                  src={app.idPhotoPreview}
                  alt="Pyès Idantite"
                  className="h-24 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              </div>
            )}
            {app.selfiePhotoPreview && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-500">Selfie Kliyan</p>
                <img
                  src={app.selfiePhotoPreview}
                  alt="Selfie Kliyan"
                  className="h-24 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              </div>
            )}
            {app.receiptPhotoPreview && (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-slate-500">Resi 157.50G</p>
                <img
                  src={app.receiptPhotoPreview}
                  alt="Resi 157.50G"
                  className="h-24 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              </div>
            )}
          </div>
        )}

        {(app.faceMatchSummary || app.guarantorName || app.clientSignatureDataUrl) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {app.faceMatchSummary && (
              <span
                className={`px-2 py-0.5 rounded-lg font-extrabold border ${
                  app.faceVerified
                    ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {app.faceVerified ? '✅ Figi Konfime pa Sistèm Kontwòl' : '🚨 Figi Pa Koresponn'}
              </span>
            )}
            {app.guarantorName && (
              <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 font-semibold text-[#0B2241]">
                Garan: {app.guarantorName} ({app.guarantorPhone || 'N/A'})
              </span>
            )}
            {app.clientSignatureDataUrl && (
              <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 font-semibold text-[#137A4B]">
                ✍️ Siyati Kliyan + Garan Sove
              </span>
            )}
          </div>
        )}

        {/* Selektè Rezilta Tès Evalyasyon nan Biwo a */}
        {(() => {
          const wfStage = resolveLoanWorkflowStage(app);
          const wfLabel =
            wfStage === 'sipevizyon_ankete_teren'
              ? '🔍 Etap 2: Tann Sipèvizyon Anketè Teren'
              : wfStage === 'verifikasyon_administrasyon'
                ? '🏛️ Etap 3: Tann Verifikasyon Administrasyon'
                : wfStage === 'pre_apwouve_pou_retire'
                  ? `💵 Dat Retrè Fikse: ${app.disbursementDate || 'Konfime'}${app.disbursementTime ? ` à ${app.disbursementTime}` : ''}`
                  : null;
          if (!wfLabel) return null;
          return (
            <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-[#0B2241]">{wfLabel}</span>
              <button
                type="button"
                onClick={() => setSubTab('workflow')}
                className="px-3 py-1 rounded-lg bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-[11px] font-extrabold whitespace-nowrap"
              >
                🗺️ Trete nan Tablodbò Teren / Admin →
              </button>
            </div>
          );
        })()}
        <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0b3c5d]">
              📋 Tès Evalyasyon Otomatik &amp; Biwo :
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {typeof app.testScore === 'number' && (() => {
                const totalQ = app.testTotalQuestions || 20;
                const pct = Math.round((app.testScore / totalQ) * 100);
                return (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${
                      app.testCheated
                        ? 'bg-red-100 text-red-700 border-red-300'
                        : pct >= 90
                          ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                          : 'bg-orange-50 text-orange-800 border-orange-200'
                    }`}
                  >
                    {app.testCheated
                      ? `🚫 Trichri (${app.testScore}/${totalQ} · ${pct}%)`
                      : `📝 Nòt: ${app.testScore}/${totalQ} - ${pct}%`}
                  </span>
                );
              })()}
              {app.status === 'Ankou' && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold">
                  {getLoanEvaluationUnlockInfo(app).isUnlocked
                    ? '🔓 Tès Otomatik Debloke'
                    : `🔒 Ret ${getLoanEvaluationUnlockInfo(app).remainingDays}j / 30j`}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {app.status === 'Ankou' && (
              <button
                type="button"
                onClick={() => void handleSimulateThirtyDays(app)}
                className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <span>⚡ Simile 30 Jou Pase</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleUpdateLoanStatus(app, '🎉 Kalifye pou Prè')}
              className="h-9 px-3.5 rounded-xl bg-[#2ecc71] hover:bg-[#27ae60] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <span>✅ Pase Tès la (Kalifye pou Prè)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleUpdateLoanStatus(app, '⏳ Pa Pase Tès la (Bloke 15 Jou)')
              }
              className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <span>⏳ Pa Pase Tès la (Bloke 15 Jou)</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={adminNotes[app.id] ?? app.adminNote ?? ''}
            onChange={(e) => setAdminNotes((prev) => ({ ...prev, [app.id]: e.target.value }))}
            placeholder="Nòt administrasyon (opsyonèl)..."
            className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
          />
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setInspectedRecord({ kind: 'loan', data: app })}
              className="h-10 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#0B2241] text-xs font-bold flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Gade Enfòmasyon</span>
            </button>
            <button
              type="button"
              onClick={() => void handleUpdateLoanStatus(app, 'Apwouve')}
              className="h-10 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Apwouve Debousman</span>
            </button>
            <button
              type="button"
              onClick={() => void handleUpdateLoanStatus(app, 'Pa Kalifye')}
              className="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Pa Kalifye</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setRecordToDelete({
                  kind: 'loan',
                  id: app.id,
                  label: `${app.fullName} (${app.type === 'business_idea' ? 'Ide Biznis' : 'Prè'})`,
                })
              }
              className="h-10 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Efase Fich</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-3xl border border-red-200 p-8 text-left space-y-3">
        <Shield className="w-10 h-10 text-red-600" />
        <h2 className="text-lg font-extrabold text-[#0B2241]">Aksè Rezève Pou Administrasyon</h2>
        <p className="text-xs text-slate-600">
          Se sèlman kont administratè verifye Fòtres Mikro Kredi S.A. ki gen otorizasyon pou
          louvri espas sa a.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0B2241] text-white rounded-3xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5">
          <img
            src={OFFICIAL_LOGO}
            alt="Logo Fòtres"
            className="w-12 h-12 rounded-2xl object-contain bg-white p-1 shrink-0"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#FACC15]">
              Direksyon Jeneral · Aksè Otorize
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Espas Administrasyon Fòtres Mikro Kredi
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <HaitiHeaderClock />
          <button
            type="button"
            onClick={() => setSubTab('admin_wallet')}
            className={`h-11 px-4 rounded-xl text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors shadow ${
              subTab === 'admin_wallet'
                ? 'bg-[#FACC15] text-[#0B2241]'
                : 'bg-white text-[#0B2241] hover:bg-amber-100'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span>Bous Administrasyon</span>
          </button>
          {onOpenGuichet && (
            <button
              type="button"
              onClick={onOpenGuichet}
              className="h-11 px-4 rounded-xl bg-[#10b981] hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors shadow"
            >
              <Monitor className="w-4 h-4 shrink-0" />
              <span>Gichè Ajan Biwo (Tretman Dosye)</span>
            </button>
          )}
          {onOpenCashier && (
            <button
              type="button"
              onClick={onOpenCashier}
              className="h-11 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Store className="w-4 h-4 shrink-0" />
              <span>Kesye Patnè</span>
            </button>
          )}
          <button
            type="button"
            disabled={togglingChristmasBanner}
            onClick={() => void handleToggleChristmasBannerClick()}
            className={`h-11 px-4 rounded-xl text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors border shadow ${
              christmasBannerEnabled
                ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white border-[#D4AF37]/80'
                : 'bg-[#065F46] hover:bg-[#047857] text-[#FDE68A] border-[#D4AF37]/60'
            } disabled:opacity-60`}
          >
            <span>🎄 Aktive / Kache Afich Nwèl la</span>
            <span className="px-2 py-0.5 rounded-md bg-black/25 text-[10px] font-black text-[#FACC15]">
              {togglingChristmasBanner ? '...' : christmasBannerEnabled ? 'Aktif' : 'Kache'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setAdminAssistantDrawerOpen(true)}
            className="h-11 px-4 rounded-xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span>Asistan Dijital Ajan</span>
          </button>
        </div>
      </div>

      {statusFeedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#137A4B] flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {/* Jesyon Tèm & Dekorasyon Sezon (Always accessible in Admin) */}
      <section className="rounded-2xl border-2 border-[#D4AF37]/60 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3 text-left no-print">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B45309]">
            Jesyon Tèm &amp; Dekorasyon Sezon (Mwa Desanm)
          </p>
          <h2 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
            🎄 Dekorasyon Nwèl sou Paj Akèy la (Tonton Nwèl, Kado &amp; Sapin Limyè)
          </h2>
          <p className="text-xs text-slate-600">
            Estati kounye a :{' '}
            <strong className={christmasBannerEnabled ? 'text-[#137A4B]' : 'text-slate-700'}>
              {christmasBannerEnabled ? 'Aktif (Dekorasyon Nwèl Vizib)' : 'Tèm Nòmal (Dekorasyon Efase)'}
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingChristmasBanner || !christmasBannerEnabled}
            onClick={() => void handleSetChristmasBanner(false)}
            className="h-10 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold transition-colors"
          >
            Efase Dekorasyon Nwèl la (Retounen nan Tèm Nòmal)
          </button>
          <button
            type="button"
            disabled={togglingChristmasBanner || christmasBannerEnabled}
            onClick={() => void handleSetChristmasBanner(true)}
            className="h-10 px-4 rounded-xl bg-[#064E3B] hover:bg-[#047857] disabled:opacity-50 text-[#FDE68A] border border-[#D4AF37]/70 text-xs font-extrabold transition-colors"
          >
            Aktive Dekorasyon Nwèl
          </button>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 no-print">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-500">Kliyan / Manm Sit la</p>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
            {Math.max(clientUsers.length, caissesCounters.totalClientsCount).toLocaleString('en-US')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Fennèt aktyèl: {clientUsers.length} · Ekskli admin
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-500">Kantite Enskripsyon Sit la</p>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
            {(loanApplications.length + tournamentRegistrations.length).toLocaleString('en-US')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Jodi a: {dayMetrics.registrationsCount} · Prè + Tournoi
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-500">Kantite Pèman Fèt (MonCash/Natcash)</p>
          <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums">
            {(
              loanApplications.filter(
                (a) =>
                  Boolean(a.transactionCode?.trim()) &&
                  (a.paymentMethod === 'MonCash' || a.paymentMethod === 'Natcash')
              ).length +
              tournamentRegistrations.filter(
                (t) =>
                  Boolean(t.transactionCode?.trim()) &&
                  (t.paymentMethod === 'MonCash' || t.paymentMethod === 'Natcash')
              ).length +
              loanPayments.filter((p) => p.method === 'MonCash' || p.method === 'Natcash').length
            ).toLocaleString('en-US')}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Kantite sèlman · San balans kont
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-500">Demann Ankou</p>
          <p className="text-2xl font-extrabold text-amber-600 tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold text-slate-500">Prè Apwouve</p>
          <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums">
            {Math.max(approvedCount, caissesCounters.approvedLoansCount).toLocaleString('en-US')}
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-[#0B2241] text-white rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-slate-300">Tournoi du Savoir</p>
          <p className="text-xl font-extrabold text-[#FACC15] tabular-nums">
            {Math.max(tournamentRegistrations.length, tournamentCount)} / 400
          </p>
          <p className="text-[10px] text-slate-300 mt-0.5">
            Lajan Biwo Jodi a: {formatGoud(dayPaymentsTotal)} G
          </p>
        </div>
      </div>

      {/* Classified Admin Navigation & Breadcrumb */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('overview')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'overview'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-slate-50 text-[#0B2241] border-slate-200 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>Klasman Tout Sèvis (4 Kategori)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('admin_wallet')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'admin_wallet'
                  ? 'bg-[#FACC15] text-[#0B2241] border-[#FACC15]'
                  : 'bg-amber-50 text-[#0B2241] border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>💼 Bous Administrasyon</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('scalable')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'scalable'
                  ? 'bg-[#137A4B] text-white border-[#137A4B]'
                  : 'bg-emerald-50 text-[#137A4B] border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>Rechèch Rapid &amp; Pajinasyon (1M+)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('all')}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                subTab === 'all'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Tout Sèvis Ansanm
            </button>
            <button
              type="button"
              onClick={() => setSubTab('partners')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'partners'
                  ? 'bg-[#dc2626] text-white border-[#dc2626]'
                  : 'bg-red-50 text-[#dc2626] border-red-200 hover:bg-red-100'
              }`}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Patnè Biznis &amp; Efase ({mergedPartners.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('agent_journal')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'agent_journal'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                📋 Journal &amp; Swivi Ajan yo (KESYE-01 / ANKETE-01)
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('workflow')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'workflow'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                🗺️ Suivi Prè (
                {
                  loanApplications.filter((a) => {
                    const st = resolveLoanWorkflowStage(a);
                    return (
                      st === 'sipevizyon_ankete_teren' || st === 'verifikasyon_administrasyon'
                    );
                  }).length
                }
                )
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('repayment_calendar')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'repayment_calendar'
                  ? 'bg-[#137A4B] text-white border-[#137A4B]'
                  : 'bg-emerald-50 text-[#137A4B] border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                📅 Suivi Kalandriye &amp; Alèt Peman (
                {loanTopUpRequests.filter((r) => r.status === 'Ankou').length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('blacklist')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'blacklist'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
              <span>
                🚫 Lis Nwa &amp; Randevou (
                {blacklistEntries.filter((e) => e.status === 'Aktif').length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('dossier_backup')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'dossier_backup'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-sky-50 text-[#0B2241] border-sky-200 hover:bg-sky-100'
              }`}
            >
              <FileArchive className="w-3.5 h-3.5 shrink-0" />
              <span>🗄️ Dosye Biwo ({officeDossierBackups.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('game_gifts')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition-colors ${
                subTab === 'game_gifts'
                  ? 'bg-[#137A4B] text-white border-[#137A4B]'
                  : 'bg-emerald-50 text-[#137A4B] border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>
                Jackpot Fòtres (
                {jackpotWinners.filter((w) => w.payoutStatus === 'Tann Pèman Biwo').length})
              </span>
            </button>
          </div>

          {onPreviewEvaluationTest && (
            <button
              type="button"
              onClick={onPreviewEvaluationTest}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[#137A4B]" />
              <span>Teste Tès Evalyasyon an</span>
            </button>
          )}
        </div>

        {/* Grouped quick-jump bar by category */}
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4 pt-1 border-t border-slate-100">
          {adminCategories.map((cat) => (
            <div key={cat.key} className="rounded-2xl bg-slate-50/80 border border-slate-200 p-2.5 space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 px-1">
                {cat.code} · {cat.title}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {cat.services.map((svc) => {
                  const isActive = subTab === svc.id;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSubTab(svc.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0B2241]/40 hover:text-[#0B2241]'
                      }`}
                    >
                      <span>{svc.title}</span>
                      <span
                        className={`text-[10px] font-extrabold tabular-nums ${
                          isActive ? 'text-[#FACC15]' : 'text-slate-500'
                        }`}
                      >
                        ({svc.metricValue})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {activeServiceMeta && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-400">{activeServiceMeta.category.code}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-extrabold text-[#0B2241]">{activeServiceMeta.service.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setSubTab('overview')}
              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0B2241] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retounen nan Klasman an</span>
            </button>
          </div>
        )}
      </div>

      {/* Tablo Global Tout Ajan ki Anrejistre & Prezans An Dirèk (Admin-Only Top Panel) */}
      {(subTab === 'overview' || subTab === 'all' || subTab === 'agents') && (() => {
        type GlobalAgentRow = {
          key: string;
          agentCode: string;
          fullName: string;
          email: string;
          emailNormalized: string;
          zone: string;
          role: AuthorizedAgentRole;
          statusKind: 'online' | 'offline' | 'blocked';
          connectedAtLabel: string;
          lastSeenLabel: string;
          authorizedAgent?: AuthorizedAgent;
          blockedRecord?: BlockedAgentRecord;
        };

        const rowsByEmail = new Map<string, GlobalAgentRow>();

        const findBestPresence = (ag: AuthorizedAgent): AgentPresenceRecord | null => {
          const agEmail = (ag.emailNormalized || ag.email || '').trim().toLowerCase();
          const agCode = (ag.agentCode || '').trim().toUpperCase();
          const matches = agentPresences.filter((p) => {
            if (p.authorizedAgentDocId && p.authorizedAgentDocId === ag.id) return true;
            if (agEmail && (p.emailNormalized || '').trim().toLowerCase() === agEmail) return true;
            if (agCode && (p.agentCode || '').trim().toUpperCase() === agCode) return true;
            return false;
          });
          if (matches.length === 0) return null;
          return matches.slice().sort((a, b) => Number(b.lastSeenMs || 0) - Number(a.lastSeenMs || 0))[0];
        };

        for (const ag of authorizedAgents) {
          if (isLegacyDefaultAjan2026({ agentCode: ag.agentCode }) || isTestWitzerAgentName(ag.fullName)) {
            continue;
          }
          const emailNorm = (ag.emailNormalized || ag.email || '').trim().toLowerCase();
          const matchingBlk = blockedAgents.find(
            (b) =>
              b.active &&
              ((emailNorm && (b.emailNormalized || b.email || '').trim().toLowerCase() === emailNorm) ||
                (b.agentCode || '').trim().toUpperCase() === (ag.agentCode || '').trim().toUpperCase())
          );
          const isBlocked = Boolean(matchingBlk) || !ag.active;
          const presence = !isBlocked ? findBestPresence(ag) : null;
          const isLiveOnline = Boolean(
            !isBlocked &&
              presence &&
              presence.online &&
              presenceNowMs - Number(presence.lastSeenMs || 0) <= 75000
          );
          const statusKind: GlobalAgentRow['statusKind'] = isBlocked
            ? 'blocked'
            : isLiveOnline
              ? 'online'
              : 'offline';

          rowsByEmail.set(emailNorm || ag.id, {
            key: `auth_${ag.id}`,
            agentCode: ag.agentCode,
            fullName: ag.fullName,
            email: ag.email,
            emailNormalized: emailNorm,
            zone: ag.zone,
            role: ag.role || 'Toulede',
            statusKind,
            connectedAtLabel: presence?.connectedAtLabel || '',
            lastSeenLabel: presence?.lastSeenLabel || matchingBlk?.blockedAtLabel || '',
            authorizedAgent: ag,
            blockedRecord: matchingBlk,
          });
        }

        for (const blk of blockedAgents) {
          if (isLegacyDefaultAjan2026({ agentCode: blk.agentCode }) || isTestWitzerAgentName(blk.fullName)) {
            continue;
          }
          const emailNorm = (blk.emailNormalized || blk.email || '').trim().toLowerCase();
          if (rowsByEmail.has(emailNorm)) continue;
          rowsByEmail.set(emailNorm || blk.id, {
            key: `blk_${blk.id}`,
            agentCode: blk.agentCode,
            fullName: blk.fullName,
            email: blk.email,
            emailNormalized: emailNorm,
            zone: blk.zone,
            role: blk.role || 'Toulede',
            statusKind: 'blocked',
            connectedAtLabel: '',
            lastSeenLabel: blk.blockedAtLabel || '',
            blockedRecord: blk,
          });
        }

        const statusOrder: Record<GlobalAgentRow['statusKind'], number> = {
          online: 0,
          offline: 1,
          blocked: 2,
        };
        const globalRows = Array.from(rowsByEmail.values()).sort(
          (a, b) =>
            statusOrder[a.statusKind] - statusOrder[b.statusKind] ||
            a.agentCode.localeCompare(b.agentCode)
        );

        const onlineCount = globalRows.filter((r) => r.statusKind === 'online').length;
        const offlineCount = globalRows.filter((r) => r.statusKind === 'offline').length;
        const blockedCount = globalRows.filter((r) => r.statusKind === 'blocked').length;

        return (
          <section
            aria-label="Tout Ajan ki Anrejistre & Ajan ki Konekte An Dirèk"
            className="bg-white rounded-3xl border-2 border-[#0B2241]/15 p-5 sm:p-6 shadow-xs space-y-4 text-left no-print"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left">
              <div className="space-y-1 text-left">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Kontwòl Direksyon Administrasyon · 100% An Dirèk
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  👥 Tout Ajan ki Anrejistre &amp; Ajan ki Konekte An Dirèk ({globalRows.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Wè nan yon sèl koutje tout ajan ki anrejistre yo (Kòd Ajan, Non Konplè entèn, Gmail, Biwo ak Wòl) ak prezans yo an dirèk nan Gichè Ajan an.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 text-left">
                {subTab !== 'agents' && (
                  <button
                    type="button"
                    onClick={() => setSubTab('agents')}
                    className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#13325b] text-[#FACC15] text-xs font-extrabold whitespace-nowrap"
                  >
                    ➕ Anrejistre / Jere Ajan
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-left">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left">
                <p className="text-[10px] font-bold uppercase text-slate-500">Total Anrejistre</p>
                <p className="text-lg font-extrabold text-[#0B2241] tabular-nums">{globalRows.length}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-left">
                <p className="text-[10px] font-bold uppercase text-[#137A4B]">🟢 Konekte Kounye a (En ligne)</p>
                <p className="text-lg font-extrabold text-[#137A4B] tabular-nums">{onlineCount}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left">
                <p className="text-[10px] font-bold uppercase text-slate-500">⚪ Dekonekte (Hors ligne)</p>
                <p className="text-lg font-extrabold text-slate-700 tabular-nums">{offlineCount}</p>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-left">
                <p className="text-[10px] font-bold uppercase text-[#dc2626]">🔴 Siprime / Bloke</p>
                <p className="text-lg font-extrabold text-[#dc2626] tabular-nums">{blockedCount}</p>
              </div>
            </div>

            {globalRows.length === 0 ? (
              <div className="p-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-600 text-left">
                Poko gen okenn ajan ki anrejistre nan sistèm nan. Klike sou « Anrejistre / Jere Ajan » pou w ajoute premye ajan w (egz: AJAN2008, KESYE-01, oswa ANKETE-01).
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 text-left">
                <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#0B2241] text-white text-left">
                      <th className="py-2.5 px-3 font-extrabold text-left">Estati An Dirèk</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Kòd Ajan</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Non Konplè (Entèn)</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Gmail</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Biwo Travay</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Wòl</th>
                      <th className="py-2.5 px-3 font-extrabold text-left">Aksyon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white text-left">
                    {globalRows.map((row) => {
                      const actionKey = row.authorizedAgent?.id || row.blockedRecord?.id || row.key;
                      return (
                        <tr
                          key={row.key}
                          className={
                            row.statusKind === 'blocked'
                              ? 'bg-red-50/40 hover:bg-red-50/70'
                              : row.statusKind === 'online'
                                ? 'bg-emerald-50/35 hover:bg-emerald-50/60'
                                : 'hover:bg-slate-50'
                          }
                        >
                          <td className="py-2.5 px-3 text-left align-top">
                            {row.statusKind === 'online' && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 border border-emerald-300 px-2.5 py-1 text-[11px] font-extrabold text-[#137A4B] whitespace-nowrap">
                                🟢 Konekte Kounye a (En ligne)
                              </span>
                            )}
                            {row.statusKind === 'offline' && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 whitespace-nowrap">
                                ⚪ Dekonekte (Hors ligne)
                              </span>
                            )}
                            {row.statusKind === 'blocked' && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-red-100 border border-red-300 px-2.5 py-1 text-[11px] font-extrabold text-[#dc2626] whitespace-nowrap">
                                🔴 Siprime / Bloke
                              </span>
                            )}
                            {row.statusKind === 'online' && row.connectedAtLabel && (
                              <p className="text-[10px] font-bold text-[#137A4B] mt-1 whitespace-nowrap">
                                🕒 Konekte : {row.connectedAtLabel}
                              </p>
                            )}
                            {row.lastSeenLabel && (
                              <p className="text-[10px] text-slate-500 mt-0.5 whitespace-nowrap">
                                Dènye aktivite : {row.lastSeenLabel}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-extrabold text-[#0B2241] whitespace-nowrap align-top">
                            {row.agentCode}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-[#0B2241] align-top">
                            {row.fullName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 align-top">
                            {row.email}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap align-top">
                            {row.zone}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap align-top">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-bold text-[#0B2241]">
                              {row.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap align-top text-left">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {row.statusKind === 'blocked' ? (
                                <button
                                  type="button"
                                  disabled={reactivatingBlockedId === actionKey}
                                  onClick={() => {
                                    setReactivatingBlockedId(actionKey);
                                    const task = row.blockedRecord
                                      ? reactivateBlockedAgentAtomic(row.blockedRecord).then((restored) => {
                                          showToast(`✅ Ajan ${restored.agentCode} (${restored.email}) re-aktive!`);
                                        })
                                      : row.authorizedAgent
                                        ? reactivateAgentInFirestore(row.authorizedAgent.id).then(() => {
                                            showToast(`✅ Ajan ${row.agentCode} re-aktive!`);
                                          })
                                        : Promise.resolve();
                                    void task
                                      .catch((err) =>
                                        showToast(err instanceof Error ? err.message : 'Erè pandan re-aktivasyon.')
                                      )
                                      .finally(() => setReactivatingBlockedId(null));
                                  }}
                                  className="h-8 px-3 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    {reactivatingBlockedId === actionKey ? 'Ap Re-aktive...' : 'Re-aktive'}
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={suppressingAgentKey === actionKey}
                                  onClick={() => {
                                    setSuppressingAgentKey(actionKey);
                                    void suppressAndBlockAgentAtomic({
                                      authorizedAgent: row.authorizedAgent,
                                      allAuthorizedAgents: authorizedAgents,
                                      allAgentContracts: agentContracts,
                                    })
                                      .then(() => {
                                        showToast(
                                          `🚫 Ajan ${row.agentCode} (${row.email}) siprime epi bloke nèt!`
                                        );
                                      })
                                      .catch((err) =>
                                        showToast(
                                          err instanceof Error ? err.message : 'Erè pandan sipresyon an.'
                                        )
                                      )
                                      .finally(() => setSuppressingAgentKey(null));
                                  }}
                                  className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  <Lock className="w-3 h-3" />
                                  <span>
                                    {suppressingAgentKey === actionKey
                                      ? 'Ap Bloke...'
                                      : 'Bloke Aksè'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={permanentDeletingBusy}
                                onClick={() =>
                                  setPermanentDeleteTarget({
                                    label: `${row.fullName} (${row.agentCode})`,
                                    email: row.email,
                                    agentCode: row.agentCode,
                                    authorizedAgent: row.authorizedAgent || null,
                                    blockedAgent: row.blockedRecord || null,
                                  })
                                }
                                className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Siprime Ajan Nèt</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })()}

      {/* Classified Directory View (Default Admin Landing) */}
      {subTab === 'overview' && (
        <div className="space-y-6 no-print">
          {(() => {
            const step2Count = loanApplications.filter(
              (a) => resolveLoanWorkflowStage(a) === 'sipevizyon_ankete_teren'
            ).length;
            const step3Count = loanApplications.filter(
              (a) => resolveLoanWorkflowStage(a) === 'verifikasyon_administrasyon'
            ).length;
            const step4Count = loanApplications.filter(
              (a) => resolveLoanWorkflowStage(a) === 'pre_apwouve_pou_retire'
            ).length;
            const totalPassed = step2Count + step3Count + step4Count;
            return (
              <div className="rounded-3xl bg-gradient-to-br from-[#0B2241] via-[#102d56] to-[#0b3c5d] text-white p-5 sm:p-6 shadow-md border border-[#FACC15]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FACC15]">
                    Etap 4 · Espas Jesyon Anketè Teren &amp; Administrasyon
                  </p>
                  <h2 className="text-lg sm:text-xl font-extrabold">
                    🗺️ Tablodbò Suivi Prè, Vizit Teren &amp; Dat Retrè Kòb
                  </h2>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Wè tout kliyan ki pase Tès Evalyasyon an ak nòt yo, valide{' '}
                    <strong>Sipèvizyon Anketè Teren</strong> an, epi fikse{' '}
                    <strong>Dat ak Lè egzak</strong> pou kliyan an vin pran kòb la nan biwo a.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-extrabold tabular-nums">
                    <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white">
                      🎓 Total Pase Tès: {totalPassed}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-300/30 text-sky-100">
                      🔍 Tann Anketè Teren: {step2Count}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/30 text-[#FACC15]">
                      🏛️ Tann Verif. Admin: {step3Count}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-300/40 text-emerald-100">
                      💵 Dat Retrè Fikse: {step4Count}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('workflow')}
                  className="h-12 px-5 rounded-2xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-lg transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" />
                  <span>Louvri Tablodbò Anketè Teren &amp; Administrasyon →</span>
                </button>
              </div>
            );
          })()}

          <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CreditCard className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-amber-950">
                <p className="font-extrabold">
                  Règ Aktivasyon Kat Debi Fòtres (500.00 Goud Depo Minimòm)
                </p>
                <p className="mt-0.5 leading-relaxed">{DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSubTab('debit_cards')}
                className="h-9 px-3 rounded-xl bg-[#0b3c5d] text-[#f39c12] text-xs font-extrabold whitespace-nowrap"
              >
                💳 Jere Kat Debi ({debitCards.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('partners')}
                className="h-9 px-3 rounded-xl bg-[#10b981] text-white text-xs font-extrabold whitespace-nowrap"
              >
                🏪 Patnè Biznis ({mergedPartners.length}) · Jere / Efase
              </button>
            </div>
          </div>

          {adminCategories.map((category) => (
            <section
              key={category.key}
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                    {category.code}
                  </p>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                    {category.title}
                  </h2>
                  <p className="text-xs text-slate-500">{category.subtitle}</p>
                </div>
                <span className="text-xs font-bold text-slate-500 tabular-nums shrink-0">
                  {category.services.length} sèvis klase
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {category.services.map((service) => (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => setSubTab(service.id)}
                    className="group text-left rounded-2xl border border-slate-200 hover:border-[#0B2241] bg-slate-50/60 hover:bg-white p-4 transition-all flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${service.accentBg}`}
                        >
                          {service.icon}
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {service.metricLabel}
                          </p>
                          <p className={`text-sm font-extrabold tabular-nums ${service.accentText}`}>
                            {service.metricValue}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-[#0B2241] group-hover:text-[#137A4B] transition-colors">
                          {service.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {service.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px] font-extrabold text-[#0B2241]">
                      <span>
                        {service.alertCount && service.alertCount > 0
                          ? `${service.alertCount} an atant`
                          : 'Ouvri sèvis la'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2241] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Direct Admin Wallet / Treasury View */}
      {subTab === 'admin_wallet' && (
        <div className="no-print">
          <AdminWalletPanel
            caissesCounters={caissesCounters}
            loanApplications={loanApplications}
            tournamentRegistrations={tournamentRegistrations}
            loanPayments={loanPayments}
            insuranceClaims={insuranceClaims}
            blockedSavings={blockedSavings}
            digitalReceipts={digitalReceipts}
            debitTransactions={debitTransactions}
            officeExpenses={officeExpenses}
            partnerBusinesses={partnerBusinesses}
            debitCards={debitCards}
            loanTopUpRequests={loanTopUpRequests}
            onOpenAdminSection={(target) => setSubTab(target)}
          />
        </div>
      )}

      {/* Server-Side Paginated Console + Atomic 3-Caisses View */}
      {(subTab === 'scalable' || subTab === 'all') && (
        <AdminScalableBrowser
          caissesCounters={caissesCounters}
          onInspectLoan={(app) => setInspectedRecord({ kind: 'loan', data: app })}
          onUpdateLoanStatus={handleUpdateLoanStatus}
          onSimulateThirtyDays={handleSimulateThirtyDays}
          onSelectClientForAction={(client, targetTab) => {
            if (targetTab === 'audit') setPayClientId(client.uid);
            if (targetTab === 'discipline') setDiscClientId(client.uid);
            if (targetTab === 'loyalty') setNewLoyaltyClientId(client.uid);
            setSubTab(targetTab);
          }}
          onInspectInsurance={(claim) => setInspectedRecord({ kind: 'insurance', data: claim })}
          onInspectTournament={(reg) => setInspectedRecord({ kind: 'tournament', data: reg })}
          onInspectIdPhoto={(entry) => setInspectedIdArchive(entry)}
          onToast={showToast}
          refreshSignal={scalableRefreshSignal}
        />
      )}

      {/* Inline Admin Digital Assistant Section (Visible in Assistant tab or Tout Espas la) */}
      {(subTab === 'assistant' || subTab === 'all') && (
        <section className="no-print">
          <AdminAssistantPanel siteSnapshot={adminSiteSnapshot} variant="inline" />
        </section>
      )}

      {/* 0. Sovgad Nwaj Sekirize (Sere Tout Travay la pou Kontinye Pita) */}
      {(subTab === 'all' || subTab === 'audit') && (
        <section className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5 text-blue-700" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  Sovgad Travay nan Nwaj Sekirize Biwo a
                </h2>
                <p className="text-xs text-slate-600">
                  Sere tout done Fòtres Mikro Kredi ak rapò jounen an nan dosye Sovgad Sekirize ou
                  pou w pa janm pèdi travay la epi pou w kontinye pita.
                </p>
              </div>
            </div>

            {!driveAccessToken ? (
              <button
                type="button"
                onClick={() => void handleConnectGoogleDrive()}
                disabled={driveBusy}
                className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 shadow-xs text-slate-800 text-xs font-bold flex items-center gap-2.5 transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {driveBusy ? 'Koneksyon ap fèt...' : 'Konekte Sovgad Nwaj Sekirize'}
                </span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#137A4B] text-xs font-extrabold flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Fotres Mikro Kredi - Sovgad</span>
                </span>
                <button
                  type="button"
                  onClick={() => void loadDriveWorkspace()}
                  disabled={driveBusy}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0B2241] flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
                  <span>Rafrechi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearDriveToken();
                    setDriveFiles([]);
                    setDriveFolderId(null);
                  }}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600"
                >
                  Dekonekte Sovgad Nwaj
                </button>
              </div>
            )}
          </div>

          {driveError && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center justify-between gap-2">
              <span>⚠️ {driveError}</span>
              <button
                type="button"
                onClick={() => setDriveError(null)}
                className="text-red-600 hover:text-red-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {driveAccessToken && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleSaveNewDriveBackup('json')}
                  disabled={driveBusy}
                  className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>Sove Tout Travay la nan Nwaj Sekirize (.JSON)</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveNewDriveBackup('txt')}
                  disabled={driveBusy}
                  className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold flex items-center gap-2 disabled:opacity-60"
                >
                  <FileText className="w-4 h-4" />
                  <span>Sove Rapò Kontwòl Jounen an (.TXT)</span>
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#0B2241]">
                  Fichye Sove nan Sovgad Sekirize Ou ({driveFiles.length})
                </p>
                {driveFiles.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    Poko gen fichye nan dosye &quot;Fotres Mikro Kredi - Sovgad&quot; la. Peze
                    bouton anlè a pou sere premye sovgad travay ou.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-extrabold text-[#0B2241] truncate" title={file.name}>
                            {file.name}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {file.modifiedTime
                              ? new Date(file.modifiedTime).toLocaleString()
                              : 'Sove kounye a'}
                            {file.size ? ` · ${(Number(file.size) / 1024).toFixed(1)} KB` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-[#0B2241] text-white font-bold flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Louvri</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setDriveFileToUpdate(file)}
                            disabled={driveBusy}
                            className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold"
                          >
                            Mete Ajou
                          </button>
                          <button
                            type="button"
                            onClick={() => setDriveFileToDelete(file)}
                            disabled={driveBusy}
                            className="px-2 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 font-bold flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Efase</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 🛡️ Verifikasyon Peman & Pwen Fidelite (Objektif 30 Pwen — Prim 5,000 Goud) */}
      {(subTab === 'all' || subTab === 'loyalty') && (
        <section className="bg-white rounded-3xl border-2 border-[#0b3c5d]/20 p-6 shadow-xs space-y-5 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  🛡️ Verifikasyon Peman &amp; Pwen Fidelite
                </h2>
                <p className="text-xs text-slate-600">
                  Okenn pwen pa bay otomatikman. Verifye kòb la rive anvan ou peze{' '}
                  <strong className="text-[#137A4B]">✅ Kòb la Rive — Valide &amp; Mete Pwen</strong>.
                </p>
              </div>
            </div>

            <div className="sm:w-64">
              <label className="block text-[11px] font-bold text-[#0b3c5d] mb-1">
                Non Ajan Verifikatè a
              </label>
              <input
                type="text"
                value={loyaltyAgentName}
                onChange={(e) => setLoyaltyAgentName(e.target.value)}
                placeholder="Ekri non ajan an..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-[#0b3c5d]"
              />
            </div>
          </div>

          {/* Loyalty KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-left">
            <div className="p-3 rounded-2xl bg-amber-50 border border-[#f39c12]/40">
              <p className="text-[11px] font-semibold text-amber-900">⏳ Ap tann Verifikasyon</p>
              <p className="text-lg font-extrabold text-[#f39c12] tabular-nums">
                {pendingLoyaltyOps.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-[#2ecc71]/40">
              <p className="text-[11px] font-semibold text-emerald-900">✅ Kòb Konfime</p>
              <p className="text-lg font-extrabold text-[#2ecc71] tabular-nums">
                {confirmedLoyaltyOps.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
              <p className="text-[11px] font-semibold text-red-900">❌ Rejte</p>
              <p className="text-lg font-extrabold text-red-600 tabular-nums">
                {rejectedLoyaltyOps.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-orange-50 border border-orange-200">
              <p className="text-[11px] font-semibold text-orange-900">↩️ Pwen Retire</p>
              <p className="text-lg font-extrabold text-orange-600 tabular-nums">
                {revertedLoyaltyOps.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#0b3c5d] text-white col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold text-slate-200">🎉 Kalifye 30+ Pwen</p>
              <p className="text-lg font-extrabold text-[#f39c12] tabular-nums">
                {qualifiedLoyaltyClients.length}
              </p>
            </div>
          </div>

          {/* Agent Quick Enqueue Form (Paid Loan / Tournament Finished / Demand 157.50G -> enters Pending Queue strictly) */}
          <form
            onSubmit={(e) => void handleAgentEnqueueLoyalty(e)}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <p className="text-xs font-extrabold text-[#0b3c5d]">
              + Ajoute yon Operasyon nan Fil Datant lan (eg: Kliyan fin peye prè nèt nan biwo oswa
              fini Tournoi du Savoir)
            </p>
            <div className="grid sm:grid-cols-5 gap-2.5 text-xs">
              <select
                value={newLoyaltyClientId}
                onChange={(e) => setNewLoyaltyClientId(e.target.value)}
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                {clientUsers.length === 0 ? (
                  <option value="">Poko gen kliyan</option>
                ) : (
                  clientUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName}
                    </option>
                  ))
                )}
              </select>

              <select
                value={newLoyaltyOpType}
                onChange={(e) => {
                  const t = e.target.value as LoyaltyOperationType;
                  setNewLoyaltyOpType(t);
                  if (t === 'demand_no_loan') setNewLoyaltyAmount('157.5');
                  else if (t === 'tournament_finished') setNewLoyaltyAmount('500');
                  else if (t === 'blocked_savings_finished') setNewLoyaltyAmount('50000');
                  else setNewLoyaltyAmount('5000');
                }}
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
              >
                <option value="paid_loan">Prè peye (Peye prè nèt)</option>
                <option value="demand_no_loan">Demann enskripsyon 157.50 Goud</option>
                <option value="tournament_finished">Tournoi du Savoir (Fini)</option>
                <option value="blocked_savings_finished">Epay Bloke Fini (1 - 12 Mwa)</option>
              </select>

              <select
                value={newLoyaltyMethod}
                onChange={(e) =>
                  setNewLoyaltyMethod(e.target.value as LoyaltyOperation['paymentMethod'])
                }
                className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                <option value="Biwo Solino">Biwo Solino</option>
                <option value="MonCash">MonCash</option>
                <option value="Natcash">Natcash</option>
              </select>

              <input
                type="text"
                value={newLoyaltyTxCode}
                onChange={(e) => setNewLoyaltyTxCode(e.target.value)}
                placeholder="Referans / N° Resi"
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white font-mono-tabular"
              />

              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={newLoyaltyAmount}
                  onChange={(e) => setNewLoyaltyAmount(e.target.value)}
                  className="w-24 h-10 px-2.5 rounded-xl border border-slate-200 bg-white tabular-nums font-bold"
                />
                <button
                  type="submit"
                  disabled={!newLoyaltyClientId || newLoyaltyBusy}
                  className="flex-1 h-10 px-3 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] disabled:bg-slate-400 text-[#f39c12] font-extrabold whitespace-nowrap"
                >
                  {newLoyaltyBusy ? '...' : '+ Fil Datant'}
                </button>
              </div>
            </div>
          </form>

          {/* 🛠️ Koreksyon Erè Ajan — Retire Pwen / Demann Kliyan */}
          <form
            onSubmit={(e) => void handleManualDeductPoints(e)}
            className="p-4 rounded-2xl bg-orange-50/70 border-2 border-orange-200 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-orange-700 shrink-0" />
                <p className="text-xs font-extrabold text-[#0b3c5d]">
                  🛠️ Retire Pwen / Koreksyon Erè Ajan (Si yon ajan te fè erè mete pwen sou yon kliyan)
                </p>
              </div>
              <span className="text-[11px] font-bold text-orange-800">
                Tout retrè anrejistre ak non ajan an
              </span>
            </div>

            <div className="grid sm:grid-cols-12 gap-2.5 text-xs items-end">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-[#0b3c5d] mb-1">
                  Chwazi Kliyan an
                </label>
                <select
                  value={deductClientId}
                  onChange={(e) => setDeductClientId(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-orange-200 bg-white font-semibold"
                >
                  {activeLoyaltyProfiles.length === 0 ? (
                    <option value="">Poko gen kazye kliyan</option>
                  ) : (
                    activeLoyaltyProfiles.map((lp) => (
                      <option key={lp.userId} value={lp.userId}>
                        {lp.displayName} ({lp.points} Pwen · {lp.demandsAccumulated}/7 Demann)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#0b3c5d] mb-1">
                  Pwen pou Retire
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={deductPointsCount}
                    onChange={(e) => setDeductPointsCount(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-xl border border-orange-200 bg-white tabular-nums font-bold text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setDeductPointsCount('1')}
                    className="px-2 h-10 rounded-xl bg-white border border-orange-200 hover:bg-orange-100 font-extrabold text-orange-800"
                    title="Mete 1 Pwen"
                  >
                    -1
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#0b3c5d] mb-1">
                  Demann pou Retire
                </label>
                <input
                  type="number"
                  min={0}
                  max={7}
                  value={deductDemandsCount}
                  onChange={(e) => setDeductDemandsCount(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-orange-200 bg-white tabular-nums font-bold text-left"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#0b3c5d] mb-1">
                  Rezon Koreksyon an
                </label>
                <input
                  type="text"
                  value={deductReason}
                  onChange={(e) => setDeductReason(e.target.value)}
                  placeholder="eg: Erè verifikasyon ajan"
                  className="w-full h-10 px-3 rounded-xl border border-orange-200 bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={!deductClientId || deductBusy}
                  className="w-full h-10 px-3 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 disabled:bg-slate-400 text-white font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs"
                >
                  <MinusCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{deductBusy ? '...' : 'Retire Pwen'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                { id: 'all', label: `Tout (${loyaltyOperations.length})` },
                { id: 'pending', label: `⏳ Ap tann (${pendingLoyaltyOps.length})` },
                { id: 'confirmed', label: `✅ Konfime (${confirmedLoyaltyOps.length})` },
                { id: 'rejected', label: `❌ Rejte (${rejectedLoyaltyOps.length})` },
                { id: 'reverted', label: `↩️ Pwen Retire (${revertedLoyaltyOps.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLoyaltyFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                  loyaltyFilter === f.id
                    ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Table: 🛡️ Verifikasyon Peman & Pwen Fidelite */}
          {filteredLoyaltyOps.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-left">
              Pa gen okenn operasyon fidelite nan kategori sa a pou kounye a.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-[#0b3c5d] text-white">
                    <th className="py-3 px-3.5 font-extrabold">Non Kliyan</th>
                    <th className="py-3 px-3.5 font-extrabold">Telefòn</th>
                    <th className="py-3 px-3.5 font-extrabold">Tip Operasyon</th>
                    <th className="py-3 px-3.5 font-extrabold">Prèv Transaksyon</th>
                    <th className="py-3 px-3.5 font-extrabold">Montan</th>
                    <th className="py-3 px-3.5 font-extrabold">Estati</th>
                    <th className="py-3 px-3.5 font-extrabold">Aksyon Ajan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredLoyaltyOps.map((op) => {
                    const isPending = op.status === '⏳ Ap tann Verifikasyon Kòb';
                    const isConfirmed = op.status === '✅ Kòb Konfime';
                    const isReverted = op.status === '↩️ Pwen Retire (Erè Ajan)';
                    const dt = formatTimestampHaiti(op.createdAt);
                    return (
                      <tr key={op.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-3.5">
                          <p className="font-extrabold text-[#0b3c5d]">{op.userName}</p>
                          {dt && (
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {dt.dateLabel} · {dt.timeLabel}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-mono-tabular text-slate-700">
                          {op.phone || 'N/A'}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-[#0b3c5d]/10 text-[#0b3c5d] font-bold">
                            {getLoyaltyOperationLabel(op.operationType)}
                          </span>
                          {op.agentNote && (
                            <p className="text-[10px] text-slate-500 mt-1">{op.agentNote}</p>
                          )}
                        </td>
                        <td className="py-3 px-3.5 space-y-1">
                          <p className="font-bold text-[#0b3c5d]">{op.paymentMethod}</p>
                          <p className="font-mono-tabular text-slate-600">
                            {op.transactionCode || 'San kòd'}
                          </p>
                          {op.receiptPhotoPreview && (
                            <button
                              type="button"
                              onClick={() => setLoyaltyProofOp(op)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0b3c5d] font-bold text-[10px]"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Wè Foto Prèv</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-3.5 font-extrabold text-[#0b3c5d] tabular-nums whitespace-nowrap">
                          {formatGoud(op.amount)} Goud
                        </td>
                        <td className="py-3 px-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-extrabold text-[11px] whitespace-nowrap ${
                              isConfirmed
                                ? 'bg-emerald-50 text-[#137A4B] border-[#2ecc71]/50'
                                : isPending
                                  ? 'bg-amber-50 text-amber-800 border-[#f39c12]/60'
                                  : isReverted
                                    ? 'bg-orange-50 text-orange-800 border-orange-300'
                                    : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {op.status}
                          </span>
                          {op.verifiedByAgent && (
                            <p className="text-[10px] text-slate-500 mt-1">
                              Pa: {op.verifiedByAgent}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3.5">
                          {isPending ? (
                            <div className="flex flex-col gap-1.5 min-w-[220px]">
                              <button
                                type="button"
                                disabled={loyaltyBusyId === op.id}
                                onClick={() => void handleConfirmLoyaltyOp(op)}
                                className="h-9 px-3 rounded-xl bg-[#2ecc71] hover:bg-[#27ae60] disabled:opacity-60 text-white font-extrabold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs"
                              >
                                <span>✅ Kòb la Rive — Valide &amp; Mete Pwen</span>
                              </button>
                              <button
                                type="button"
                                disabled={loyaltyBusyId === op.id}
                                onClick={() => void handleRejectLoyaltyOp(op)}
                                className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-extrabold text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap"
                              >
                                <span>❌ Kòb pa Rive — Rejte</span>
                              </button>
                              <button
                                type="button"
                                disabled={loyaltyBusyId === op.id}
                                onClick={() =>
                                  setRecordToDelete({
                                    kind: 'loyaltyOp',
                                    id: op.id,
                                    label: `${op.userName} (${getLoyaltyOperationLabel(op.operationType)})`,
                                  })
                                }
                                className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 font-bold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>Efase Enskripsyon sa a</span>
                              </button>
                            </div>
                          ) : isConfirmed ? (
                            (() => {
                              const linkedLoan =
                                op.operationType === 'demand_no_loan'
                                  ? loanApplications.find((a) => a.id === op.sourceRefId)
                                  : undefined;
                              const cd = linkedLoan
                                ? getLoanTestCooldown([linkedLoan], linkedLoan.userId)
                                : null;
                              const isConfirmingRevert = confirmRevertOpId === op.id;

                              return (
                                <div className="flex flex-col gap-1.5 min-w-[235px]">
                                  {linkedLoan && cd && (
                                    <>
                                      <span className="text-[10px] font-extrabold text-[#0b3c5d]">
                                        Evalyasyon Tès: {linkedLoan.status}
                                        {cd.isBlocked ? ` (${cd.remainingDays}j)` : ''}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleUpdateLoanStatus(linkedLoan, '🎉 Kalifye pou Prè')
                                        }
                                        className="h-8 px-2.5 rounded-lg bg-[#2ecc71] hover:bg-[#27ae60] text-white font-extrabold text-[10px] whitespace-nowrap"
                                      >
                                        ✅ Pase Tès la (Kalifye pou Prè)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleUpdateLoanStatus(
                                            linkedLoan,
                                            '⏳ Pa Pase Tès la (Bloke 15 Jou)'
                                          )
                                        }
                                        className="h-8 px-2.5 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-extrabold text-[10px] whitespace-nowrap"
                                      >
                                        ⏳ Pa Pase Tès la (Bloke 15 Jou)
                                      </button>
                                    </>
                                  )}

                                  {isConfirmingRevert ? (
                                    <div className="p-2 rounded-lg bg-orange-50 border border-orange-300 space-y-1.5">
                                      <p className="text-[10px] font-extrabold text-orange-900">
                                        Konfime anile &amp; retire pwen an?
                                      </p>
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          disabled={loyaltyBusyId === op.id}
                                          onClick={() => void handleRevertConfirmedLoyaltyOp(op)}
                                          className="flex-1 h-7 px-2 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-extrabold text-[10px]"
                                        >
                                          {loyaltyBusyId === op.id ? '...' : 'Wi, Retire'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={loyaltyBusyId === op.id}
                                          onClick={() => setConfirmRevertOpId(null)}
                                          className="h-7 px-2 rounded-md bg-white border border-slate-200 text-slate-700 font-bold text-[10px]"
                                        >
                                          Anile
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={loyaltyBusyId === op.id}
                                      onClick={() => setConfirmRevertOpId(op.id)}
                                      className="h-8 px-2.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-300 text-orange-800 font-extrabold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                                    >
                                      <RotateCcw className="w-3 h-3 shrink-0" />
                                      <span>↩️ Retire Pwen (Erè Ajan)</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    disabled={loyaltyBusyId === op.id}
                                    onClick={() =>
                                      setRecordToDelete({
                                        kind: 'loyaltyOp',
                                        id: op.id,
                                        label: `${op.userName} (${getLoyaltyOperationLabel(op.operationType)})`,
                                        isConfirmed: true,
                                      })
                                    }
                                    className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 font-bold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                    <span>Efase Fich sa a</span>
                                  </button>
                                </div>
                              );
                            })()
                          ) : (
                            <div className="flex flex-col gap-1.5 min-w-[140px]">
                              <span
                                className={`text-[11px] font-bold ${
                                  isReverted ? 'text-orange-700' : 'text-slate-400'
                                }`}
                              >
                                {isReverted ? 'Koreksyon Fèt ✓' : 'Trete deja'}
                              </span>
                              <button
                                type="button"
                                disabled={loyaltyBusyId === op.id}
                                onClick={() =>
                                  setRecordToDelete({
                                    kind: 'loyaltyOp',
                                    id: op.id,
                                    label: `${op.userName} (${getLoyaltyOperationLabel(op.operationType)})`,
                                  })
                                }
                                className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 font-bold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>Efase Fich</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Client Loyalty Locker Overview with quick -1 deduction */}
          {activeLoyaltyProfiles.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-extrabold text-[#0b3c5d] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#f39c12]" />
                <span>Rezime Kazye Pwen Kliyan Yo (Klasman pou Prim 5,000 Goud)</span>
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {activeLoyaltyProfiles.map((lp, idx) => {
                  const canQuickDeduct = lp.points > 0 || lp.demandsAccumulated > 0;
                  const isConfirmingCard = confirmCardDeductId === lp.userId;
                  const isCardBusy = loyaltyBusyId === `card_${lp.userId}`;
                  return (
                    <div
                      key={lp.userId}
                      className="p-3 rounded-2xl border border-slate-200 bg-slate-50 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0b3c5d] truncate">
                            #{idx + 1} · {lp.displayName}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            Demann: {lp.demandsAccumulated} / {LOYALTY_DEMANDS_THRESHOLD}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-extrabold tabular-nums shrink-0 ${
                            lp.points >= LOYALTY_TARGET_POINTS
                              ? 'bg-[#2ecc71] text-white'
                              : 'bg-[#0b3c5d] text-[#f39c12]'
                          }`}
                        >
                          {lp.points} / {LOYALTY_TARGET_POINTS} Pwen
                        </span>
                      </div>

                      {isConfirmingCard ? (
                        <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-1.5">
                          <span className="text-[10px] font-extrabold text-orange-800">
                            {lp.points > 0 ? 'Retire 1 Pwen?' : 'Retire 1 Demann?'}
                          </span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={isCardBusy}
                              onClick={() => void handleQuickDeductOne(lp)}
                              className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-extrabold text-[10px]"
                            >
                              {isCardBusy ? '...' : 'Wi'}
                            </button>
                            <button
                              type="button"
                              disabled={isCardBusy}
                              onClick={() => setConfirmCardDeductId(null)}
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[10px]"
                            >
                              Non
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                          {canQuickDeduct ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDeductClientId(lp.userId);
                                setConfirmCardDeductId(lp.userId);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 font-extrabold text-[10px] flex items-center gap-1"
                            >
                              <MinusCircle className="w-3 h-3 shrink-0" />
                              <span>{lp.points > 0 ? '-1 Pwen (Erè Ajan)' : '-1 Demann (Erè Ajan)'}</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-semibold">0 Pwen</span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setRecordToDelete({
                                kind: 'loyaltyProfile',
                                id: lp.userId,
                                label: `Kazye Pwen ${lp.displayName} (${lp.points} Pwen · ${lp.demandsAccumulated}/7 Demann)`,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[10px] flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3 shrink-0" />
                            <span>Efase</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 💰 Fòtres Epay Bloke — Rezèvasyon pou Biwo */}
      {(subTab === 'all' || subTab === 'savings') && (
        <section className="bg-white rounded-3xl border-2 border-[#0b3c5d]/20 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  💰 Fòtres Epay Bloke — Rezèvasyon pou Biwo ({blockedSavings.length})
                </h2>
                <p className="text-xs text-slate-600">
                  10% enterè anyèl (0.83%/mwa) · Kontra siyen an pèsòn nan biwo Delmas 24 oswa Solino.
                </p>
              </div>
            </div>
          </div>

          {blockedSavings.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Poko gen okenn rezèvasyon Epay Bloke ki soumèt pa kliyan yo pou biwo a.
            </p>
          ) : (
            <div className="space-y-3">
              {blockedSavings.map((res) => {
                const dt = formatTimestampHaiti(res.createdAt);
                return (
                  <div
                    key={res.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-sm text-[#0b3c5d]">
                          {res.fullName}
                        </span>
                        <span className="text-slate-500 ml-2">
                          · {res.phone} · <strong>{res.preferredBranch}</strong>
                        </span>
                        <p className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                          {res.id}
                          {dt ? ` · ${dt.dateLabel} · ${dt.timeLabel}` : ''}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg font-extrabold ${
                          res.status === 'Fini — Peye nan Biwo'
                            ? 'bg-emerald-100 text-[#137A4B]'
                            : res.status === 'Kontra Siyen (Aktif)'
                              ? 'bg-blue-100 text-blue-800'
                              : res.status === 'Anile'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-4 gap-2 p-3 rounded-xl bg-white border border-slate-200 tabular-nums">
                      <div>
                        <span className="text-slate-500">Montan Depo:</span>{' '}
                        <strong className="text-[#0b3c5d]">
                          {formatGoudDecimal(res.amount)} Goud
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Dire Chwazi:</span>{' '}
                        <strong className="text-[#0b3c5d]">{res.months} Mwa</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Enterè ({res.months}m):</span>{' '}
                        <strong className="text-[#f39c12]">
                          +{formatGoudDecimal(res.totalInterest)} Goud
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Total pou Touche:</span>{' '}
                        <strong className="text-[#137A4B]">
                          {formatGoudDecimal(res.totalReturn)} Goud
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={savingsNotes[res.id] ?? res.agentNote ?? ''}
                        onChange={(e) =>
                          setSavingsNotes((prev) => ({ ...prev, [res.id]: e.target.value }))
                        }
                        placeholder="Nòt ajan biwo (eg: N° kontra siyen, dat ekspirasyon)..."
                        className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={savingsBusyId === res.id}
                          onClick={() =>
                            void handleUpdateBlockedSavingsStatus(res, 'Kontra Siyen (Aktif)')
                          }
                          className="h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                        >
                          Kontra Siyen (Aktif)
                        </button>
                        <button
                          type="button"
                          disabled={savingsBusyId === res.id}
                          onClick={() =>
                            void handleUpdateBlockedSavingsStatus(res, 'Fini — Peye nan Biwo')
                          }
                          className="h-10 px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-bold"
                        >
                          Fini — Peye nan Biwo
                        </button>
                        <button
                          type="button"
                          disabled={savingsBusyId === res.id}
                          onClick={() => void handleQueueBlockedSavingsLoyalty(res)}
                          className="h-10 px-3 rounded-xl bg-[#0b3c5d] hover:bg-[#092f49] text-[#f39c12] font-extrabold"
                        >
                          + Mete +1 Pwen nan Fil Fidelite
                        </button>
                        <button
                          type="button"
                          disabled={savingsBusyId === res.id}
                          onClick={() => void handleUpdateBlockedSavingsStatus(res, 'Anile')}
                          className="h-10 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
                        >
                          Anile
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordToDelete({
                              kind: 'savings',
                              id: res.id,
                              label: `${res.fullName} (Epay Bloke ${res.months} Mwa)`,
                            })
                          }
                          className="h-10 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Efase</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {(subTab === 'all' || subTab === 'debit_cards') && (
        <AdminDebitCardRegistrySection
          debitCards={debitCards}
          kanneList={kanneList}
          onToast={showToast}
        />
      )}

      {(subTab === 'all' || subTab === 'partners') && (
        <section
          aria-label="Kont Patnè Biznis yo"
          className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 no-print"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#137A4B] text-white flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#10b981]">
                  Rezo Boutik, Makèt &amp; Famasi Patnè · Kesye Kòd QR
                </p>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
                  🏪 KONT PATNÈ BIZNIS &amp; BALANS POU PEYE
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Lis tout komèsan ajan biwo yo louvri sou teren an, balans yo akimile nan peman Kat Debi, kontwòl peman kach, sispansyon, ak efase kont patnè ki pa fyab yo.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0B2241] text-white px-4 py-2.5 text-right shrink-0">
              <p className="text-[10px] font-bold uppercase text-[#FACC15]">Total pou Peye Patnè yo</p>
              <p className="text-lg font-extrabold tabular-nums">
                {formatGoudDecimal(
                  mergedPartners.reduce((sum, biz) => {
                    const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
                    return (
                      sum + Math.max(Number(dir?.balanceGoud || 0), Number(biz.balanceGoud || 0))
                    );
                  }, 0)
                )}{' '}
                Goud
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={partnerSearch}
                onChange={(e) => setPartnerSearch(e.target.value)}
                placeholder="Chèche patnè pa non boutik, mèt biznis, zòn, oswa kòd PAT-2026-..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(['ALL', 'Aktif', 'Sispann'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPartnerStatusFilter(st)}
                  className={`h-9 px-3 rounded-xl border text-xs font-extrabold transition-colors ${
                    partnerStatusFilter === st
                      ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st === 'ALL' ? `Tout (${mergedPartners.length})` : st}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const q = partnerSearch.trim().toLowerCase();
            const directCode = partnerSearch.trim().toUpperCase();
            const isDirectPatCode = /^PAT-\d{4}-\d{3,}$/.test(directCode);
            const filteredPartners = mergedPartners.filter((biz) => {
              const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
              const effectiveStatus = dir?.status || biz.status;
              if (partnerStatusFilter !== 'ALL' && effectiveStatus !== partnerStatusFilter) {
                return false;
              }
              if (!q) return true;
              return (
                biz.partnerCode.toLowerCase().includes(q) ||
                biz.businessName.toLowerCase().includes(q) ||
                biz.ownerFullName.toLowerCase().includes(q) ||
                biz.addressZone.toLowerCase().includes(q) ||
                biz.whatsappPhone.toLowerCase().includes(q)
              );
            });

            if (mergedPartners.length === 0 && !isDirectPatCode) {
              return (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-left space-y-1.5">
                  <Store className="w-8 h-8 text-slate-400" />
                  <p className="text-sm font-extrabold text-[#0b3c5d]">
                    Poko gen okenn Patnè Biznis ki louvri
                  </p>
                  <p className="text-xs text-slate-500">
                    Depi yon ajan ouvè yon Kont Patnè Biznis nan Gichè Biwo a, li ap parèt isit la imedyatman. Ou ka tape kòd PAT-2026-... la nan ba rechèch la anwo a tou pou efase yon kont dirèkteman.
                  </p>
                </div>
              );
            }

            if (filteredPartners.length === 0) {
              return (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-left space-y-3">
                  <p className="text-xs text-slate-500">
                    Okenn kont patnè pa koresponn ak rechèch ou a nan lis ki chaje a.
                  </p>
                  {isDirectPatCode && (
                    <button
                      type="button"
                      disabled={partnerBusyCode === directCode}
                      onClick={() => {
                        setPartnerBusyCode(directCode);
                        void deletePartnerBusinessByAdmin(directCode)
                          .then(() => {
                            setPartnerSearch('');
                            showToast(`🗑️ Kont Patnè ${directCode} efase nèt nan sistèm nan.`);
                          })
                          .catch((err) => {
                            showToast(
                              err instanceof Error
                                ? err.message
                                : 'Erè pandan efase kont patnè a.'
                            );
                          })
                          .finally(() => setPartnerBusyCode(null));
                      }}
                      className="h-9 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {partnerBusyCode === directCode
                          ? 'Ap Efase...'
                          : `Efase Kòd ${directCode} Dirèkteman`}
                      </span>
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div className="grid gap-4 md:grid-cols-2">
                {filteredPartners.map((biz) => {
                  const dir = partnerDirectory.find((d) => d.partnerCode === biz.partnerCode);
                  const payableBalance = Math.max(
                    Number(dir?.balanceGoud || 0),
                    Number(biz.balanceGoud || 0)
                  );
                  const salesCount = Math.max(
                    Number(dir?.totalSalesCount || 0),
                    Number(biz.totalSalesCount || 0)
                  );
                  const salesVolume = Math.max(
                    Number(dir?.totalSalesVolumeGoud || 0),
                    Number(biz.totalSalesVolumeGoud || 0)
                  );
                  const effectiveStatus = dir?.status || biz.status;
                  const isActive = effectiveStatus === 'Aktif';
                  const isBusy = partnerBusyCode === biz.partnerCode;
                  const isConfirmingDelete = confirmDeletePartnerCode === biz.partnerCode;

                  return (
                    <div
                      key={biz.partnerCode}
                      className={`rounded-2xl border p-4 space-y-3 ${
                        isActive ? 'border-slate-200 bg-slate-50/70' : 'border-red-200 bg-red-50/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-[#0b3c5d] text-[#f39c12] px-2.5 py-0.5 font-mono text-xs font-extrabold">
                              {biz.partnerCode}
                            </span>
                            <span className="rounded-lg bg-slate-200/80 text-slate-700 px-2 py-0.5 text-[11px] font-bold">
                              {biz.businessType}
                            </span>
                          </div>
                          <h3 className="text-base font-extrabold text-[#0b3c5d] mt-1">
                            {biz.businessName}
                          </h3>
                          <p className="text-xs text-slate-600">
                            Mèt Biznis: <strong>{biz.ownerFullName}</strong> · Tel: {biz.whatsappPhone}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            📍 {biz.addressZone} · Ouvè pa {biz.openedByAgentName} ({biz.openedByAgentCode}) · {biz.openedAtLabel}
                          </p>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border shrink-0 ${
                            isActive
                              ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                              : 'bg-red-50 text-[#dc2626] border-red-200'
                          }`}
                        >
                          {isActive ? '🟢 Aktif' : '🔒 Sispann'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-white border border-slate-200 p-3 text-xs tabular-nums">
                        <div>
                          <span className="text-slate-500 block">Balans pou Peye</span>
                          <strong className="text-sm font-extrabold text-[#10b981]">
                            {formatGoudDecimal(payableBalance)} G
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Kantite Vant</span>
                          <strong className="text-sm font-extrabold text-[#0b3c5d]">
                            {salesCount}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Volim Total</span>
                          <strong className="text-sm font-extrabold text-[#0b3c5d]">
                            {formatGoudDecimal(salesVolume)} G
                          </strong>
                        </div>
                      </div>

                      {biz.ownerIdPhotoPreview && (
                        <div className="flex items-center gap-3 text-xs">
                          <img
                            src={biz.ownerIdPhotoPreview}
                            alt={`Pyès Idantite ${biz.ownerFullName}`}
                            className="h-12 w-20 object-cover rounded-lg border border-slate-200 shrink-0"
                          />
                          <span className="text-[11px] text-slate-500">
                            Pyès Idantite &amp; Siyati Taktil mèt boutik la verifye nan Gichè Biwo a.
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isBusy || payableBalance <= 0}
                          onClick={() => {
                            setPartnerBusyCode(biz.partnerCode);
                            void payoutPartnerCashByAdmin(biz.partnerCode)
                              .then((res) => {
                                showToast(
                                  `✅ Ou peye ${biz.businessName} (${biz.partnerCode}) ${formatGoudDecimal(res.paidAmount)} Goud kach!`
                                );
                              })
                              .catch((err) => {
                                showToast(
                                  err instanceof Error
                                    ? err.message
                                    : 'Erè pandan peman kach patnè a.'
                                );
                              })
                              .finally(() => setPartnerBusyCode(null));
                          }}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#10b981] hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:bg-slate-300"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>✅ Peye Patnè a Kach</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            const nextStatus = isActive ? 'Sispann' : 'Aktif';
                            setPartnerBusyCode(biz.partnerCode);
                            void togglePartnerStatusByAdmin(biz.partnerCode, nextStatus)
                              .then(() => {
                                showToast(
                                  nextStatus === 'Sispann'
                                    ? `🔒 Kont Patnè ${biz.businessName} (${biz.partnerCode}) sispann.`
                                    : `🔓 Kont Patnè ${biz.businessName} (${biz.partnerCode}) re-aktive!`
                                );
                              })
                              .catch((err) => {
                                showToast(
                                  err instanceof Error
                                    ? err.message
                                    : 'Erè pandan chanjman estati patnè a.'
                                );
                              })
                              .finally(() => setPartnerBusyCode(null));
                          }}
                          className={`h-10 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                            isActive
                              ? 'bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-200'
                              : 'bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12]'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>🔒 Sispann</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              <span>🔓 Re-aktive</span>
                            </>
                          )}
                        </button>

                        {!isConfirmingDelete ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeletePartnerCode(biz.partnerCode)}
                            className="h-10 px-3.5 rounded-xl bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white border border-red-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Efase Kont Patnè a</span>
                          </button>
                        ) : (
                          <div className="w-full rounded-xl border-2 border-red-300 bg-red-50 p-3 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-extrabold text-red-900">
                              ⚠️ Efase kont patnè {biz.businessName} ({biz.partnerCode}) nèt? Kòd kesye li ap sispann travay imedyatman
                              {payableBalance > 0
                                ? ` (Atansyon: li gen ${formatGoudDecimal(payableBalance)} G balans)`
                                : '.'}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setPartnerBusyCode(biz.partnerCode);
                                  void deletePartnerBusinessByAdmin(biz.partnerCode)
                                    .then(() => {
                                      setConfirmDeletePartnerCode(null);
                                      showToast(
                                        `🗑️ Kont Patnè ${biz.businessName} (${biz.partnerCode}) efase nèt nan sistèm nan.`
                                      );
                                    })
                                    .catch((err) => {
                                      showToast(
                                        err instanceof Error
                                          ? err.message
                                          : 'Erè pandan efase kont patnè a.'
                                      );
                                    })
                                    .finally(() => setPartnerBusyCode(null));
                                }}
                                className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-60"
                              >
                                {isBusy ? 'Ap Efase...' : 'Konfime Efase Nèt'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeletePartnerCode(null)}
                                className="h-8 px-3 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>
      )}

      {/* 1. Audit 8h (100% Dinamik depi 0.00 Goud) & Payment Recording */}
      {(subTab === 'all' || subTab === 'audit') && (
        <section className="space-y-5 no-print">
          {/* Banner Kès 100% Dinamik + Fòmil 8h + Repatisyon 2 Kès */}
          <div className="bg-white rounded-3xl border-2 border-[#0b3c5d]/20 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                      Kès 100% Dinamik &amp; Kontwòl 8 Èdtan
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#137A4B] text-[10px] font-extrabold uppercase tracking-wider">
                      Depa 0.00 Goud · San Montan Fiks
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 tabular-nums">
                    Kès la kòmanse a <strong>0.00 Goud</strong> epi l kalkile sèlman ak tranzaksyon
                    reyèl ki valide yo. Tranch aktyèl: <strong>{haitiNow.periodSlot}</strong> (
                    <HaitiSlotCountdownStrong />)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleGenerateAuditReceipt()}
                  className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-2 whitespace-nowrap"
                >
                  <FileText className="w-4 h-4" />
                  <span>Sove &amp; Louvri Resi 8h</span>
                </button>
              </div>
            </div>

            {/* Fòmil Dinamik 8 Èdtan: Solde Reporté + Antre (8h) - Sòti (8h) = Balans Reyèl Atann nan Biwo */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-[11px] font-bold text-slate-500">
                  1. Balans Repòte (Tranch 8h anvan)
                </p>
                <p className="text-lg font-extrabold text-[#0B2241]">
                  {formatGoudDecimal(currentDynamicLedger.carriedOverBalance)} G
                </p>
                <p className="text-[10px] text-slate-500">Kòmanse depi 0.00 Goud</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                <p className="text-[11px] font-bold text-[#137A4B] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>2. + Total Antre (8h)</span>
                </p>
                <p className="text-lg font-extrabold text-[#137A4B]">
                  +{formatGoudDecimal(currentDynamicLedger.totalInflows)} G
                </p>
                <p className="text-[10px] text-emerald-800">
                  Depo + Enskripsyon + Frè + Ranbousman
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 space-y-1">
                <p className="text-[11px] font-bold text-red-700 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>3. − Total Sòti (8h)</span>
                </p>
                <p className="text-lg font-extrabold text-red-700">
                  −{formatGoudDecimal(currentDynamicLedger.totalOutflows)} G
                </p>
                <p className="text-[10px] text-red-700">
                  Retrè + Debousman Prè + Depans Reyèl
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#0B2241] text-white space-y-1">
                <p className="text-[11px] font-bold text-[#FACC15]">
                  4. = Balans Reyèl Ki Dwe Nan Biwo a
                </p>
                <p className="text-lg font-extrabold text-white">
                  {formatGoudDecimal(currentDynamicLedger.expectedOfficeBalance)} G
                </p>
                <p className="text-[10px] text-slate-300">
                  Repòte + Antre − Sòti
                </p>
              </div>
            </div>

            {/* Repatisyon Dinamik ant 2 Kès yo (San Solde Fiks) */}
            <div className="grid sm:grid-cols-2 gap-3 tabular-nums">
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B2241] flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-sky-700 shrink-0" />
                    <span>🏦 Kès Depo Kliyan (Dinamik)</span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Depo Kanè Sabotay ({formatGoudDecimal(currentDynamicLedger.kanneDepositsAmount)}{' '}
                    G) + Epay Bloke (
                    {formatGoudDecimal(currentDynamicLedger.blockedSavingsDepositsAmount)} G) − Retrè
                    ({formatGoudDecimal(currentDynamicLedger.withdrawalsAmount)} G nan tranch lan)
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-extrabold text-sky-900">
                    {formatGoudDecimal(currentDynamicLedger.cumulativeDepoBalance)} G
                  </p>
                  <span className="text-[10px] font-bold text-sky-700">Solde Dinamik 0.00 G+</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-[#0B2241] flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-[#C9931B] shrink-0" />
                    <span>💰 Kès Operasyon &amp; Pwofi (Dinamik)</span>
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Frè Jesyon + Enskripsyon + Ranbousman − Debousman Prè − Depans Biwo (
                    {formatGoudDecimal(currentDynamicLedger.expensesAmount)} G nan tranch lan)
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-extrabold text-[#0B2241]">
                    {formatGoudDecimal(currentDynamicLedger.cumulativeOperasyonBalance)} G
                  </p>
                  <span className="text-[10px] font-bold text-amber-800">
                    Solde Dinamik 0.00 G+
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Clock className="w-5 h-5 text-[#137A4B]" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                      Kontwòl Jounalye &amp; Resi 8 Èdtan
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#137A4B] text-[10px] font-extrabold uppercase tracking-wider">
                      Otomatik Aktif
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Tranch {haitiNow.periodSlot} · Pwochen chanjman otomatik nan{' '}
                    <HaitiSlotCountdownStrong />
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Enskripsyon (8h / Jodi a)</p>
                <p className="text-sm font-extrabold text-[#0B2241] tabular-nums">
                  {periodRegistrationsCount} / {dayRegistrationsCount}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Prè Fèt (Apwouve / Ankou)</p>
                <p className="text-sm font-extrabold text-[#0B2241] tabular-nums">
                  {approvedCount} / {pendingCount}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] text-slate-500">Antre Dinamik 8h</p>
                <p className="text-sm font-extrabold text-[#137A4B] tabular-nums">
                  {formatGoudDecimal(currentDynamicLedger.totalInflows)} G
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <p className="text-[11px] text-emerald-800">Total Sèvis Jodi a</p>
                <p className="text-sm font-extrabold text-[#137A4B] tabular-nums">
                  {formatGoudDecimal(dayPaymentsTotal)} G
                </p>
              </div>
            </div>

            {/* Deteksyon Enskripsyon Pa Kalite, Kòb Prè ki Bay & Ranbousman nan Biwo */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0B2241]">
                  Deteksyon Enskripsyon, Prè ki Bay &amp; Ranbousman nan Biwo ({haitiNow.dateLabel})
                </p>
                <span className="text-[11px] font-extrabold text-[#137A4B] tabular-nums">
                  Total Antre Jodi a: {formatGoud(dayPaymentsTotal)} Goud
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0B2241]">
                      🏆 Tournoi du Savoir (500 G chak)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-extrabold text-[11px]">
                      {dayMetrics.tourneyCount} enskripsyon
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Kalkil otomatik: <strong>{dayMetrics.tourneyCount} × 500 G</strong> ={' '}
                    <strong className="text-[#C9931B] text-sm">
                      {formatGoud(dayMetrics.tourneyAmount)} Goud
                    </strong>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    (1 enskripsyon = 500 G · 2 enskripsyon = 1,000 G · chak nouvo patisipan ajoute
                    500 G otomatikman)
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0B2241]">
                      📝 Enskripsyon Prè &amp; Ide (157.50 G)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#0B2241] font-extrabold text-[11px]">
                      {dayMetrics.loanRegCount} enskripsyon
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Prè Biznis: <strong>{dayMetrics.businessLoanAppsCount}</strong> · Ide Biznis:{' '}
                    <strong>{dayMetrics.businessIdeaAppsCount}</strong> · Total Antre:{' '}
                    <strong className="text-[#0B2241] text-sm">
                      {formatGoud(dayMetrics.loanRegAmount)} Goud
                    </strong>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    (150 G frè analiz + 7.50 G [5%] Asirans Ti Machann sou chak enskripsyon prè)
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white border border-blue-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0B2241]">
                      💵 Kòb Prè ki Bay (Debousman)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-extrabold text-[11px]">
                      {dayMetrics.disbursedCount} prè jodi a
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Debouse jodi a:{' '}
                    <strong className="text-blue-700 text-sm">
                      {formatGoud(dayMetrics.disbursedAmount)} Goud
                    </strong>
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Total kòb prè apwouve tout tan ({approvedCount} dosye):{' '}
                    <strong className="text-[#0B2241]">{formatGoud(totalDisbursedAllTime)} G</strong>
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-[#0B2241]">
                      🏢 Ranbousman Prè nan Biwo yo
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#137A4B] font-extrabold text-[11px]">
                      {formatGoud(dayMetrics.loanPaymentAmount)} G
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700">
                    Delmas 24:{' '}
                    <strong>
                      {formatGoud(dayMetrics.officeBreakdown.delmas24.amount)} G (
                      {dayMetrics.officeBreakdown.delmas24.count})
                    </strong>{' '}
                    · Solino:{' '}
                    <strong>
                      {formatGoud(dayMetrics.officeBreakdown.solino.amount)} G (
                      {dayMetrics.officeBreakdown.solino.count})
                    </strong>
                  </p>
                  <p className="text-[10px] text-emerald-900">
                    Pèman MonCash / Natcash (Kantite):{' '}
                    <strong>{dayMetrics.officeBreakdown.mobile.count} pèman</strong> · Asirans
                    5%+2%: <strong>{formatGoud(dayMetrics.insuranceAmount)} G</strong>
                  </p>
                </div>
              </div>

              {/* Jounal Detaye Enskripsyon & Operasyon Jodi a */}
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <p className="text-[11px] font-extrabold text-[#0B2241]">
                  Jounal Detaye Enskripsyon &amp; Operasyon Jodi a ({todayOperationsLog.length})
                </p>
                {todayOperationsLog.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Poko gen enskripsyon oswa peman ki anrejistre jodi a pou kounye a.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {todayOperationsLog.map((op) => (
                      <div
                        key={op.id}
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#0B2241] truncate">
                            <span className="text-slate-400 font-mono-tabular mr-1.5">
                              {op.timeLabel}
                            </span>
                            {op.kindLabel} — {op.clientName}
                          </p>
                          <p className="text-slate-500 truncate">{op.detail}</p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg font-extrabold shrink-0 tabular-nums ${
                            op.tone === 'tourney'
                              ? 'bg-amber-100 text-amber-900'
                              : op.tone === 'disbursed'
                                ? 'bg-blue-100 text-blue-800'
                                : op.tone === 'repayment'
                                  ? 'bg-emerald-100 text-[#137A4B]'
                                  : 'bg-slate-100 text-[#0B2241]'
                          }`}
                        >
                          {op.amountLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3 Sik Kontwòl Otomatik Pa Jou (Matching Screenshot 3 + Service Breakdown) */}
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-[#0B2241]">
                  Resi Bilan Kontwòl Chak 8 Èdtan ({haitiNow.dateLabel})
                </h3>
                <p className="text-[11px] text-slate-500">
                  3 Sik Kontwòl Otomatik Pa Jou : 00:00-08:00 · 08:00-16:00 · 16:00-00:00
                </p>
              </div>

              <div className="space-y-3">
                {dailyPeriodCycles.map(({ slot, isCurrent, metrics, dynamic }) => (
                  <div
                    key={slot}
                    className={`p-4 rounded-2xl border-2 space-y-3 ${
                      isCurrent
                        ? 'border-emerald-500 bg-emerald-50/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <CalendarCheck2 className="w-3.5 h-3.5 text-red-500" />
                          <span>{haitiNow.dateLabel}</span>
                        </p>
                        <p className="text-base font-extrabold text-[#0B2241] flex items-center gap-1.5 mt-0.5">
                          <Clock className="w-4 h-4 text-red-500" />
                          <span>Peryòd : {slot}</span>
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-xl text-xs font-extrabold ${
                          isCurrent
                            ? 'bg-[#137A4B] text-white'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {isCurrent ? '🟢 Ankou Kounye a' : '⏳ Bilan An Dirèk'}
                      </span>
                    </div>

                    {/* Fòmil Dinamik pou Tranch 8h sa a */}
                    <div className="p-3 rounded-xl bg-[#0B2241] text-white text-xs space-y-1.5 tabular-nums">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                        Fòmil Kès Dinamik (Depa 0.00 Goud)
                      </p>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-300">Balans Repòte (Tranch anvan) :</span>
                        <strong>{formatGoudDecimal(dynamic.carriedOverBalance)} G</strong>
                      </div>
                      <div className="flex justify-between gap-2 text-emerald-300">
                        <span>+ Total Antre (8h) :</span>
                        <strong>+{formatGoudDecimal(dynamic.totalInflows)} G</strong>
                      </div>
                      <div className="flex justify-between gap-2 text-red-300">
                        <span>− Total Sòti (8h) :</span>
                        <strong>−{formatGoudDecimal(dynamic.totalOutflows)} G</strong>
                      </div>
                      <div className="flex justify-between gap-2 pt-1 border-t border-white/15 text-sm font-extrabold text-[#FACC15]">
                        <span>= Balans Reyèl Atann nan Biwo :</span>
                        <span>{formatGoudDecimal(dynamic.expectedOfficeBalance)} Goud</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10 text-[11px]">
                        <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                          <span className="block text-slate-300 text-[10px]">🏦 Kès Depo Kliyan</span>
                          <strong>{formatGoudDecimal(dynamic.cumulativeDepoBalance)} G</strong>
                        </div>
                        <div className="rounded-lg bg-white/10 px-2.5 py-1.5">
                          <span className="block text-slate-300 text-[10px]">
                            💰 Kès Operasyon &amp; Pwofi
                          </span>
                          <strong>{formatGoudDecimal(dynamic.cumulativeOperasyonBalance)} G</strong>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs tabular-nums">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-600">📝 Enskripsyon Peryòd / Jou :</span>
                        <strong className="text-[#0B2241]">
                          {metrics.registrationsCount} / {dayRegistrationsCount}
                        </strong>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-600">📁 Estati Dosye nan Tranch lan :</span>
                        <strong className="text-[#0B2241] text-right">
                          Ankou {metrics.slotPending} · Apwouve {metrics.slotApproved} · Refize{' '}
                          {metrics.slotRejected}
                        </strong>
                      </div>
                      <div className="border-t border-slate-200 my-1 pt-1 space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Depo Kanè &amp; Epay Bloke :</span>
                          <strong className="text-[#0B2241]">
                            {formatGoudDecimal(
                              dynamic.kanneDepositsAmount + dynamic.blockedSavingsDepositsAmount
                            )}{' '}
                            G
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Frè Jesyon Kanè &amp; Enskripsyon :</span>
                          <strong className="text-[#0B2241]">
                            {formatGoudDecimal(dynamic.feesAmount + dynamic.loanRegAmount)} G
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-600">Tournoi (500G) + Vèsman Prè :</span>
                          <strong className="text-[#0B2241]">
                            {formatGoudDecimal(dynamic.tourneyAmount + dynamic.loanRepaymentsAmount)}{' '}
                            G
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-emerald-800 font-semibold">
                            🛡️ Kòb Asirans Ti Machann (5%+2%) :
                          </span>
                          <strong className="text-[#137A4B]">
                            {formatGoudDecimal(metrics.insuranceAmount)} G
                          </strong>
                        </div>
                        <div className="flex justify-between gap-2 text-red-700">
                          <span>Retrè + Debousman + Depans Biwo :</span>
                          <strong>
                            −
                            {formatGoudDecimal(
                              dynamic.withdrawalsAmount +
                                dynamic.loanDisbursementsAmount +
                                dynamic.insuranceDisbursementsAmount +
                                dynamic.partnerCashPayoutsAmount +
                                dynamic.expensesAmount
                            )}{' '}
                            G
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(buildSnapshotReceiptForSlot(slot))}
                        className="flex-1 h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Wè / Enprime</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 text-left">
                <p className="text-xs font-bold text-[#0B2241] text-left">
                  Achiv Resi Bilan 8 Èdtan ({auditReceipts.length})
                </p>
                {auditReceipts.length > 0 && (
                  <button
                    type="button"
                    disabled={deletingAllAuditReceipts}
                    onClick={() => void handleDeleteAllAuditReceipts()}
                    className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {deletingAllAuditReceipts ? 'Ap Efase Tout...' : 'Efase Tout Bilan 8 Èdtan yo'}
                    </span>
                  </button>
                )}
              </div>
              {auditReceipts.length === 0 ? (
                <p className="text-xs text-slate-500 text-left">
                  Pa gen okenn bilan 8 èdtan anrejistre nan achiv la kounye a.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto text-left">
                  {auditReceipts.map((r) => {
                    const isDeleting = deletingAuditReceiptIds.has(r.id);
                    return (
                      <div
                        key={r.id}
                        className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-left"
                      >
                        <div className="text-left">
                          <p className="font-bold text-[#0B2241] text-left">
                            {r.generatedAtLabel} · Tranch {r.periodSlot}
                          </p>
                          <p className="text-slate-600 tabular-nums text-left">
                            Enskripsyon: <strong>{r.periodRegistrations}</strong> (Prè:{' '}
                            {formatGoud(r.periodLoanRegAmount ?? 0)} G · Tournoi:{' '}
                            {formatGoud(r.periodTourneyAmount ?? 0)} G · Asirans:{' '}
                            {formatGoud(r.periodInsuranceAmount ?? 0)} G) · Total:{' '}
                            <strong className="text-[#137A4B]">
                              {formatGoud(r.periodTotalAmount)} G
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveReceipt(r)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0B2241] text-white font-bold"
                          >
                            Louvri Resi
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting || deletingAllAuditReceipts}
                            onClick={() => void handleDeleteSingleAuditReceipt(r)}
                            aria-label="Efase resi bilan sa a"
                            title="Efase Bilan 8 Èdtan sa a"
                            className="p-1.5 rounded-lg border border-red-300 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Record Manual Payment */}
          <form
            onSubmit={(e) => void handleRecordPayment(e)}
            className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-[#137A4B]" />
              <h2 className="text-base font-extrabold text-[#0B2241]">
                Anrejistre Vèsman / Peman Kliyan
              </h2>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1">Chwazi Kliyan</label>
              <select
                value={payClientId}
                onChange={(e) => setPayClientId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {clientUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">Kategori</label>
                <select
                  value={payCategory}
                  onChange={(e) => {
                    const next = e.target.value as LoanPayment['category'];
                    setPayCategory(next);
                    if (next === 'Enskripsyon 157.50 G') setPayAmount('157.5');
                    else if (next === 'Enskripsyon 150 G') setPayAmount('150');
                    else if (next === 'Tournoi 500 G') setPayAmount('500');
                  }}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Peman Prè">Peman Prè (+2% Asirans)</option>
                  <option value="Enskripsyon 157.50 G">Enskripsyon 157.50 G</option>
                  <option value="Enskripsyon 150 G">Enskripsyon 150 G</option>
                  <option value="Asirans 2%">Asirans 2% (Kontribisyon)</option>
                  <option value="Tournoi 500 G">Tournoi 500 G</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">Metòd</label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(
                      e.target.value as 'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash'
                    )
                  }
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                  <option value="Biwo Solino">Biwo Solino</option>
                  <option value="MonCash">MonCash</option>
                  <option value="Natcash">Natcash</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">Montan (Goud)</label>
                <input
                  type="number"
                  min={0.5}
                  step="0.5"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">Nòt (Opsyonèl)</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="eg: Vèsman #1"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            {payCategory === 'Peman Prè' && (
              <label className="flex items-start gap-2 text-xs text-slate-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addTwoPercentInsurance}
                  onChange={(e) => setAddTwoPercentInsurance(e.target.checked)}
                  className="mt-0.5 accent-[#137A4B]"
                />
                <span>
                  Ajoute kontribisyon <strong>2% Kès Asirans Ti Machann</strong> (+
                  <strong>
                    {formatGoud(Math.round((Number(payAmount) || 0) * REPAYMENT_INSURANCE_RATE))} G
                  </strong>
                  ) otomatikman ak vèsman prè sa a.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={!payClientId}
              className="w-full h-11 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-300 text-white font-bold text-xs"
            >
              Anrejistre Peman an Nan Ledger la
            </button>
          </form>

          {/* Right Column Stack: Rejis Depans Reyèl Biwo */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MinusCircle className="w-5 h-5 text-red-600" />
                  <h2 className="text-base font-extrabold text-[#0B2241]">
                    📉 Rejis Depans Reyèl Biwo
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-extrabold tabular-nums">
                  Tranch 8h: −{formatGoudDecimal(currentDynamicLedger.expensesAmount)} G
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Tout depans ki antre la a dedwi otomatikman nan Kès Operasyon &amp; Pwofi ak nan
                Balans Reyèl Biwo a.
              </p>

              <form onSubmit={(e) => void handleRecordOfficeExpense(e)} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Kategori Depans
                    </label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as OfficeExpenseCategory)}
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      {OFFICE_EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">Biwo</label>
                    <select
                      value={expBranch}
                      onChange={(e) =>
                        setExpBranch(
                          e.target.value as 'Biwo Delmas 24' | 'Biwo Solino' | 'Administrasyon'
                        )
                      }
                      className="w-full h-10 px-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                      <option value="Biwo Solino">Biwo Solino</option>
                      <option value="Administrasyon">Administrasyon</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Montan (G)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.5"
                      required
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-[#0B2241] mb-1">
                      Deskripsyon / Rezon
                    </label>
                    <input
                      type="text"
                      required
                      value={expDescription}
                      onChange={(e) => setExpDescription(e.target.value)}
                      placeholder="eg: Papye resi ak lank enprimant"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={expBusy}
                  className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white font-bold text-xs"
                >
                  {expBusy ? 'Ap anrejistre...' : '− Anrejistre Depans Reyèl la'}
                </button>
              </form>

              <div className="pt-2 border-t border-slate-100 space-y-2 max-h-60 overflow-y-auto">
                {officeExpenses.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Poko gen okenn depans reyèl biwo ki anrejistre.
                  </p>
                ) : (
                  officeExpenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B2241] truncate">
                          [{exp.category}] {exp.description}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {exp.dateKey} · {exp.periodSlot} · {exp.branch} · {exp.recordedBy}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-extrabold text-red-700 tabular-nums">
                          −{formatGoudDecimal(exp.amountGoud)} G
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteOfficeExpense(exp)}
                          aria-label="Retire depans"
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
          </div>

          {/* Swivi Aktivite Ajan yo pa Tranch 8h */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#0B2241]">
                  👔 Swivi Aktivite Ajan yo pa Tranch 8 Èdtan ({haitiNow.dateLabel})
                </h3>
                <p className="text-xs text-slate-500">
                  Kontwòl an tan reyèl kantite operasyon, antre ak sòti chak ajan trete jodi a.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...PERIOD_SLOTS] as Array<'ALL' | PeriodSlot>).map((slotOpt) => (
                  <button
                    key={slotOpt}
                    type="button"
                    onClick={() => setAgentShiftFilter(slotOpt)}
                    className={`h-8 px-3 rounded-xl text-[11px] font-bold border transition-colors ${
                      agentShiftFilter === slotOpt
                        ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {slotOpt === 'ALL' ? 'Tout Jounen an' : slotOpt}
                  </button>
                ))}
              </div>
            </div>

            {todayAgentActivities.length === 0 ? (
              <p className="text-xs text-slate-500">
                Poko gen operasyon ajan pou tranch sa a jodi a.
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
                {todayAgentActivities.map((ag) => (
                  <div
                    key={ag.agentName}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#0B2241] truncate">{ag.agentName}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-[#0B2241] text-[#FACC15] text-[10px] font-extrabold shrink-0">
                        {ag.operationsCount} oper.
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-left bg-white rounded-xl p-2 border border-slate-200">
                      <div>
                        <span className="block text-[10px] text-slate-400">Antre</span>
                        <strong className="text-[#137A4B]">+{formatGoud(ag.inflowsGoud)} G</strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">Sòti</span>
                        <strong className="text-red-700">−{formatGoud(ag.outflowsGoud)} G</strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">Nèt</span>
                        <strong className="text-[#0B2241]">
                          {formatGoud(ag.netCashHandledGoud)} G
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 1B. Espas Asirans ak Pwoteksyon Ti Machann */}
      {(subTab === 'all' || subTab === 'insurance') && (
        <section className="bg-white rounded-3xl border-2 border-emerald-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={INSURANCE_LOGO}
                alt="Logo Fòtres Asirans ak Projè Ti Machann"
                className="h-12 w-auto rounded-xl border border-slate-200 bg-white p-1 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  Espas Administrasyon Asirans Ti Machann ({insuranceClaims.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Idantifikasyon ajan, sipèvizyon anketè teren, verifikasyon dat/ane, kòd asirans
                  otomatik ak apèl kliyan pou biwo.
                </p>
              </div>
            </div>
          </div>

          {insuranceClaims.length === 0 ? (
            <p className="text-xs text-slate-500">
              Poko gen okenn demand asirans kliyan ki soumèt.
            </p>
          ) : (
            <div className="space-y-4">
              {insuranceClaims.map((claim) => {
                const draft = getClaimDraft(claim);
                const autoPause = calculateAutoInsurancePauseDays({
                  hardshipType: claim.hardshipType,
                  description: claim.description,
                  fieldInvestigationStatus: draft.fieldInvestigationStatus,
                });
                const claimClientProfile = clientUsers.find((u) => u.uid === claim.userId);
                const claimClientLoans = loanApplications.filter(
                  (a) => a.userId === claim.userId && a.status === 'Apwouve'
                );
                return (
                  <div
                    key={claim.id}
                    className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15]">
                          {claim.hardshipType}
                        </span>
                        <span className="text-sm font-extrabold text-[#0B2241]">
                          {claim.userName}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {claim.zone} · <span className="font-mono-tabular">{claim.id}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:${claim.phone}`}
                          className="h-8 px-3 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-[#137A4B] text-xs font-extrabold flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Rele {claim.phone}</span>
                        </a>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                            claim.status === 'Apwouve Debousman'
                              ? 'bg-emerald-100 text-[#137A4B]'
                              : claim.status === 'Poz Prè'
                                ? 'bg-blue-100 text-blue-700'
                                : claim.status === 'Pa Kalifye'
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {claim.status}
                          {claim.status === 'Poz Prè' && claim.pauseDays > 0
                            ? ` (${claim.pauseDays} jou)`
                            : ''}
                        </span>
                      </div>
                    </div>

                    {/* Client Active Loan Context for Agent Pause Decision */}
                    {(claimClientLoans.length > 0 || (claimClientProfile?.walletBalance || 0) > 0) && (
                      <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">
                          💳 Prè Aktif Kliyan an: {claimClientLoans.length} prè apwouve · Balans rete:{' '}
                          <span className="font-mono-tabular">
                            {formatGoud(Number(claimClientProfile?.walletBalance || 0))} Goud
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-blue-800">
                          Kalifye pou ti poz sou ranbousman aprè sipèvizyon teren
                        </span>
                      </div>
                    )}

                    {/* Date & Year Verification Banner */}
                    <div
                      className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        draft.dateVerificationStatus === 'Verifye Ane Kouran'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <CalendarCheck2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold">
                            Dat Evènman: {claim.incidentDate} · Ane Dokiman: {claim.documentYear} ·{' '}
                            {draft.dateVerificationStatus}
                          </p>
                          <p className="mt-0.5">{draft.dateVerificationNote}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const recheck = verifyIncidentDateAndYear(
                            claim.incidentDate,
                            claim.documentYear,
                            claim.hardshipType
                          );
                          updateClaimDraft(claim, {
                            dateVerificationStatus: recheck.status,
                            dateVerificationNote: recheck.note,
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[#0B2241] font-bold shrink-0"
                      >
                        Re-Verifye Dat/Ane
                      </button>
                    </div>

                    {claim.description && (
                      <p className="text-xs text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200">
                        <strong>Eksplikasyon Kliyan an:</strong> {claim.description}
                      </p>
                    )}

                    {claim.proofPhotoPreview && (
                      <img
                        src={claim.proofPhotoPreview}
                        alt="Prèv Dokiman Asirans"
                        className="h-28 rounded-xl object-contain border border-slate-200 bg-white p-1"
                      />
                    )}

                    {/* Agent Name, Investigator Supervision, & Auto Insurance Code */}
                    <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                      <div>
                        <label className="block font-bold text-[#0B2241] mb-1">
                          Non Ajan k ap Trete Demand lan <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={draft.treatingAgentName}
                          onChange={(e) =>
                            updateClaimDraft(claim, { treatingAgentName: e.target.value })
                          }
                          placeholder="Make non ajan Fòtres la..."
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#0B2241] mb-1">
                          Non Anketè Teren an
                        </label>
                        <input
                          type="text"
                          value={draft.investigatorName}
                          onChange={(e) =>
                            updateClaimDraft(claim, { investigatorName: e.target.value })
                          }
                          placeholder="eg: Anketè Marc-Antoine"
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-[#0B2241] mb-1">
                          Sipèvizyon Anketè Teren
                        </label>
                        <select
                          value={draft.fieldInvestigationStatus}
                          onChange={(e) => {
                            const nextFieldStatus = e.target.value as FieldInvestigationStatus;
                            const nextAuto = calculateAutoInsurancePauseDays({
                              hardshipType: claim.hardshipType,
                              description: claim.description,
                              fieldInvestigationStatus: nextFieldStatus,
                            });
                            updateClaimDraft(claim, {
                              fieldInvestigationStatus: nextFieldStatus,
                              ...(nextFieldStatus === 'Konfime sou Teren (Veridik)' &&
                              (!draft.pauseDays || draft.pauseDays === 0)
                                ? { pauseDays: nextAuto.days }
                                : nextFieldStatus === 'Pa Konfime'
                                  ? { pauseDays: 0 }
                                  : {}),
                            });
                          }}
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="Tann Anketè Teren">Tann Anketè Teren</option>
                          <option value="Konfime sou Teren (Veridik)">
                            Konfime sou Teren (Veridik)
                          </option>
                          <option value="Pa Konfime">Pa Konfime</option>
                        </select>
                      </div>
                    </div>

                    {/* Loan Pause Days (Manual OR Automatic based on client's hardship) */}
                    <div className="p-3.5 rounded-2xl bg-white border border-blue-200 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-extrabold text-[#0B2241] flex items-center gap-1.5">
                          <PauseCircle className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>
                            Jou Poz Prè Aprè Sipèvizyon Teren (Ekri oswa Peze Otomatik)
                          </span>
                        </p>
                        <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-800 font-bold">
                          {autoPause.severityLabel}
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-5">
                          <label className="block font-bold text-[#0B2241] mb-1">
                            Konbyen Jou Poz Ajan an Bay
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={365}
                              value={draft.pauseDays}
                              onChange={(e) =>
                                updateClaimDraft(claim, { pauseDays: Number(e.target.value) })
                              }
                              placeholder={`eg: ${autoPause.days}`}
                              className="w-28 h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 font-mono-tabular font-bold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateClaimDraft(claim, { pauseDays: autoPause.days })
                              }
                              className="flex-1 h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Otomatik ({autoPause.days} jou)</span>
                            </button>
                          </div>
                        </div>

                        <div className="sm:col-span-7 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200 leading-relaxed">
                          <strong className="text-[#0B2241]">Kalkil Otomatik selon ka a:</strong>{' '}
                          {autoPause.reason} Si ajan an pa ekri anyen epi l peze{' '}
                          <strong>Bay Ti Poz Prè</strong>, sistèm nan ap bay{' '}
                          <strong>{autoPause.days} jou</strong> otomatikman.
                        </div>
                      </div>
                    </div>

                    {/* Insurance Code (Manual OR 1-Click Auto Generate) + Office Pickup */}
                    <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-[#0B2241] mb-1">
                          Kòd Asirans Kliyan an (Ekri oswa Jenere Otomatik)
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={draft.insuranceCode}
                            onChange={(e) =>
                              updateClaimDraft(claim, { insuranceCode: e.target.value })
                            }
                            placeholder="eg: FTR-ASR-2026-XXXX"
                            className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white font-mono-tabular font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateClaimDraft(claim, {
                                insuranceCode: generateAutoInsuranceCode(claim.documentYear),
                              })
                            }
                            className="h-10 px-3 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Kòd Otomatik</span>
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-[#0B2241] mb-1">
                          Montan Èd (Goud) &amp; Biwo
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={draft.approvedAmount}
                            onChange={(e) =>
                              updateClaimDraft(claim, { approvedAmount: Number(e.target.value) })
                            }
                            placeholder="Goud"
                            className="w-24 h-10 px-2.5 rounded-xl border border-slate-200 bg-white tabular-nums"
                          />
                          <select
                            value={draft.pickupBranch}
                            onChange={(e) =>
                              updateClaimDraft(claim, {
                                pickupBranch: e.target.value as
                                  | ''
                                  | 'Biwo Delmas 24'
                                  | 'Biwo Solino',
                              })
                            }
                            className="flex-1 h-10 px-2 rounded-xl border border-slate-200 bg-white"
                          >
                            <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                            <option value="Biwo Solino">Biwo Solino</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={draft.adminNote}
                        onChange={(e) => updateClaimDraft(claim, { adminNote: e.target.value })}
                        placeholder="Nòt ajan an (eg: Kliyan an rele pou pase pran kòb li nan biwo Delmas 24)..."
                        className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setInspectedRecord({ kind: 'insurance', data: claim })}
                          className="h-10 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#0B2241] text-xs font-bold flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Gade Enfòmasyon</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveInsuranceClaim(claim, 'Apwouve Debousman')}
                          className="h-10 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Apwouve Debousman</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveInsuranceClaim(claim, 'Poz Prè')}
                          className="h-10 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Bay Ti Poz Prè</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveInsuranceClaim(claim, 'Pa Kalifye')}
                          className="h-10 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Pa Kalifye</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordToDelete({
                              kind: 'insurance',
                              id: claim.id,
                              label: `${claim.userName} (${claim.hardshipType})`,
                            })
                          }
                          className="h-10 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Efase Fich</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. Demann Pre Biznis & Tablo Evalyasyon Tès */}
      {(subTab === 'all' || subTab === 'loans') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0B2241]" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Demann Prè Biznis ({businessLoans.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSimulateThirtyDaysAllPending()}
                className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <span>⚡ Simile 30 Jou Pase</span>
              </button>
              {onPreviewEvaluationTest && (
                <button
                  type="button"
                  onClick={onPreviewEvaluationTest}
                  className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <span>📝 Eseye Tès Anti-Trichri a (Aperçu)</span>
                </button>
              )}
            </div>
          </div>

          {loanApplications.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0b3c5d]">
                📋 Tablo Rezilta Tès Evalyasyon nan Biwo a (Demann Valide &amp; Ankou) :
              </p>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                  <thead>
                    <tr className="bg-[#0b3c5d] text-white">
                      <th className="py-2.5 px-3.5 font-extrabold">Kliyan</th>
                      <th className="py-2.5 px-3.5 font-extrabold">Pyès Idantite (Foto &amp; Verifikasyon)</th>
                      <th className="py-2.5 px-3.5 font-extrabold">Telefòn / Zòn</th>
                      <th className="py-2.5 px-3.5 font-extrabold">Montan Prè</th>
                      <th className="py-2.5 px-3.5 font-extrabold">Estati Tès</th>
                      <th className="py-2.5 px-3.5 font-extrabold">Selektè Rezilta Tès</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {loanApplications.map((app) => {
                      const cd = getLoanTestCooldown([app], app.userId);
                      const idStat = app.idVerificationStatus || 'Tann Verifikasyon';
                      return (
                        <tr key={`test-row-${app.id}`} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3.5">
                            <p className="font-extrabold text-[#0b3c5d]">{app.fullName}</p>
                            <p className="text-[10px] text-slate-500">
                              {app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3.5">
                            <div className="flex items-center gap-2">
                              {app.idPhotoPreview && (
                                <button
                                  type="button"
                                  onClick={() => setInspectedRecord({ kind: 'loan', data: app })}
                                  className="shrink-0 rounded-lg border border-slate-200 bg-white p-0.5 hover:border-[#0b3c5d]"
                                  title="Klike pou gade pyès la an gran"
                                >
                                  <img
                                    src={app.idPhotoPreview}
                                    alt={app.idType}
                                    className="h-9 w-12 object-cover rounded"
                                  />
                                </button>
                              )}
                              <div className="space-y-0.5">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                    idStat === 'Bon'
                                      ? 'bg-emerald-50 text-[#137A4B] border border-[#2ecc71]/60'
                                      : idStat === 'Espire'
                                        ? 'bg-red-50 text-red-700 border border-red-300'
                                        : idStat === 'Pa Klè' || idStat === 'Pa Valid'
                                          ? 'bg-orange-50 text-orange-800 border border-orange-300'
                                          : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {idStat === 'Bon'
                                    ? '✅ PYÈS LA BON'
                                    : idStat === 'Espire'
                                      ? '❌ PYÈS LA EKSPIRE'
                                      : idStat === 'Pa Klè' || idStat === 'Pa Valid'
                                        ? '⚠️ PYÈS LA MAL PARÈT'
                                        : '⏳ Tann Verifikasyon'}
                                </span>
                                <p className="text-[10px] text-slate-500 font-mono-tabular">
                                  {app.idType}: {app.idNumber || 'N/A'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-slate-700">
                            {app.phone} · {app.zone}
                          </td>
                          <td className="py-2.5 px-3.5 font-extrabold text-[#0b3c5d] tabular-nums">
                            {formatGoud(app.amount)} G
                          </td>
                          <td className="py-2.5 px-3.5">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                app.status === '🎉 Kalifye pou Prè' || app.status === 'Apwouve'
                                  ? 'bg-emerald-100 text-[#137A4B]'
                                  : app.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
                                    ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                    : app.status === 'Pa Kalifye'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {app.status}
                            </span>
                            {cd.isBlocked && (
                              <p className="text-[10px] font-bold text-orange-700 mt-0.5">
                                Rete {cd.remainingDays} jou ankò
                              </p>
                            )}
                            {typeof app.testScore === 'number' && (() => {
                              const totalQ = app.testTotalQuestions || 20;
                              const pct = Math.round((app.testScore / totalQ) * 100);
                              return (
                                <p
                                  className={`text-[10px] font-extrabold mt-0.5 ${
                                    app.testCheated ? 'text-red-600' : 'text-[#0B2241]'
                                  }`}
                                >
                                  {app.testCheated
                                    ? `🚫 Trichri (${app.testScore}/${totalQ} · ${pct}%)`
                                    : `📝 Nòt: ${app.testScore}/${totalQ} - ${pct}%`}
                                </p>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              {app.status === 'Ankou' && (
                                <button
                                  type="button"
                                  onClick={() => void handleSimulateThirtyDays(app)}
                                  className="h-8 px-2.5 rounded-lg bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] font-extrabold text-[11px] whitespace-nowrap"
                                >
                                  ⚡ Simile 30 Jou Pase
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateLoanStatus(app, '🎉 Kalifye pou Prè')
                                }
                                className="h-8 px-2.5 rounded-lg bg-[#2ecc71] hover:bg-[#27ae60] text-white font-extrabold text-[11px] whitespace-nowrap"
                              >
                                ✅ Pase Tès la (Kalifye pou Prè)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateLoanStatus(
                                    app,
                                    '⏳ Pa Pase Tès la (Bloke 15 Jou)'
                                  )
                                }
                                className="h-8 px-2.5 rounded-lg bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-extrabold text-[11px] whitespace-nowrap"
                              >
                                ⏳ Pa Pase Tès la (Bloke 15 Jou)
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {businessLoans.length === 0 ? (
            <p className="text-xs text-slate-500">Poko gen demand prè biznis.</p>
          ) : (
            <div className="space-y-3">{businessLoans.map(renderLoanCard)}</div>
          )}
        </section>
      )}

      {/* 3. Pre Ide Biznis */}
      {(subTab === 'all' || subTab === 'ideas') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex items-center gap-3">
            <img
              src={BUSINESS_IDEA_LOGO}
              alt="Logo Ofisyèl Ide Biznis Fòtres"
              className="h-12 w-16 rounded-xl border border-slate-200 bg-white p-0.5 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Demann Prè Ide Biznis ({businessIdeas.length})
              </h2>
              <p className="text-xs text-slate-500">
                Ide w gen valè — revize pwojè yo epi pwograme vizit 15 jou a.
              </p>
            </div>
          </div>
          {businessIdeas.length === 0 ? (
            <p className="text-xs text-slate-500">Poko gen pwojè Ide Biznis soumèt.</p>
          ) : (
            <div className="space-y-3">{businessIdeas.map(renderLoanCard)}</div>
          )}
        </section>
      )}

      {/* 4. Pa Kalifye */}
      {(subTab === 'all' || subTab === 'rejected') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <h2 className="text-base sm:text-lg font-extrabold text-red-700">
            Dosye Pa Kalifye ({rejectedApps.length})
          </h2>
          {rejectedApps.length === 0 ? (
            <p className="text-xs text-slate-500">Pa gen okenn dosye ki make Pa Kalifye.</p>
          ) : (
            <div className="space-y-3">{rejectedApps.map(renderLoanCard)}</div>
          )}
        </section>
      )}

      {/* 5. Tournoi du Savoir */}
      {(subTab === 'all' || subTab === 'tournament') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={TOURNAMENT_LOGO}
                alt="Logo Ofisyèl Tournoi du Savoir"
                className="h-12 w-12 rounded-xl border border-slate-200 bg-white p-0.5 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  Enskripsyon Tournoi du Savoir ({tournamentRegistrations.length} / 400)
                </h2>
                <p className="text-xs text-slate-500">
                  {tournamentRegistrations.length === 0
                    ? 'Poko gen okenn moun ki enskri · 400 plas disponib kounye a.'
                    : 'Verifye done patisipan yo, valide dosye a, mete non ajan an epi bay kòd konkou.'}
                </p>
              </div>
            </div>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tourneySearch}
                onChange={(e) => setTourneySearch(e.target.value)}
                placeholder="Chèche non oswa kòd TDS..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          {filteredTournament.length === 0 ? (
            <p className="text-xs text-slate-500">
              {tournamentRegistrations.length === 0
                ? 'Poko gen okenn moun ki enskri nan Tournoi du Savoir la (400 plas disponib).'
                : 'Pa gen patisipan ki koresponn ak rechèch la.'}
            </p>
          ) : (
            <div className="space-y-4">
              {filteredTournament.map((reg) => {
                const draft = getTourneyDraft(reg);
                const dtInfo = formatTimestampHaiti(reg.createdAt);
                const badgeLabel =
                  reg.status === 'Ankou'
                    ? 'Anba Verifikasyon'
                    : reg.status === 'Apwouve'
                      ? 'Valide · Kòd Voye'
                      : 'Pa Kalifye';
                return (
                  <div
                    key={reg.id}
                    className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500 font-semibold">
                          {reg.age} an · {reg.grade} · {reg.birthDate}
                        </p>
                        <p className="text-base font-extrabold text-[#0B2241]">
                          {reg.firstName} {reg.lastName}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-xl font-bold border ${
                          reg.status === 'Apwouve'
                            ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                            : reg.status === 'Pa Kalifye'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {badgeLabel}
                      </span>
                    </div>

                    {dtInfo && (
                      <div className="flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 font-semibold text-slate-700">
                          <CalendarCheck2 className="w-3.5 h-3.5 text-[#137A4B]" />
                          <span>Dat Demann nan : {dtInfo.dateLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 font-semibold text-slate-700">
                          <Clock className="w-3.5 h-3.5 text-[#C9931B]" />
                          <span>Lè Demann nan : {dtInfo.timeLabel}</span>
                        </span>
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                        <a
                          href={`tel:${reg.phone}`}
                          className="inline-flex items-center gap-1.5 font-extrabold text-[#0B2241] hover:text-[#137A4B]"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#137A4B]" />
                          <span>Telefòn: {reg.phone}</span>
                        </a>
                        <span>
                          · Peman: <strong>{reg.paymentMethod}</strong> (
                          {reg.transactionCode || 'San kòd'})
                        </span>
                      </div>
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>
                          <strong>Adrès:</strong> {reg.address}
                        </span>
                      </p>
                    </div>

                    {reg.receiptPhotoPreview && (
                      <div className="space-y-1.5">
                        <p className="font-bold text-[#0B2241]">
                          Foto Prèv Transaksyon (500 Goud) an:
                        </p>
                        <img
                          src={reg.receiptPhotoPreview}
                          alt="Prèv Transaksyon 500 Goud"
                          className="max-h-56 w-auto rounded-2xl object-contain border border-slate-200 bg-white p-1.5"
                        />
                      </div>
                    )}

                    {reg.ticketCode && reg.status === 'Apwouve' && (
                      <div className="p-3 rounded-xl bg-[#0B2241] text-white flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-slate-300">Kòd Patisipan Ofisyèl</p>
                          <p className="text-base font-extrabold font-mono-tabular text-[#FACC15]">
                            {reg.ticketCode}
                          </p>
                        </div>
                        {reg.verifyingAgentName && (
                          <span className="text-[11px] text-slate-200 font-semibold">
                            Verifikatè: {reg.verifyingAgentName}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="block font-bold text-[#0B2241] mb-1">
                          🛡️ Non Ajan ki fè Verifikasyon an <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={draft.verifyingAgentName}
                          onChange={(e) =>
                            updateTourneyDraft(reg, { verifyingAgentName: e.target.value })
                          }
                          placeholder="Ekri non ak siyati ajan verifikatè a..."
                          className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-xs"
                        />
                      </div>

                      <label
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                          draft.dataValidated
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={draft.dataValidated}
                          onChange={(e) =>
                            updateTourneyDraft(reg, { dataValidated: e.target.checked })
                          }
                          className="mt-0.5 accent-[#137A4B]"
                        />
                        <span className="font-bold">
                          ✅ Done kliyan yo bon (Laj 12–20 an, adrès, telefòn ak peman 500 Goud
                          verifye)
                        </span>
                      </label>

                      <div className="space-y-2">
                        <label className="block font-bold text-[#0B2241]">
                          Kòd Tournoi du Savoir (ex: TDS-2026 — kite vid pou jenere otomatik)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={draft.ticketCode}
                            onChange={(e) =>
                              updateTourneyDraft(reg, {
                                ticketCode: e.target.value.toUpperCase(),
                              })
                            }
                            placeholder="ex: TDS-2026-4821"
                            className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 bg-white font-mono-tabular font-bold text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateTourneyDraft(reg, {
                                ticketCode: generateAutoTournamentCode(),
                              })
                            }
                            className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[#0B2241] font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                          >
                            <Dices className="w-4 h-4 text-[#C9931B]" />
                            <span>Jenere Kòd</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setInspectedRecord({ kind: 'tournament', data: reg })}
                          className="h-11 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#0B2241] font-bold flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Gade Enfòmasyon</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateTournamentStatus(reg, 'Apwouve')}
                          className="flex-1 min-w-[190px] h-11 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold flex items-center justify-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Valide &amp; Voye Kòd bay Patisipan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateTournamentStatus(reg, 'Pa Kalifye')}
                          className="h-11 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold flex items-center justify-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Pa Kalifye</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordToDelete({
                              kind: 'tournament',
                              id: reg.id,
                              label: `${reg.firstName} ${reg.lastName} (Tournoi du Savoir)`,
                            })
                          }
                          aria-label="Efase fich"
                          className="h-11 px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Efase Fich</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5A-2. JÈN YO ANVAN (20 Plas · Bonus 1,000.00 Goud) */}
      {(subTab === 'all' || subTab === 'jen_yo_anvan') && (
        <div className="no-print">
          <JenYoAnvanManagerPanel
            mode="admin"
            entries={jenYoAnvanEntries}
            registeredCount={jenYoAnvanCount}
            kanneList={kanneList}
            digitalReceipts={digitalReceipts}
            agentName={activeAgentContract?.fullName || user?.displayName || 'Administrasyon Fòtres'}
            agentCode={activeAgentContract?.agentCode || 'ADMIN'}
            branch="Biwo Delmas 24"
          />
        </div>
      )}

      {/* 5B. Mesaj Kliyan pou Ajan */}
      {(subTab === 'all' || subTab === 'support') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-5 h-5 text-[#137A4B]" />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Mesaj Kliyan Ki Vle Pale Ak yon Ajan ({supportMessages.length})
              </h2>
              <p className="text-xs text-slate-500">
                Reponn kliyan yo dirèkteman isit la oswa rele yo nan telefòn yo.
              </p>
            </div>
          </div>

          {supportMessages.length === 0 ? (
            <p className="text-xs text-slate-500">
              Poko gen okenn mesaj kliyan ki mande pou pale ak yon ajan.
            </p>
          ) : (
            <div className="space-y-3">
              {supportMessages.map((msg) => {
                const draft = supportDrafts[msg.id] || {
                  replyAgentName: msg.replyAgentName || 'Ajan Fòtres',
                  adminReply: msg.adminReply || '',
                };
                const dt = formatTimestampHaiti(msg.createdAt);
                return (
                  <div
                    key={msg.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-sm text-[#0B2241]">{msg.userName}</span>
                        <span className="text-slate-500 ml-2">
                          · {msg.userEmail} · <strong>{msg.topic}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`tel:${msg.phone}`}
                          className="h-8 px-3 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-[#137A4B] font-extrabold flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{msg.phone}</span>
                        </a>
                        <span
                          className={`px-2.5 py-1 rounded-lg font-bold ${
                            msg.status === 'Reponn'
                              ? 'bg-emerald-100 text-[#137A4B]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {msg.status}
                        </span>
                      </div>
                    </div>

                    <p className="p-3 rounded-xl bg-white border border-slate-200 text-slate-800">
                      {msg.message}
                    </p>
                    {dt && (
                      <p className="text-[11px] text-slate-400">
                        Voye: {dt.dateLabel} · {dt.timeLabel}
                      </p>
                    )}

                    <div className="grid sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={draft.replyAgentName}
                        onChange={(e) =>
                          setSupportDrafts((prev) => ({
                            ...prev,
                            [msg.id]: { ...draft, replyAgentName: e.target.value },
                          }))
                        }
                        placeholder="Non Ajan k ap reponn nan..."
                        className="h-10 px-3 rounded-xl border border-slate-200 bg-white"
                      />
                      <input
                        type="text"
                        value={draft.adminReply}
                        onChange={(e) =>
                          setSupportDrafts((prev) => ({
                            ...prev,
                            [msg.id]: { ...draft, adminReply: e.target.value },
                          }))
                        }
                        placeholder="Ekri repons ajan an bay kliyan an..."
                        className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReplySupportMessage(msg)}
                        className="h-9 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] font-extrabold flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Voye Repons bay Kliyan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRecordToDelete({
                            kind: 'support',
                            id: msg.id,
                            label: `Mesaj ${msg.userName}`,
                          })
                        }
                        className="h-9 px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Efase Fich</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 6. Mesaj Disiplin */}
      {(subTab === 'all' || subTab === 'discipline') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Mesaj Disiplin &amp; Avètisman Reta
              </h2>
            </div>
            <button
              type="button"
              onClick={handleFillDisciplineTemplate}
              className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold"
            >
              Ranpli Modèl Avètisman Reta
            </button>
          </div>

          <form onSubmit={(e) => void handleSendDiscipline(e)} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">Chwazi Kliyan</label>
                <select
                  value={discClientId}
                  onChange={(e) => setDiscClientId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {clientUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">
                  Non Ajan ki Voye Mesaj la
                </label>
                <input
                  type="text"
                  required
                  value={discAgentName}
                  onChange={(e) => setDiscAgentName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <textarea
              required
              rows={3}
              value={discMessage}
              onChange={(e) => setDiscMessage(e.target.value)}
              placeholder="Ekri mesaj disiplin pou kliyan an..."
              className="w-full p-3 rounded-xl border border-slate-200 text-xs"
            />

            <button
              type="submit"
              disabled={!discClientId}
              className="h-11 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Voye Mesaj Disiplin bay Kliyan an</span>
            </button>
          </form>

          {disciplineMessages.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {disciplineMessages.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B2241] truncate">
                      {m.targetUserName} · {m.agentName}
                    </p>
                    <p className="text-slate-600 truncate">{m.message}</p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-lg font-bold shrink-0 ${
                      m.acknowledged ? 'bg-emerald-100 text-[#137A4B]' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {m.acknowledged ? 'Kliyan Aksepte' : 'Poko Li'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6B. Jere Mesaj Defilan Anlè Sit la */}
      {(subTab === 'all' || subTab === 'ticker') && (
        <section className="bg-white rounded-3xl border-2 border-[#dc2626]/25 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#dc2626] text-[#f39c12] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  📢 Jere Mesaj Defilan Anlè Sit la
                </h2>
                <p className="text-xs text-slate-600">
                  Modifye, ranplase, oswa kache banyè wouj ki ap pase an won tout anlè tèt sit la.
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                tickerVisible
                  ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {tickerVisible ? '✅ Banyè Aktif Anlè Sit la' : '🙈 Banyè a Kache Kounye a'}
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="admin-ticker-input"
              className="block text-xs font-bold text-[#0B2241]"
            >
              Mesaj Aktyèl Banyè Defilan an :
            </label>
            <textarea
              id="admin-ticker-input"
              rows={3}
              value={tickerDraft}
              onChange={(e) => setTickerDraft(e.target.value)}
              placeholder={DEFAULT_TICKER_MESSAGE}
              className="w-full p-3.5 rounded-2xl border border-slate-300 focus:border-[#0B2241] focus:outline-none text-xs sm:text-sm font-medium text-slate-900 bg-slate-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const trimmed = tickerDraft.trim();
                if (!trimmed) {
                  showToast('Tanpri ekri yon mesaj anvan ou sove li.');
                  return;
                }
                const saved = saveTickerConfig({ message: trimmed, visible: true });
                setTickerDraft(saved.message);
                setTickerVisible(saved.visible);
                showToast('✅ Nouvo mesaj defilan an pibliye tout anlè sit la epi sove!');
              }}
              className="h-11 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors"
            >
              <span>✅ Mete Nouvo Mesaj la</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const saved = saveTickerConfig({
                  message: tickerDraft.trim() || DEFAULT_TICKER_MESSAGE,
                  visible: false,
                });
                setTickerVisible(saved.visible);
                showToast('🗑️ Banyè defilan an efase / kache tanporèman anlè sit la.');
              }}
              className="h-11 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors"
            >
              <span>🗑️ Efase / Kache Banyè a</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const restored = resetTickerConfig();
                setTickerDraft(restored.message);
                setTickerVisible(restored.visible);
                showToast('🔄 Mesaj Sekirite ofisyèl Fòtres la remèt anlè sit la!');
              }}
              className="h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors"
            >
              <span>🔄 Remèt Mesaj Sekirite a</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-left">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B2241]">
                🎄 Jesyon Tèm &amp; Dekorasyon Sezon (Nwèl / Desanm 2026)
              </h3>
              <p className="text-xs text-slate-600">
                Aktive dekorasyon Tonton Nwèl ak sapin limyè abdenwèl yo oubyen efase l pou retounen nan tèm nòmal la.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={togglingChristmasBanner || !christmasBannerEnabled}
                onClick={() => void handleSetChristmasBanner(false)}
                className="h-10 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold transition-colors"
              >
                Efase Dekorasyon Nwèl la (Retounen nan Tèm Nòmal)
              </button>
              <button
                type="button"
                disabled={togglingChristmasBanner || christmasBannerEnabled}
                onClick={() => void handleSetChristmasBanner(true)}
                className="h-10 px-4 rounded-xl bg-[#065F46] hover:bg-[#047857] disabled:opacity-50 text-[#FDE68A] border border-[#D4AF37]/70 text-xs font-extrabold transition-colors"
              >
                Aktive Dekorasyon Nwèl
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 6B-bis. Kontwòl & Disiplin Sòl Fòtres (Siprime Kliyan Malonèt & Libere Plas) */}
      {(subTab === 'all' || subTab === 'sol_fotres') && (
        <section className="bg-white rounded-3xl border-2 border-[#064E3B]/25 p-6 shadow-xs space-y-4 text-left no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                Sòl Fòtres · 15 Plas Pa Gwoup · 5% Frè Biwo
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                🤝 Kontwòl &amp; Disiplin Sòl Fòtres ({solMemberships.length} Manm Aktif)
              </h2>
              <p className="text-xs text-slate-600">
                Tout kliyan ki gen <strong>2 jou reta oswa plis</strong> parèt an wouj. Sèl Administrasyon ki gen dwa siprime kliyan malonèt la, mete l sou Lis Nwa epi libere plas la.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={solPlanFilter}
                onChange={(e) => setSolPlanFilter(e.target.value as 'ALL' | SolPlanId)}
                className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#0B2241]"
              >
                <option value="ALL">Tout Plan Sòl yo</option>
                {SOL_PLANS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={solSearch}
                onChange={(e) => setSolSearch(e.target.value)}
                placeholder="Chèche non, telefòn, plas..."
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs text-[#0B2241]"
              />
            </div>
          </div>

          {/* Silent Admin Seat #1 Daily Payment Tracker */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Suivi Silansye Plas #1 (Rekòmandasyon Biwo)
                </p>
                <p className="text-xs text-slate-600">
                  Plas #1 an rezève an silans pou administrasyon an nan chak gwoup. Make pèman
                  chak jou a la a pou kontwole avansman sik 8 jou a.
                </p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-left">
              {SOL_PLANS.map((plan) => {
                const seat1Rows = solPayments.filter(
                  (p) => p.planId === plan.id && Number(p.seatNumber) === 1
                );
                const daysPaidCount = seat1Rows.length;
                const totalPaidGoud = seat1Rows.reduce(
                  (sum, p) => sum + Number(p.amountGoud || 0),
                  0
                );
                const busy = solSeat1BusyPlanId === plan.id;
                return (
                  <div
                    key={plan.id}
                    className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 text-left"
                  >
                    <p className="text-xs font-extrabold text-[#0B2241]">{plan.label}</p>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      Plas #1 · <strong>{daysPaidCount}</strong> jou (
                      {formatGoud(totalPaidGoud)} G)
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setSolSeat1BusyPlanId(plan.id);
                        void adminMarkSeat1DailyPaymentAtomic({ planId: plan.id })
                          .then((res) => {
                            showToast(
                              `✅ Plas #1 (${plan.label}) anrejistre: ${res.daysPaidCount} jou (${formatGoud(res.totalPaidGoud)} G).`
                            );
                          })
                          .catch((err) => {
                            showToast(
                              err instanceof Error
                                ? err.message
                                : 'Erè pandan anrejistreman Plas #1 an.'
                            );
                          })
                          .finally(() => setSolSeat1BusyPlanId(null));
                      }}
                      className="w-full h-8 px-2.5 rounded-lg bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-[11px] font-extrabold disabled:opacity-60"
                    >
                      {busy ? 'Ap make...' : 'Make Pèman Chak Jou (+1 Jou)'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {(() => {
            const q = solSearch.trim().toLowerCase();
            const rows = solMemberships.filter((m) => {
              if (solPlanFilter !== 'ALL' && m.planId !== solPlanFilter) return false;
              if (!q) return true;
              return (
                m.fullName.toLowerCase().includes(q) ||
                m.phone.toLowerCase().includes(q) ||
                `#${m.seatNumber}`.includes(q) ||
                (m.clientCode || '').toLowerCase().includes(q)
              );
            });

            if (rows.length === 0) {
              return (
                <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left">
                  Poko gen manm Sòl Fòtres nan kategori sa a.
                </p>
              );
            }

            return (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#0B2241] text-white">
                      <th className="py-2.5 px-3 font-extrabold">Kliyan &amp; Avalizè</th>
                      <th className="py-2.5 px-3 font-extrabold">Plan &amp; Plas</th>
                      <th className="py-2.5 px-3 font-extrabold">Pèman Fèt</th>
                      <th className="py-2.5 px-3 font-extrabold">Reta / Disiplin</th>
                      <th className="py-2.5 px-3 font-extrabold">Aksyon Administrasyon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {rows.map((m) => {
                      const plan = getSolPlanById(m.planId);
                      const late = computeSolLateDays(m);
                      const isBusy = solDefaulterBusyId === m.id;
                      return (
                        <tr
                          key={m.id}
                          className={
                            late.isSeverelyLate
                              ? 'bg-red-50 border-l-4 border-l-red-600'
                              : 'hover:bg-slate-50'
                          }
                        >
                          <td className="py-3 px-3">
                            <p className="font-extrabold text-[#0B2241]">{m.fullName}</p>
                            <p className="text-[11px] text-slate-600">
                              {m.phone} · Avalizè: <strong>{m.guarantorName}</strong>
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {m.idType}: {m.idNumber} · {m.businessAddress}
                            </p>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <p className="font-extrabold text-[#137A4B]">{plan.label}</p>
                            <p className="text-[11px] text-slate-600">
                              Plas #{m.seatNumber} · Touche {formatGoud(m.netPayoutGoud)} G
                            </p>
                          </td>
                          <td className="py-3 px-3 tabular-nums">
                            <p className="font-extrabold text-[#0B2241]">
                              {m.daysPaidCount} jou ({formatGoudDecimal(m.totalPaidGoud)} G)
                            </p>
                            <p className="text-[10px] text-slate-500">{m.lastPaymentAtLabel}</p>
                          </td>
                          <td className="py-3 px-3">
                            {late.isSeverelyLate ? (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-red-600 text-white font-extrabold text-[11px]">
                                🚨 {late.lateDays} jou reta (Reta Grav)
                              </span>
                            ) : late.lateDays === 1 ? (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-[11px]">
                                ⏳ 1 jou reta
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 text-[#137A4B] font-bold text-[11px]">
                                ✅ A Jou
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setSolDefaulterBusyId(m.id);
                                void removeSolDefaulterAndFreeSeatAtomic({
                                  membership: m,
                                  adminName: user?.displayName || user?.email || 'Administrasyon',
                                  lateDays: Math.max(2, late.lateDays),
                                })
                                  .then(() => {
                                    showToast(
                                      `🚫 ${m.fullName} siprime nan Sòl la, mete sou Lis Nwa epi Plas #${m.seatNumber} libere!`
                                    );
                                  })
                                  .catch((err) => {
                                    showToast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Erè pandan sipresyon manm Sòl la.'
                                    );
                                  })
                                  .finally(() => setSolDefaulterBusyId(null));
                              }}
                              className="h-9 px-3 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {isBusy
                                  ? 'Ap trete...'
                                  : 'Siprime Kliyan Malonèt & Libere Plas la'}
                              </span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </section>
      )}

      {(subTab === 'all' || subTab === 'sol_fotres' || subTab === 'group') && (
        <SolidarityGroupSection
          mode="admin"
          staffName={profile?.displayName || user?.email || 'Administrasyon Fòtres'}
          staffCode="ADMIN"
          defaultBranch="Biwo Delmas 24"
          onToast={showToast}
        />
      )}

      {/* 6B-ter. Sovgad Otomatik nan Nwaj (Cloud Backups — San Telechajman Lokal) */}
      {(subTab === 'all' || subTab === 'cloud_backup' || subTab === 'audit') && (
        <section className="bg-white rounded-3xl border-2 border-sky-200 p-6 shadow-xs space-y-4 text-left no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 text-left">
            <div className="text-left">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 text-left">
                Sovgad Nwaj Sekirize · San Fichye Telechaje Lokal
              </p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241] text-left">
                ☁️ Sovgad Otomatik nan Sistèm Biwo a ({cloudBackups.length})
              </h2>
              <p className="text-xs text-slate-600 text-left">
                Tout done kliyan, prè, kanè ak Sòl Fòtres yo sovgade otomatikman an silans chak swa nan baz done sekirize biwo a. Okenn fichye CSV oswa JSON pa telechaje sou òdinatè pou pwoteje done yo kont vòl.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cloudBackups.length > 0 && (
                <button
                  type="button"
                  disabled={deletingAllCloudBackups}
                  onClick={() => void handleDeleteAllCloudBackups()}
                  className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{deletingAllCloudBackups ? 'Ap Efase Tout...' : 'Efase Tout Sovgad yo'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={cloudBackupBusy}
                onClick={() => void handleManualCloudBackupNow()}
                className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Cloud className="w-4 h-4" />
                <span>{cloudBackupBusy ? 'Ap Sovgade...' : 'Sovgade nan Nwaj Kounye a'}</span>
              </button>
            </div>
          </div>

          {cloudBackups.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left">
              Pa gen okenn sovgad nan nwaj la kounye a. Peze bouton « Sovgade nan Nwaj Kounye a » pou kreye youn.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
              {cloudBackups.map((bk) => {
                const isDeletingBk = deletingCloudBackupIds.has(bk.id);
                return (
                  <div
                    key={bk.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs text-left flex flex-col justify-between"
                  >
                    <div className="space-y-1.5 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0B2241]">{bk.dateLabel}</span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#137A4B] text-[10px] font-extrabold">
                          {bk.trigger === 'nightly_auto' ? 'Otomatik Chak Swa' : 'Manyèl Admin'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 tabular-nums text-left">
                        Kliyan: <strong>{bk.totalClients}</strong> · Prè: <strong>{bk.totalLoans}</strong> · Sòl: <strong>{bk.totalSolMemberships}</strong>
                      </p>
                      <p className="text-[10px] text-slate-500 text-left">
                        Lè: {bk.timeLabel} · {bk.createdByEmail}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/80 flex justify-start">
                      <button
                        type="button"
                        disabled={isDeletingBk || deletingAllCloudBackups}
                        onClick={() => void handleDeleteSingleCloudBackup(bk)}
                        className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isDeletingBk ? 'Ap efase...' : 'Efase Sovgad sa a'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 6C. Tablo Mache Jounalye (To Dola, Tandans & Konsèy Bòs la) */}
      {(subTab === 'all' || subTab === 'market') && (
        <MarketBulletinAdminPanel
          bulletin={marketBulletinProp}
          publisherName={profile?.displayName || user?.email || 'Administrasyon Fòtres'}
          onShowToast={showToast}
        />
      )}

      {/* 6D. Jesyon Seksyon Temwayaj Kliyan (« Sa Ti Machann Nou Yo Di ») */}
      {(subTab === 'all' || subTab === 'testimonials') && (
        <TestimonialsAdminPanel
          config={testimonialsConfigProp}
          publisherName={profile?.displayName || user?.email || 'Administrasyon Fòtres'}
          onShowToast={showToast}
        />
      )}

      {/* 7. Pataje Sou Gwoup */}
      {(subTab === 'all' || subTab === 'group') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#137A4B]" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              Pataje Sou Gwoup &amp; Piblisite Sponsorize
            </h2>
          </div>

          <form onSubmit={(e) => void handlePublishGroupPost(e)} className="space-y-3">
            <div className="grid sm:grid-cols-3 gap-3">
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as GroupPostCategory)}
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="Anons Jeneral">Anons Jeneral</option>
                <option value="Pwogram Prè">Pwogram Prè</option>
                <option value="Ide Biznis">Ide Biznis</option>
                <option value="Tournoi du Savoir">Tournoi du Savoir</option>
                <option value="Aviz Enpòtan">Aviz Enpòtan</option>
                <option value="Piblisite Sponsorize">Piblisite Sponsorize</option>
              </select>

              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Tit anons lan..."
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />

              <select
                value={postDuration}
                onChange={(e) => setPostDuration(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="24 Èdtan">24 Èdtan</option>
                <option value="3 Jou">3 Jou</option>
                <option value="7 Jou">7 Jou</option>
                <option value="1 Mwa">1 Mwa</option>
                <option value="Pèmanan">Pèmanan</option>
              </select>
            </div>

            <textarea
              required
              rows={3}
              value={postMessage}
              onChange={(e) => setPostMessage(e.target.value)}
              placeholder="Mesaj ofisyèl oswa piblisite..."
              className="w-full p-3 rounded-xl border border-slate-200 text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postPinned}
                    onChange={(e) => setPostPinned(e.target.checked)}
                  />
                  <span>Epingle anlè gwoup la</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postSponsored}
                    onChange={(e) => setPostSponsored(e.target.checked)}
                  />
                  <span>Piblisite Sponsorize</span>
                </label>
                <label className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                  {postImagePreview ? 'Imaj chaje ✓' : '+ Ajoute Imaj'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePostImageUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold"
              >
                Pibliye Sou Gwoup la
              </button>
            </div>
          </form>

          {groupPosts.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {groupPosts.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#0B2241] truncate">
                      [{p.category}] {p.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteGroupPost(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 font-bold shrink-0"
                  >
                    Siprime
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 8. Kliyan */}
      {(subTab === 'all' || subTab === 'clients') && (() => {
        const isClientUpToDate = (status?: ClientStandingStatus) =>
          !status || status === '🟢 A Jou' || status === '🟢 Fidèl';
        const isClientLate = (status?: ClientStandingStatus) =>
          status === '🔴 Reta' || status === '🟡 Reta' || status === '🔴 Lis Nwa';

        const upToDateCount = clientUsers.filter((c) => isClientUpToDate(c.clientStatus)).length;
        const lateCount = clientUsers.filter((c) => isClientLate(c.clientStatus)).length;
        const filteredClients = clientUsers.filter((c) => {
          if (clientStatusFilter === 'A_JOU') return isClientUpToDate(c.clientStatus);
          if (clientStatusFilter === 'RETA') return isClientLate(c.clientStatus);
          return true;
        });

        return (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0B2241]" />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  Kliyan Resan (Fennèt {clientUsers.length} · Total Atomik:{' '}
                  {Math.max(clientUsers.length, caissesCounters.totalClientsCount).toLocaleString('en-US')})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Filtre kliyan ki A Jou oswa ki an Reta. (Sovgad fèt otomatikman nan nwaj la).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('scalable')}
                className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Chèche Tout Kliyan (20–50/paj)</span>
              </button>
            </div>
          </div>

          {/* Filtres Clients: Tout / 🟢 A Jou / 🔴 Reta */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setClientStatusFilter('ALL')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
                clientStatusFilter === 'ALL'
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Tout Kliyan ({clientUsers.length})
            </button>
            <button
              type="button"
              onClick={() => setClientStatusFilter('A_JOU')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
                clientStatusFilter === 'A_JOU'
                  ? 'bg-[#137A4B] text-white border-[#137A4B]'
                  : 'bg-emerald-50 text-[#137A4B] border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              🟢 A Jou ({upToDateCount})
            </button>
            <button
              type="button"
              onClick={() => setClientStatusFilter('RETA')}
              className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
                clientStatusFilter === 'RETA'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
              }`}
            >
              🔴 Reta ({lateCount})
            </button>
          </div>

          {filteredClients.length === 0 ? (
            <p className="text-xs text-slate-500">
              Pa gen okenn kliyan nan filtè sa a pou kounye a.
            </p>
          ) : (() => {
            const visibleClientUids = filteredClients.map((c) => c.uid);
            const allClientsSelected =
              visibleClientUids.length > 0 &&
              visibleClientUids.every((uid) => selectedClientUids.has(uid));
            const selectedVisibleUids = visibleClientUids.filter((uid) =>
              selectedClientUids.has(uid)
            );
            return (
              <div className="space-y-3">
                {/* Batch & Rapid Sequential Deletion Controls for Clients */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmBatchClients(false);
                        if (allClientsSelected) {
                          setSelectedClientUids(new Set());
                        } else {
                          setSelectedClientUids(new Set(visibleClientUids));
                        }
                      }}
                      className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-extrabold text-[#0B2241] inline-flex items-center gap-1.5"
                    >
                      {allClientsSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#137A4B]" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        {allClientsSelected
                          ? `Deseleksyone Tout (${visibleClientUids.length})`
                          : `Chwazi Tout (${visibleClientUids.length})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setClientRapidDeleteMode((v) => !v);
                        setConfirmInlineClientUid(null);
                      }}
                      className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                        clientRapidDeleteMode
                          ? 'bg-amber-500 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                      title="Siprime kliyan yo younn dèyè lòt ak 1 sèl klik"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {clientRapidDeleteMode
                          ? '⚡ Mòd Siprime 1-Klik: AKTIF'
                          : '⚡ Mòd Siprime 1-Klik'}
                      </span>
                    </button>
                  </div>

                  {selectedVisibleUids.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {confirmBatchClients ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                          <span className="text-[11px] font-extrabold text-red-800">
                            Siprime {selectedVisibleUids.length} kliyan nèt?
                          </span>
                          <button
                            type="button"
                            disabled={clientBatchBusy}
                            onClick={() => void handleBatchDeleteClients(selectedVisibleUids)}
                            className="h-7 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                          >
                            {clientBatchBusy ? 'Ap siprime...' : 'Konfime Siprime Tout'}
                          </button>
                          <button
                            type="button"
                            disabled={clientBatchBusy}
                            onClick={() => setConfirmBatchClients(false)}
                            className="h-7 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={clientBatchBusy}
                          onClick={() => {
                            if (clientRapidDeleteMode) {
                              void handleBatchDeleteClients(selectedVisibleUids);
                            } else {
                              setConfirmBatchClients(true);
                            }
                          }}
                          className="h-8 px-3.5 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {clientBatchBusy
                              ? 'Ap siprime...'
                              : `🗑️ Siprime Sa M Chwazi Yo Yon Sèl Kou (${selectedVisibleUids.length})`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  {filteredClients.map((client) => {
                    const currentStanding: ClientStandingStatus = client.clientStatus || '🟢 A Jou';
                    const clientCode = client.clientCode || generateClientCode(client.uid);
                    const clientPhoneDigits = (client.phoneNormalized || client.phone || '').replace(/\D/g, '');
                    const matchedIdArchive = idArchiveEntries.find(
                      (e) =>
                        e.userId === client.uid ||
                        e.clientCode === clientCode ||
                        (clientPhoneDigits.length >= 7 &&
                          (e.phoneNormalized || e.phone || '').replace(/\D/g, '') === clientPhoneDigits)
                    );
                    const isChecked = selectedClientUids.has(client.uid);
                    const isDeletingThis = deletingClientUids.has(client.uid);
                    return (
                      <div
                        key={client.uid}
                        className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                          isChecked ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setConfirmBatchClients(false);
                              setSelectedClientUids((prev) => {
                                const next = new Set(prev);
                                if (next.has(client.uid)) next.delete(client.uid);
                                else next.add(client.uid);
                                return next;
                              });
                            }}
                            aria-label={`Chwazi ${client.displayName}`}
                            className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer shrink-0"
                          />
                          {matchedIdArchive?.idPhotoPreview && (
                            <button
                              type="button"
                              onClick={() => setInspectedIdArchive(matchedIdArchive)}
                              title={`Gade ${matchedIdArchive.idType} kliyan an`}
                              className="shrink-0 overflow-hidden rounded-xl border border-slate-300 bg-white hover:border-[#0B2241]"
                            >
                              <img
                                src={matchedIdArchive.idPhotoPreview}
                                alt={`Pyès ${client.displayName}`}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-12 w-16 object-cover"
                              />
                            </button>
                          )}
                          <div>
                            <p className="font-extrabold text-[#0B2241] flex flex-wrap items-center gap-1.5">
                              <span>{client.displayName}</span>
                              <span className="text-[11px] font-mono-tabular text-[#137A4B]">
                                {clientCode}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-extrabold">
                                {currentStanding}
                              </span>
                            </p>
                            <p className="text-slate-500 mt-0.5">
                              {client.email} {client.phone ? `· ${client.phone} ` : ''}·{' '}
                              {client.zone || 'Delmas 24'} · Debloke:{' '}
                              {formatGoud(client.totalLoanDisbursed)} G · Vèsman:{' '}
                              {formatGoud(client.totalPaymentsMade)} G
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {matchedIdArchive && (
                            <button
                              type="button"
                              onClick={() => setInspectedIdArchive(matchedIdArchive)}
                              className="h-8 px-2.5 rounded-lg bg-sky-50 border border-sky-200 text-[#0B2241] hover:bg-sky-100 font-bold flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Pyès {matchedIdArchive.idType}</span>
                            </button>
                          )}
                          {(['🟢 A Jou', '🔴 Reta', '🟢 Fidèl', '🔴 Lis Nwa'] as ClientStandingStatus[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => void handleUpdateClientStatus(client, st)}
                                className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold transition-colors ${
                                  currentStanding === st
                                    ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {st}
                              </button>
                            )
                          )}
                          {!clientRapidDeleteMode && confirmInlineClientUid === client.uid ? (
                            <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-1.5 py-0.5">
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => void handleDeleteSingleClientInline(client)}
                                className="h-7 px-2.5 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                              >
                                {isDeletingThis ? '...' : 'Konfime'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => setConfirmInlineClientUid(null)}
                                className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isDeletingThis}
                              onClick={() => {
                                if (clientRapidDeleteMode) {
                                  void handleDeleteSingleClientInline(client);
                                } else {
                                  setConfirmInlineClientUid(client.uid);
                                }
                              }}
                              className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {isDeletingThis
                                  ? '...'
                                  : clientRapidDeleteMode
                                    ? 'Efase 1-Klik'
                                    : 'Siprime'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </section>
        );
      })()}

      {/* 8b. Suivi Etap pa Etap Prè (Tès -> Anketè Teren -> Administrasyon + Dat/Lè Retrè) */}
      {(subTab === 'all' || subTab === 'workflow') && (
        <LoanWorkflowDashboard
          loanApplications={loanApplications}
          staffName="Direksyon Administrasyon"
          canAdminApprove={true}
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* 8b-bis. Suivi Kalandriye & Alèt Peman + Apwobasyon Ralonj Top-Up */}
      {(subTab === 'all' || subTab === 'repayment_calendar') && (
        <AdminRepaymentCalendarAndTopUpPanel
          users={users}
          loanApplications={loanApplications}
          loanPayments={loanPayments}
          blacklistEntries={blacklistEntries}
          topUpRequests={loanTopUpRequests}
          onShowToast={(msg) => showToast(msg)}
        />
      )}

      {/* 8c. Sistèm Jesyon Lis Nwa (Blacklist) & Regilarizasyon / Randevou */}
      {(subTab === 'all' || subTab === 'blacklist') && (
        <div className="space-y-3 text-left">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex flex-wrap items-center justify-between gap-3 text-left no-print">
            <div className="space-y-0.5 text-left">
              <p className="text-xs font-extrabold text-[#0B2241] flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#f39c12]" />
                <span>Kòd Aksè Ofisyèl Seksyon « Lis Nwa » (Pou Direksyon Administrasyon)</span>
              </p>
              <p className="text-[11px] text-slate-600">
                Ou konekte kòm Administratè, kidonk Lis Nwa a debloke otomatikman. Klike sou bouton sa a si w bezwen wè oswa kopye modpas la.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-left">
              {showBlacklistCode && (
                <span className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 font-mono text-xs font-extrabold text-[#0B2241]">
                  fotres2026
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowBlacklistCode((prev) => !prev)}
                className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#13325b] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{showBlacklistCode ? 'Kache Kòd la' : '🔑 Wè / Kopye Kòd Lis Nwa'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    void navigator.clipboard.writeText('fotres2026');
                    setCopiedBlacklistCode(true);
                    setShowBlacklistCode(true);
                    showToast('Kòd Lis Nwa a (fotres2026) kopye!');
                    window.setTimeout(() => setCopiedBlacklistCode(false), 2500);
                  } catch {
                    setShowBlacklistCode(true);
                  }
                }}
                className="h-9 px-3.5 rounded-xl border border-[#0B2241]/25 bg-white hover:bg-slate-50 text-[#0B2241] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedBlacklistCode ? 'Kopye ✓' : 'Kopye Kòd la'}</span>
              </button>
            </div>
          </div>

          <BlacklistAdminPanel
            blacklistEntries={blacklistEntries}
            blacklistAppointments={blacklistAppointments}
            users={clientUsers}
            loanApplications={loanApplications}
            loanPayments={loanPayments}
            staffName="Direksyon Administrasyon"
            staffCode={activeAgentContract?.agentCode || 'ADMIN'}
            autoUnlock={true}
            onToast={(msg) => showToast(msg)}
          />
        </div>
      )}

      {/* 9. Anrejistreman Ajan Otorize (Aksè Gmail) + Tablo Pèfòmans + Kontra Anplwaye */}
      {(subTab === 'all' || subTab === 'agents') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6 text-left no-print">
          {/* 9A. Anrejistreman & Jesyon Ajan Otorize (Aksè Gmail) */}
          <div className="p-5 rounded-2xl border-2 border-[#0B2241]/15 bg-slate-50/70 space-y-4 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Kontwòl Aksè Gmail &amp; Konfidansyalite Gichè
                </p>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  🔐 Anrejistreman &amp; Jesyon Ajan Otorize ({authorizedAgents.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Sèl ajan ki gen kont Gmail yo anrejistre isit la ki ka antre nan Gichè Ajan
                  Biwo a. Non konplè ajan an rete anndan espas Administrasyon an sèlman.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (authAgentBusy) return;
                setAuthAgentBusy(true);
                setAuthAgentFeedback(null);
                void authorizeAgentInFirestore({
                  fullName: authAgentFullName,
                  email: authAgentEmail,
                  agentCode: authAgentCode,
                  zone: authAgentZone,
                  role: authAgentRole,
                  phone: authAgentPhone,
                })
                  .then((created) => {
                    setAuthAgentFullName('');
                    setAuthAgentEmail('');
                    setAuthAgentCode('');
                    setAuthAgentPhone('');
                    setAuthAgentFeedback({
                      type: 'ok',
                      text: `✅ Ajan ${created.agentCode} (${created.zone}) otorize pou konekte ak ${created.email}.`,
                    });
                    showToast(`✅ Ajan ${created.agentCode} otorize!`);
                  })
                  .catch((err) => {
                    setAuthAgentFeedback({
                      type: 'err',
                      text:
                        err instanceof Error
                          ? err.message
                          : 'Erè pandan otorizasyon ajan an.',
                    });
                  })
                  .finally(() => setAuthAgentBusy(false));
              }}
              className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Non Konplè Ajan an (Entèn Sèlman)
                </label>
                <input
                  type="text"
                  required
                  value={authAgentFullName}
                  onChange={(e) => setAuthAgentFullName(e.target.value)}
                  placeholder="Egzanp : Jean Baptiste"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-[#0B2241]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Adrès Gmail Otorize Ajan an
                </label>
                <input
                  type="email"
                  required
                  value={authAgentEmail}
                  onChange={(e) => setAuthAgentEmail(e.target.value)}
                  placeholder="ajan01@gmail.com"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-[#0B2241]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Kòd Ajan (Piblik nan Gichè)
                </label>
                <input
                  type="text"
                  required
                  value={authAgentCode}
                  onChange={(e) => setAuthAgentCode(e.target.value.toUpperCase())}
                  placeholder="KESYE-01 oswa ANKETE-01"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-[#0B2241]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Biwo Travay
                </label>
                <select
                  value={authAgentZone}
                  onChange={(e) => setAuthAgentZone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B2241]"
                >
                  <option value="Delmas 24">Dèlma 24 (Delmas 24)</option>
                  <option value="Delmas 30">Dèlma 30 (Delmas 30)</option>
                  <option value="Solino">Solino</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Wòl Ajan an (Separasyon Kesye vs Anketè)
                </label>
                <select
                  value={authAgentRole}
                  onChange={(e) => setAuthAgentRole(e.target.value as AuthorizedAgentRole)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B2241]"
                >
                  <option value="Kesye Biwo">Ajan Kesye Biwo (egz: KESYE-01)</option>
                  <option value="Anketè Teren">Ajan Anketè Teren (egz: ANKETE-01)</option>
                  <option value="Toulede">Toulede (Biwo &amp; Teren)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Telefòn (Opsyonèl)
                </label>
                <input
                  type="text"
                  value={authAgentPhone}
                  onChange={(e) => setAuthAgentPhone(e.target.value)}
                  placeholder="Egz: 4448-4688"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-[#0B2241]"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={authAgentBusy}
                  className="h-10 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{authAgentBusy ? 'Ap anrejistre...' : 'Ajoute & Otorize Ajan sa a'}</span>
                </button>
                {authAgentFeedback && (
                  <span
                    className={`text-xs font-bold ${
                      authAgentFeedback.type === 'ok' ? 'text-[#137A4B]' : 'text-red-600'
                    }`}
                  >
                    {authAgentFeedback.text}
                  </span>
                )}
              </div>
            </form>

            {authorizedAgents.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 rounded-xl bg-white border border-slate-200">
                Poko gen ajan otorize pa Gmail. Ajoute premye ajan an pi wo a.
              </p>
            ) : (
              <div className="grid md:grid-cols-2 gap-3 text-left">
                {authorizedAgents.map((ag) => (
                  <div
                    key={ag.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                      ag.active
                        ? 'bg-white border-slate-200'
                        : 'bg-red-50/50 border-red-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-[#0B2241]">
                          {ag.fullName}{' '}
                          <span className="font-mono text-[#137A4B]">({ag.agentCode})</span>
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {ag.email} · {ag.zone} · {ag.role}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                          ag.active
                            ? 'bg-emerald-100 text-[#137A4B]'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {ag.active ? 'Aktif' : 'Retire'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {ag.active ? (
                        <button
                          type="button"
                          onClick={() => {
                            void revokeAgentInFirestore(ag.id)
                              .then(() => showToast(`🚫 Aksè ${ag.agentCode} retire.`))
                              .catch((err) =>
                                showToast(err instanceof Error ? err.message : 'Erè.')
                              );
                          }}
                          className="h-8 px-3 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"
                        >
                          Retire Aksè Gmail
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            void reactivateAgentInFirestore(ag.id)
                              .then(() => showToast(`✅ Aksè ${ag.agentCode} reyaktive.`))
                              .catch((err) =>
                                showToast(err instanceof Error ? err.message : 'Erè.')
                              );
                          }}
                          className="h-8 px-3 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-[#137A4B] font-bold"
                        >
                          Reyaktive Aksè
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={suppressingAgentKey === ag.id}
                        onClick={() => {
                          setSuppressingAgentKey(ag.id);
                          void suppressAndBlockAgentAtomic({
                            authorizedAgent: ag,
                            allAuthorizedAgents: authorizedAgents,
                            allAgentContracts: agentContracts,
                          })
                            .then(() => {
                              showToast(
                                `🚫 Ajan ${ag.agentCode} (${ag.email}) siprime epi bloke nèt nan tout sistèm nan!`
                              );
                            })
                            .catch((err) =>
                              showToast(err instanceof Error ? err.message : 'Erè pandan sipresyon an.')
                            )
                            .finally(() => setSuppressingAgentKey(null));
                        }}
                        className="h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <Lock className="w-3 h-3" />
                        <span>
                          {suppressingAgentKey === ag.id
                            ? 'Ap Bloke...'
                            : 'Bloke Aksè'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={permanentDeletingBusy}
                        onClick={() =>
                          setPermanentDeleteTarget({
                            label: `${ag.fullName} (${ag.agentCode})`,
                            email: ag.email,
                            agentCode: ag.agentCode,
                            authorizedAgent: ag,
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Siprime Ajan Nèt</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 9A-2. Lis Ajan Siprime / Bloke (Admin-Only Re-activation) */}
            <div className="pt-4 border-t border-slate-200 space-y-3 text-left">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#dc2626]">
                  🚫 Lis Ajan Siprime / Bloke ({blockedAgents.length})
                </h3>
                <p className="text-xs text-slate-600">
                  Okenn Gmail oswa Kòd Ajan ki nan lis sa a pa ka rekonekte nan Gichè Ajan an.
                  Administratè a sèlman ka re-aktive yo isit la.
                </p>
              </div>

              {blockedAgents.length === 0 ? (
                <p className="text-xs text-slate-500 p-3 rounded-xl bg-white border border-slate-200">
                  Pa gen okenn ajan ki bloke nan moman an.
                </p>
              ) : (
                <div className="grid md:grid-cols-2 gap-3 text-left">
                  {blockedAgents.map((blk) => (
                    <div
                      key={blk.id}
                      className="p-3.5 rounded-xl border-2 border-red-200 bg-red-50/70 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-[#0B2241]">
                            {blk.fullName}{' '}
                            <span className="font-mono text-[#dc2626]">({blk.agentCode})</span>
                          </p>
                          <p className="text-[11px] text-slate-700">
                            {blk.email} · {blk.zone} · {blk.role}
                          </p>
                          <p className="text-[11px] text-red-700 mt-0.5">
                            Bloke: {blk.blockedAtLabel}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-[#dc2626] text-white text-[10px] font-extrabold">
                          BLOKE
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={reactivatingBlockedId === blk.id}
                          onClick={() => {
                            setReactivatingBlockedId(blk.id);
                            void reactivateBlockedAgentAtomic(blk)
                              .then((restored) => {
                                showToast(
                                  `✅ Ajan ${restored.agentCode} (${restored.email}) re-aktive avèk siksè!`
                                );
                              })
                              .catch((err) =>
                                showToast(err instanceof Error ? err.message : 'Erè pandan re-aktivasyon.')
                              )
                              .finally(() => setReactivatingBlockedId(null));
                          }}
                          className="h-8 px-3 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {reactivatingBlockedId === blk.id
                              ? 'Ap Re-aktive...'
                              : 'Re-aktive / Re-anrejistre Ajan sa a'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={permanentDeletingBusy}
                          onClick={() =>
                            setPermanentDeleteTarget({
                              label: `${blk.fullName} (${blk.agentCode})`,
                              email: blk.email,
                              agentCode: blk.agentCode,
                              blockedAgent: blk,
                            })
                          }
                          className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Siprime Ajan Nèt</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 9B. Tablo Pèfòmans Kòd Ajan yo */}
          {(() => {
            const codeMap = new Map<
              string,
              {
                agentCode: string;
                fullName: string;
                zone: string;
                solClientsCount: number;
                solPaymentsCount: number;
                solVolumeGoud: number;
                fieldLoansCount: number;
              }
            >();
            for (const ag of authorizedAgents) {
              codeMap.set(ag.agentCode, {
                agentCode: ag.agentCode,
                fullName: ag.fullName,
                zone: ag.zone,
                solClientsCount: 0,
                solPaymentsCount: 0,
                solVolumeGoud: 0,
                fieldLoansCount: 0,
              });
            }
            for (const m of solMemberships) {
              const code = (m.enrolledByAgentCode || '').trim().toUpperCase();
              if (!code) continue;
              const prev = codeMap.get(code) || {
                agentCode: code,
                fullName: 'Kòd Ajan',
                zone: '-',
                solClientsCount: 0,
                solPaymentsCount: 0,
                solVolumeGoud: 0,
                fieldLoansCount: 0,
              };
              prev.solClientsCount += 1;
              codeMap.set(code, prev);
            }
            for (const p of solPayments) {
              const code = (p.recordedByCode || '').trim().toUpperCase();
              if (!code || code === 'ADMIN') continue;
              const prev = codeMap.get(code) || {
                agentCode: code,
                fullName: 'Kòd Ajan',
                zone: '-',
                solClientsCount: 0,
                solPaymentsCount: 0,
                solVolumeGoud: 0,
                fieldLoansCount: 0,
              };
              prev.solPaymentsCount += 1;
              prev.solVolumeGoud += Number(p.amountGoud || 0);
              codeMap.set(code, prev);
            }
            for (const app of loanApplications) {
              const code = (app.fieldAgentCode || '').trim().toUpperCase();
              if (!code) continue;
              const prev = codeMap.get(code) || {
                agentCode: code,
                fullName: 'Kòd Ajan',
                zone: app.zone || '-',
                solClientsCount: 0,
                solPaymentsCount: 0,
                solVolumeGoud: 0,
                fieldLoansCount: 0,
              };
              prev.fieldLoansCount += 1;
              codeMap.set(code, prev);
            }
            const perfRows = Array.from(codeMap.values());
            return (
              <div className="space-y-3 text-left">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                    📊 Tablo Pèfòmans Kòd Ajan yo
                  </h3>
                  <p className="text-xs text-slate-500">
                    Swiv konbyen manm Sòl, vèsman ak vizit teren chak Kòd Ajan reyalize.
                  </p>
                </div>
                {perfRows.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    Poko gen aktivite ki anrejistre sou okenn Kòd Ajan.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse min-w-[640px]">
                      <thead>
                        <tr className="bg-[#0B2241] text-white">
                          <th className="py-2.5 px-3 font-extrabold">Kòd Ajan &amp; Non Entèn</th>
                          <th className="py-2.5 px-3 font-extrabold">Zòn</th>
                          <th className="py-2.5 px-3 font-extrabold">Manm Sòl</th>
                          <th className="py-2.5 px-3 font-extrabold">Vèsman Sòl</th>
                          <th className="py-2.5 px-3 font-extrabold">Ankèt Teren</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {perfRows.map((row) => (
                          <tr key={row.agentCode} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-bold text-[#0B2241]">
                              <span className="font-mono text-[#137A4B]">{row.agentCode}</span> ·{' '}
                              {row.fullName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{row.zone}</td>
                            <td className="py-2.5 px-3 tabular-nums font-bold">
                              {row.solClientsCount}
                            </td>
                            <td className="py-2.5 px-3 tabular-nums">
                              {row.solPaymentsCount} ({formatGoud(row.solVolumeGoud)} G)
                            </td>
                            <td className="py-2.5 px-3 tabular-nums font-bold">
                              {row.fieldLoansCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2.5">
              <Briefcase className="w-5 h-5 text-[#f39c12]" />
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  👔 Dosye &amp; Kontra Anplwaye yo (
                  {
                    agentContracts.filter(
                      (ag) => !isTestWitzerAgentName(ag.fullName) && !isLegacyDefaultAjan2026(ag)
                    ).length
                  }
                  )
                </h2>
                <p className="text-[11px] text-slate-500">
                  Kontra ajan biwo ak foto kat ID, selfie verifye pa Sistèm Kontwòl Otomatik Biwo
                  Fòtres Mikro Kredi a, salè {formatGoud(7500)} G (
                  {formatGoud(AGENT_MONTHLY_SALARY_DOLLARS)} Dola Ayisyen/mwa) ak siyati elektronik.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenGuichet && (
                <button
                  type="button"
                  onClick={onOpenGuichet}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#10b981] px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-600"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>🖥️ Louvri Gichè Ajan Biwo</span>
                </button>
              )}
              <button
                type="button"
                disabled={agentResetBusy}
                onClick={() => {
                  setAgentResetBusy(true);
                  void (async () => {
                    try {
                      await purgeWitzerTestAgents(agentContracts);
                      if (onResetCurrentAgent) {
                        await onResetCurrentAgent();
                      }
                      setStatusFeedback(
                        '🚪 Pwofil ajan aktyèl la ak ajan tès yo efase nèt nan memwa ak nan baz done a.'
                      );
                    } catch (err) {
                      setStatusFeedback(
                        err instanceof Error ? err.message : 'Erè pandan reyinisyalizasyon ajan an.'
                      );
                    } finally {
                      setAgentResetBusy(false);
                    }
                  })();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-red-700 disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>
                  {agentResetBusy
                    ? 'Ap Reyinisyalize...'
                    : '🚪 Dekonekte / Retire Ajan Aktyèl la'}
                </span>
              </button>
            </div>
          </div>

          {agentContracts.filter(
            (ag) => !isTestWitzerAgentName(ag.fullName) && !isLegacyDefaultAjan2026(ag)
          ).length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-slate-200 text-left text-xs text-slate-500">
              Poko gen okenn ajan ki siyen kontra angajman &amp; disiplin biwo a.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {agentContracts
                .filter(
                  (ag) => !isTestWitzerAgentName(ag.fullName) && !isLegacyDefaultAjan2026(ag)
                )
                .map((ag) => {
                  const targetUid = ag.agentUid || ag.id;
                  const isCurrentActive = Boolean(
                    activeAgentContract && activeAgentContract.agentUid === targetUid
                  );
                  return (
                    <div
                      key={ag.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-[#0B2241]">
                            {ag.fullName}
                            {isCurrentActive && (
                              <span className="ml-2 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#137A4B]">
                                Aktyèl
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {ag.branch} · Kòd: <span className="font-mono font-bold">{ag.agentCode}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                              ag.faceVerified
                                ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                                : 'bg-red-50 border-red-200 text-red-700'
                            }`}
                          >
                            {ag.faceVerified ? '✅ Sistèm Kontwòl Konfime' : '🚨 Pa Konfime'}
                          </span>
                          <button
                            type="button"
                            disabled={agentResetBusy || suppressingAgentKey === targetUid}
                            onClick={() => {
                              setSuppressingAgentKey(targetUid);
                              setAgentResetBusy(true);
                              void (async () => {
                                try {
                                  await suppressAndBlockAgentAtomic({
                                    agentContract: ag,
                                    allAuthorizedAgents: authorizedAgents,
                                    allAgentContracts: agentContracts,
                                  });
                                  if (isCurrentActive && onResetCurrentAgent) {
                                    await onResetCurrentAgent();
                                  }
                                  setStatusFeedback(
                                    `🚫 Ajan "${ag.fullName}" (${ag.agentCode}) siprime epi bloke nèt nan sistèm nan.`
                                  );
                                } catch (err) {
                                  setStatusFeedback(
                                    err instanceof Error
                                      ? err.message
                                      : 'Erè pandan sipresyon ajan an.'
                                  );
                                } finally {
                                  setSuppressingAgentKey(null);
                                  setAgentResetBusy(false);
                                }
                              })();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-amber-700 disabled:opacity-60"
                          >
                            <Lock className="w-3 h-3" />
                            <span>
                              {suppressingAgentKey === targetUid
                                ? 'Ap Bloke...'
                                : 'Bloke Aksè'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={agentResetBusy || permanentDeletingBusy}
                            onClick={() =>
                              setPermanentDeleteTarget({
                                label: `${ag.fullName} (${ag.agentCode})`,
                                email: ag.agentEmail,
                                agentCode: ag.agentCode,
                                isCurrentActive,
                                agentContract: ag,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#dc2626] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Siprime Ajan Nèt</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white border border-slate-200">
                        <div>
                          <span className="text-slate-500">Telefòn:</span>{' '}
                          <strong className="text-[#0B2241]">{ag.phone}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">CIN:</span>{' '}
                          <strong className="text-[#0B2241] font-mono">{ag.cinNumber}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Salè/Mwa:</span>{' '}
                          <strong className="text-[#10b981] tabular-nums">
                            {formatGoud(ag.monthlySalaryGoud)} G
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Siyen:</span>{' '}
                          <strong className="text-[#0B2241]">{ag.signedAtLabel}</strong>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold text-slate-500">Kat ID</p>
                          <img
                            src={ag.idPhotoPreview}
                            alt="Kat ID Ajan"
                            className="h-20 w-full object-contain rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold text-slate-500">Selfie Ajan</p>
                          <img
                            src={ag.selfiePhotoPreview}
                            alt="Selfie Ajan"
                            className="h-20 w-full object-cover rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold text-slate-500">Siyati Ajan</p>
                          <img
                            src={ag.signatureDataUrl}
                            alt="Siyati Ajan"
                            className="h-20 w-full object-contain rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* 9C. Journal & Swivi Ajan yo (KESYE-01 / ANKETE-01) */}
      {(subTab === 'all' || subTab === 'agent_journal') && (() => {
        const q = journalSearch.trim().toLowerCase();

        interface CashierJournalRow {
          id: string;
          sortMs: number;
          dateLabel: string;
          timeLabel: string;
          agentCode: string;
          officeLabel: string;
          clientLabel: string;
          clientCode: string;
          operationType: string;
          amountGoud: number;
        }

        const toMs = (val: unknown): number => {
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

        const cashierRows: CashierJournalRow[] = [];
        const seenReceiptIds = new Set<string>();

        for (const r of digitalReceipts) {
          const code = (r.agentCode || '').trim().toUpperCase();
          if (!code || code === 'ADMIN') continue;
          seenReceiptIds.add(r.id);
          cashierRows.push({
            id: `rcpt_${r.id}`,
            sortMs: toMs(r.createdAt),
            dateLabel: r.dateLabel || '-',
            timeLabel: r.timeLabel || '-',
            agentCode: code,
            officeLabel: r.branch || 'Biwo Fòtres',
            clientLabel: r.clientName || 'Kliyan Biwo',
            clientCode: r.clientCode || '-',
            operationType: r.operationType || 'Operasyon Biwo',
            amountGoud: Number(r.amount || 0),
          });
        }

        for (const app of loanApplications) {
          const code = (app.createdByAgentCode || '').trim().toUpperCase();
          if (!code) continue;
          if (app.officeReceiptNumber && seenReceiptIds.has(app.officeReceiptNumber)) continue;
          const info = formatTimestampHaiti(app.createdAt);
          cashierRows.push({
            id: `loan_${app.id}`,
            sortMs: toMs(app.createdAt),
            dateLabel: info?.dateLabel || '-',
            timeLabel: info?.timeLabel || '-',
            agentCode: code,
            officeLabel: app.zone || 'Biwo Fòtres',
            clientLabel: app.fullName,
            clientCode: app.clientCode || app.id,
            operationType:
              app.type === 'business_idea' ? 'Enskripsyon Ide Biznis' : 'Enskripsyon Demann Prè',
            amountGoud: Number(app.amount || 0),
          });
        }

        for (const m of solMemberships) {
          const code = (m.enrolledByAgentCode || '').trim().toUpperCase();
          if (!code || code === 'ADMIN') continue;
          const info = formatTimestampHaiti(m.createdAt);
          cashierRows.push({
            id: `solm_${m.id}`,
            sortMs: toMs(m.createdAt),
            dateLabel: info?.dateLabel || '-',
            timeLabel: info?.timeLabel || '-',
            agentCode: code,
            officeLabel: m.businessAddress || 'Biwo Fòtres',
            clientLabel: m.fullName,
            clientCode: m.clientCode || `Plas #${m.seatNumber}`,
            operationType: `Enskripsyon Sòl (${getSolPlanById(m.planId)?.label || m.planId})`,
            amountGoud: Number(m.dailyAmountGoud || 0),
          });
        }

        for (const sp of solPayments) {
          const code = (sp.recordedByCode || '').trim().toUpperCase();
          if (!code || code === 'ADMIN') continue;
          const parts = (sp.paidAtLabel || '').split('·');
          cashierRows.push({
            id: `solp_${sp.id}`,
            sortMs: toMs(sp.createdAt),
            dateLabel: (parts[0] || sp.dateKey || '-').trim(),
            timeLabel: (parts[1] || '-').trim(),
            agentCode: code,
            officeLabel: sp.paymentMethod || 'Biwo Fòtres',
            clientLabel: sp.fullName,
            clientCode: `Plas #${sp.seatNumber}`,
            operationType: 'Vèsman Sòl Fòtres',
            amountGoud: Number(sp.amountGoud || 0),
          });
        }

        const filteredCashierRows = cashierRows
          .filter((row) => {
            if (!q) return true;
            return [
              row.agentCode,
              row.officeLabel,
              row.clientLabel,
              row.clientCode,
              row.operationType,
            ]
              .join(' ')
              .toLowerCase()
              .includes(q);
          })
          .sort((a, b) => b.sortMs - a.sortMs);

        const fieldReports = loanApplications
          .filter(
            (app) =>
              Boolean(
                app.fieldSupervisionAtLabel ||
                  app.fieldHousePhotoUrl ||
                  app.fieldBusinessPhotoUrl
              )
          )
          .filter((app) => {
            if (!q) return true;
            return [
              app.fieldAgentCode,
              app.fieldAgentZone,
              app.fullName,
              app.clientCode,
              app.id,
              app.fieldHomeAddress,
              app.fieldBusinessAddress,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(q);
          })
          .sort((a, b) => {
            const sa = resolveLoanWorkflowStage(a) === 'verifikasyon_administrasyon' ? 0 : 1;
            const sb = resolveLoanWorkflowStage(b) === 'verifikasyon_administrasyon' ? 0 : 1;
            if (sa !== sb) return sa - sb;
            return toMs(b.updatedAt || b.createdAt) - toMs(a.updatedAt || a.createdAt);
          });

        const pendingFieldReportsCount = fieldReports.filter(
          (a) => resolveLoanWorkflowStage(a) === 'verifikasyon_administrasyon'
        ).length;

        return (
          <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5 text-left no-print">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Kontwòl Direksyon Administrasyon An Dirèk
                </p>
                <h2 className="text-base sm:text-xl font-extrabold text-[#0B2241]">
                  📋 Journal &amp; Swivi Ajan yo (KESYE-01 / ANKETE-01)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tout operasyon ajan kesye yo ak tout rapò + foto kay/biznis anketè teren yo
                  parèt isit la an dirèk pa Kòd Ajan sèlman.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 font-extrabold text-[#137A4B] tabular-nums">
                  💳 Operasyon Kesye: {filteredCashierRows.length}
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 font-extrabold text-indigo-800 tabular-nums">
                  🗺️ Rapò Teren: {fieldReports.length} ({pendingFieldReportsCount} ap tann desizyon)
                </span>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'ALL', label: 'Tout Aktivite Ajan yo' },
                    { id: 'KESYE', label: `KESYE-01 · Operasyon Biwo (${filteredCashierRows.length})` },
                    { id: 'ANKETE', label: `ANKETE-01 · Rapò Teren & Foto (${fieldReports.length})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setJournalTabFilter(item.id)}
                    className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border whitespace-nowrap ${
                      journalTabFilter === item.id
                        ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={journalSearch}
                  onChange={(e) => setJournalSearch(e.target.value)}
                  placeholder="Chèche pa Kòd Ajan, Kliyan, FMK..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:border-[#0B2241] focus:outline-none"
                />
              </div>
            </div>

            {/* Panel 1: Aktivite Kesye yo (KESYE-01) */}
            {(journalTabFilter === 'ALL' || journalTabFilter === 'KESYE') && (
              <div className="space-y-3 text-left">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  💳 Aktivite Ajan Kesye Biwo (KESYE-01)
                </h3>
                {filteredCashierRows.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    Poko gen operasyon kesye ki koresponn ak rechèch la.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                      <thead>
                        <tr className="bg-[#0B2241] text-white">
                          <th className="py-2.5 px-3 font-extrabold">Dat</th>
                          <th className="py-2.5 px-3 font-extrabold">Lè Egzak</th>
                          <th className="py-2.5 px-3 font-extrabold">Kòd Ajan &amp; Biwo</th>
                          <th className="py-2.5 px-3 font-extrabold">Kliyan &amp; Kòd</th>
                          <th className="py-2.5 px-3 font-extrabold">Kalite Operasyon</th>
                          <th className="py-2.5 px-3 font-extrabold">Montan (Goud)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {filteredCashierRows.slice(0, 80).map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 tabular-nums text-slate-700">{row.dateLabel}</td>
                            <td className="py-2.5 px-3 tabular-nums font-bold text-[#0B2241]">
                              {row.timeLabel}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="font-mono font-extrabold text-[#137A4B]">
                                {row.agentCode}
                              </span>{' '}
                              <span className="text-slate-500">· {row.officeLabel}</span>
                            </td>
                            <td className="py-2.5 px-3 font-bold text-[#0B2241]">
                              {row.clientLabel}{' '}
                              <span className="font-mono text-[11px] text-slate-500">
                                ({row.clientCode})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{row.operationType}</td>
                            <td className="py-2.5 px-3 tabular-nums font-extrabold text-[#137A4B]">
                              {formatGoudDecimal(row.amountGoud)} G
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Panel 2: Rapò Anketè Teren (ANKETE-01) */}
            {(journalTabFilter === 'ALL' || journalTabFilter === 'ANKETE') && (
              <div className="space-y-3 text-left pt-2 border-t border-slate-100">
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  🗺️ Rapò Anketè Teren (ANKETE-01) &amp; Foto Kay / Biznis
                </h3>
                {fieldReports.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    Poko gen okenn rapò ankèt teren ki soumèt.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {fieldReports.map((app) => {
                      const stage = resolveLoanWorkflowStage(app);
                      const isPendingDecision = stage === 'verifikasyon_administrasyon';
                      const isApproved = stage === 'pre_apwouve_pou_retire';
                      const isBusy = journalActionBusyId === app.id;
                      const agentBadgeCode = app.fieldAgentCode || 'ANKETE-01';
                      const agentBadgeZone = app.fieldAgentZone || app.zone || 'Biwo Fòtres';
                      const curDate =
                        journalPickupDateById[app.id] || app.disbursementDate || haitiNow.dateKey;
                      const curTime =
                        journalPickupTimeById[app.id] || app.disbursementTime || '10:00 AM';
                      const curBranch =
                        journalPickupBranchById[app.id] ||
                        (app.disbursementBranch === 'Biwo Solino'
                          ? 'Biwo Solino'
                          : 'Biwo Delmas 24');

                      return (
                        <div
                          key={app.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3 text-left"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                                  {app.fullName}
                                </span>
                                {app.clientCode && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#0B2241] text-[#FACC15] font-mono text-[11px] font-bold">
                                    {app.clientCode}
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[11px] text-slate-600">
                                  {formatGoud(app.amount)} G
                                </span>
                              </div>
                              <p className="text-xs text-slate-600">
                                Kòd Anketè:{' '}
                                <strong className="font-mono text-[#137A4B]">
                                  {agentBadgeCode}
                                </strong>{' '}
                                · Zòn: <strong>{agentBadgeZone}</strong> · Soumèt:{' '}
                                <strong>{app.fieldSupervisionAtLabel || '-'}</strong>
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${
                                isApproved
                                  ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                                  : isPendingDecision
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  : 'bg-red-50 text-red-700 border-red-200'
                              }`}
                            >
                              {isApproved
                                ? `✅ Prè Apwouve (${app.disbursementDate || ''} ${app.disbursementTime || ''})`
                                : isPendingDecision
                                ? '⏳ Ap Tann Desizyon Admin'
                                : '❌ Dosye Rejte'}
                            </span>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-3 bg-white rounded-xl border border-slate-200 p-3 text-xs">
                            <div className="space-y-1">
                              <p className="font-extrabold text-[#0B2241]">
                                🏠 Enfòmasyon Kay Kliyan an
                              </p>
                              <p className="text-slate-700">
                                Adrès: <strong>{app.fieldHomeAddress || app.address}</strong>
                              </p>
                              <p className="text-slate-700">
                                Dire Rete: <strong>{app.fieldResidenceDuration || '-'}</strong> · Estati:{' '}
                                <strong>{app.fieldHousingStatus || '-'}</strong>
                              </p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-extrabold text-[#0B2241]">
                                🏪 Enfòmasyon Biznis &amp; Rekòmandasyon
                              </p>
                              <p className="text-slate-700">
                                Kalite:{' '}
                                <strong>{app.fieldBusinessLocationType || '-'}</strong> · Zòn/Adrès:{' '}
                                <strong>{app.fieldBusinessAddress || '-'}</strong>
                              </p>
                              <p className="text-slate-700">
                                Rekòmandasyon:{' '}
                                <strong
                                  className={
                                    app.fieldRecommendation === 'Pa Rekòmande (Risk Wo)'
                                      ? 'text-[#dc2626]'
                                      : 'text-[#137A4B]'
                                  }
                                >
                                  {app.fieldRecommendation || 'Rekòmande pou Prè'}
                                </strong>
                                {app.fieldSupervisionNote
                                  ? ` · Konsta: ${app.fieldSupervisionNote}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          {/* Both Field Photos Side-by-Side (Clickable for Full-Size Lightbox) */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
                              <p className="text-[11px] font-extrabold text-[#0B2241]">
                                📸 Foto Kay Kliyan an
                              </p>
                              {app.fieldHousePhotoUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setJournalLightboxPhoto({
                                      title: `Foto Kay Kliyan — ${app.fullName} (${agentBadgeCode})`,
                                      url: app.fieldHousePhotoUrl || '',
                                    })
                                  }
                                  className="block w-full text-left group"
                                >
                                  <img
                                    src={app.fieldHousePhotoUrl}
                                    alt="Foto Kay Kliyan"
                                    className="h-44 w-full rounded-lg object-cover border border-slate-200 group-hover:opacity-90"
                                  />
                                  <span className="mt-1 inline-block text-[10px] font-bold text-indigo-700">
                                    🔍 Klike pou wè foto a an gwo
                                  </span>
                                </button>
                              ) : (
                                <p className="text-xs text-slate-400">Pa gen foto kay</p>
                              )}
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5">
                              <p className="text-[11px] font-extrabold text-[#0B2241]">
                                📸 Foto Biznis Kliyan an
                              </p>
                              {app.fieldBusinessPhotoUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setJournalLightboxPhoto({
                                      title: `Foto Biznis Kliyan — ${app.fullName} (${agentBadgeCode})`,
                                      url: app.fieldBusinessPhotoUrl || '',
                                    })
                                  }
                                  className="block w-full text-left group"
                                >
                                  <img
                                    src={app.fieldBusinessPhotoUrl}
                                    alt="Foto Biznis Kliyan"
                                    className="h-44 w-full rounded-lg object-cover border border-slate-200 group-hover:opacity-90"
                                  />
                                  <span className="mt-1 inline-block text-[10px] font-bold text-indigo-700">
                                    🔍 Klike pou wè foto a an gwo
                                  </span>
                                </button>
                              ) : (
                                <p className="text-xs text-slate-400">Pa gen foto biznis</p>
                              )}
                            </div>
                          </div>

                          {/* Admin-Only Direct Approval / Rejection Actions */}
                          {isPendingDecision && (
                            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-3">
                              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Dat Remiz Kòb *
                                  </label>
                                  <input
                                    type="date"
                                    value={curDate}
                                    onChange={(e) =>
                                      setJournalPickupDateById((prev) => ({
                                        ...prev,
                                        [app.id]: e.target.value,
                                      }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Lè Remiz Kòb *
                                  </label>
                                  <input
                                    type="text"
                                    value={curTime}
                                    onChange={(e) =>
                                      setJournalPickupTimeById((prev) => ({
                                        ...prev,
                                        [app.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="10:00 AM"
                                    className="w-full h-9 px-2.5 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Biwo *
                                  </label>
                                  <select
                                    value={curBranch}
                                    onChange={(e) =>
                                      setJournalPickupBranchById((prev) => ({
                                        ...prev,
                                        [app.id]: e.target.value as
                                          | 'Biwo Delmas 24'
                                          | 'Biwo Solino',
                                      }))
                                    }
                                    className="w-full h-9 px-2.5 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                                  >
                                    <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                                    <option value="Biwo Solino">Biwo Solino</option>
                                  </select>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setJournalActionBusyId(app.id);
                                    void approveLoanDisbursementWithSchedule({
                                      app,
                                      disbursementDate: curDate,
                                      disbursementTime: curTime,
                                      disbursementBranch: curBranch,
                                      adminNote: `Prè valide apre verifikasyon rapò teren (${agentBadgeCode}).`,
                                      approvedBy: profile?.displayName || 'Direction Administration',
                                    })
                                      .then(() => {
                                        showToast(
                                          `✅ Prè ${app.fullName} valide pou ${curDate} a ${curTime} nan ${curBranch}!`
                                        );
                                      })
                                      .catch((err) => {
                                        showToast(
                                          err instanceof Error
                                            ? err.message
                                            : 'Erè pandan validasyon prè a.'
                                        );
                                      })
                                      .finally(() => setJournalActionBusyId(null));
                                  }}
                                  className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span>Valide Prè &amp; Fikse Dat Remiz Kòb</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setJournalActionBusyId(app.id);
                                    void updateLoanStatusAtomic({
                                      app,
                                      nextStatus: 'Pa Kalifye',
                                      adminNote:
                                        'Dosye a rejte pa Direction Administration apre revizyon rapò teren an.',
                                      evaluator: profile?.displayName || 'Direction Administration',
                                      nextFailedAtMs: 0,
                                      workflowStage: 'rejet_final',
                                    })
                                      .then(() => syncRegisteredIdForLoanApp(app, 'Pa Kalifye'))
                                      .then(() => {
                                        showToast(`❌ Dosye ${app.fullName} rejte.`);
                                      })
                                      .catch((err) => {
                                        showToast(
                                          err instanceof Error
                                            ? err.message
                                            : 'Erè pandan rejè dosye a.'
                                        );
                                      })
                                      .finally(() => setJournalActionBusyId(null));
                                  }}
                                  className="h-10 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                                >
                                  <XCircle className="w-4 h-4" />
                                  <span>Rejte Dosye</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })()}

      {/* 10. Achiv Pèmanan Pyès Idantite Kliyan (CIN, Lisans Kondwi, Paspò) */}
      {(subTab === 'all' || subTab === 'id_archive') && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  🪪 Achiv Pyès Idantite Kliyan ({idArchiveEntries.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tout foto <strong>CIN</strong>, <strong>Lisans Kondwi</strong> ak{' '}
                  <strong>Paspò</strong> kliyan yo mete sou sit la oswa nan biwo a rete sere nan
                  espas done Administrasyon an pou toutan.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={idArchiveSyncBusy}
                onClick={() => void handleSyncIdArchive()}
                className="h-9 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${idArchiveSyncBusy ? 'animate-spin' : ''}`} />
                <span>
                  {idArchiveSyncBusy ? 'Ap Senkronize...' : 'Senkronize Ansyen Pyès yo'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('scalable')}
                className="h-9 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Rechèch Sèvè</span>
              </button>
            </div>
          </div>

          {/* Filter Pills & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'ALL', label: `Tout (${idArchiveEntries.length})` },
                  {
                    id: 'CIN',
                    label: `CIN (${idArchiveEntries.filter((e) => e.idType === 'CIN').length})`,
                  },
                  {
                    id: 'Lisans Kondwi',
                    label: `Lisans Kondwi (${idArchiveEntries.filter((e) => e.idType === 'Lisans Kondwi').length})`,
                  },
                  {
                    id: 'Paspò',
                    label: `Paspò (${idArchiveEntries.filter((e) => e.idType === 'Paspò').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIdArchiveFilterType(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    idArchiveFilterType === tab.id
                      ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={idArchiveSearch}
                onChange={(e) => setIdArchiveSearch(e.target.value)}
                placeholder="Chèche non, telefòn, FMK-..., nimewo pyès..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>

          {filteredIdArchiveEntries.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-left text-xs text-slate-500 space-y-2">
              <p>Poko gen okenn foto pyès idantite ki koresponn nan achiv la.</p>
              <button
                type="button"
                onClick={() => void handleSyncIdArchive()}
                className="h-8 px-3 rounded-lg bg-[#0B2241] text-[#FACC15] font-bold text-xs"
              >
                Rale Pyès nan Ansyen Dosye yo
              </button>
            </div>
          ) : (() => {
            const visibleIds = filteredIdArchiveEntries.map((e) => e.id);
            const allVisibleSelected =
              visibleIds.length > 0 && visibleIds.every((id) => selectedIdArchiveIds.has(id));
            return (
              <div className="space-y-3">
                {/* Batch & Rapid Sequential Delete Toolbar for Archive */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteSelectedArchive(false);
                        if (allVisibleSelected) {
                          setSelectedIdArchiveIds(new Set());
                        } else {
                          setSelectedIdArchiveIds(new Set(visibleIds));
                        }
                      }}
                      className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-extrabold text-[#0B2241] inline-flex items-center gap-1.5"
                    >
                      {allVisibleSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#137A4B]" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>
                        {allVisibleSelected
                          ? `Deseleksyone Tout (${visibleIds.length})`
                          : `Chwazi Tout (${visibleIds.length})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIdArchiveRapidDelete((v) => !v);
                        setConfirmDeleteIdArchiveId(null);
                      }}
                      className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                        idArchiveRapidDelete
                          ? 'bg-amber-500 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                      title="Efase pyès yo younn dèyè lòt ak 1 sèl klik"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {idArchiveRapidDelete ? '⚡ Mòd Efase 1-Klik: AKTIF' : '⚡ Mòd Efase 1-Klik'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedIdArchiveIds.size > 0 && (
                      confirmDeleteSelectedArchive ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                          <span className="text-[11px] font-extrabold text-red-800">
                            Efase {selectedIdArchiveIds.size} pyès?
                          </span>
                          <button
                            type="button"
                            disabled={idArchiveBatchBusy}
                            onClick={() => void handleBatchDeleteSelectedIdArchive()}
                            className="h-7 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                          >
                            {idArchiveBatchBusy ? 'Ap efase...' : 'Konfime'}
                          </button>
                          <button
                            type="button"
                            disabled={idArchiveBatchBusy}
                            onClick={() => setConfirmDeleteSelectedArchive(false)}
                            className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={idArchiveBatchBusy}
                          onClick={() => {
                            if (idArchiveRapidDelete) {
                              void handleBatchDeleteSelectedIdArchive();
                            } else {
                              setConfirmDeleteSelectedArchive(true);
                            }
                          }}
                          className="h-8 px-3 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {idArchiveBatchBusy
                              ? 'Ap efase...'
                              : `🗑️ Efase Sa M Chwazi Yo (${selectedIdArchiveIds.size})`}
                          </span>
                        </button>
                      )
                    )}

                    {idArchiveEntries.length > 0 && (
                      confirmDeleteAllArchive ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-400 bg-red-100 px-2.5 py-1">
                          <span className="text-[11px] font-extrabold text-red-900">
                            Efase tout {idArchiveEntries.length} pyès yo nèt?
                          </span>
                          <button
                            type="button"
                            disabled={idArchiveBatchBusy}
                            onClick={() => void handleDeleteAllIdArchive()}
                            className="h-7 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                          >
                            {idArchiveBatchBusy ? 'Ap efase...' : 'Konfime Efase Tout'}
                          </button>
                          <button
                            type="button"
                            disabled={idArchiveBatchBusy}
                            onClick={() => setConfirmDeleteAllArchive(false)}
                            className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={idArchiveBatchBusy}
                          onClick={() => {
                            setConfirmDeleteSelectedArchive(false);
                            setConfirmDeleteAllArchive(true);
                          }}
                          className="h-8 px-3 rounded-xl border border-red-300 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>🗑️ Efase Tout Achiv la (Yon Sèl Kou)</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredIdArchiveEntries.map((entry) => {
                    const dt = formatTimestampHaiti(entry.createdAt);
                    const isDeletingThis = deletingIdArchiveIds.has(entry.id);
                    const isChecked = selectedIdArchiveIds.has(entry.id);
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border p-4 space-y-3 text-xs flex flex-col justify-between transition-colors ${
                          isChecked ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  setConfirmDeleteSelectedArchive(false);
                                  setSelectedIdArchiveIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(entry.id)) next.delete(entry.id);
                                    else next.add(entry.id);
                                    return next;
                                  });
                                }}
                                aria-label={`Chwazi pyès ${entry.fullName}`}
                                className="mt-1 h-4 w-4 accent-[#dc2626] rounded cursor-pointer shrink-0"
                              />
                              <div>
                                <p className="text-sm font-extrabold text-[#0B2241]">{entry.fullName}</p>
                                <p className="text-[11px] font-mono-tabular text-[#137A4B] font-bold">
                                  {entry.clientCode || generateClientCode(entry.userId)}
                                  {entry.phone ? ` · ${entry.phone}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#0B2241] text-[#FACC15] whitespace-nowrap">
                              {entry.idType}
                            </span>
                          </div>

                          <div className={`grid gap-2 ${entry.selfiePhotoPreview ? 'grid-cols-2' : 'grid-cols-1'}`}>
                            <button
                              type="button"
                              onClick={() => setInspectedIdArchive(entry)}
                              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white block w-full text-left"
                            >
                              <img
                                src={entry.idPhotoPreview}
                                alt={`Pyès ${entry.idType} - ${entry.fullName}`}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-32 w-full object-contain bg-white"
                              />
                              <span className="absolute bottom-1.5 right-1.5 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white">
                                {entry.idType}
                              </span>
                            </button>
                            {entry.selfiePhotoPreview && (
                              <button
                                type="button"
                                onClick={() => setInspectedIdArchive(entry)}
                                className="relative overflow-hidden rounded-xl border border-slate-200 bg-white block w-full text-left"
                              >
                                <img
                                  src={entry.selfiePhotoPreview}
                                  alt={`Selfie - ${entry.fullName}`}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-32 w-full object-cover bg-white"
                                />
                                <span className="absolute bottom-1.5 right-1.5 rounded-md bg-emerald-900/80 px-2 py-0.5 text-[10px] font-bold text-white">
                                  Selfie
                                </span>
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-1.5 p-2.5 rounded-xl bg-white border border-slate-200 text-[11px]">
                            <div>
                              <span className="text-slate-400 block">Nimewo Pyès</span>
                              <strong className="font-mono text-[#0B2241]">
                                {entry.idNumber || 'Pa tape'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Sistèm / Modil</span>
                              <strong className="text-[#0B2241]">{entry.sourceModule}</strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Verifikasyon</span>
                              <strong
                                className={
                                  entry.idVerificationStatus === 'Bon'
                                    ? 'text-[#137A4B]'
                                    : entry.idVerificationStatus === 'Espire' ||
                                        entry.idVerificationStatus === 'Pa Koresponn'
                                      ? 'text-red-600'
                                      : 'text-amber-700'
                                }
                              >
                                {entry.idVerificationStatus || 'Tann Verifikasyon'}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Dat Anrejistre</span>
                              <strong className="text-slate-700">
                                {dt ? `${dt.dateLabel}` : 'Kounye a'}
                              </strong>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setInspectedIdArchive(entry)}
                            className="flex-1 h-8 px-3 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Gade Gran Fòma</span>
                          </button>
                          <a
                            href={entry.idPhotoPreview}
                            download={`fotres-${entry.idType.toLowerCase().replace(/\s+/g, '-')}-${entry.clientCode || entry.id}.jpg`}
                            className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[#0B2241] font-bold inline-flex items-center justify-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Sere</span>
                          </a>
                          {!idArchiveRapidDelete && confirmDeleteIdArchiveId === entry.id ? (
                            <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-1.5 py-0.5">
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => void handleDeleteIdArchiveEntry(entry)}
                                className="h-7 px-2.5 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                              >
                                {isDeletingThis ? '...' : 'Konfime'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => setConfirmDeleteIdArchiveId(null)}
                                className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isDeletingThis}
                              onClick={() => {
                                if (idArchiveRapidDelete) {
                                  void handleDeleteIdArchiveEntry(entry);
                                } else {
                                  setConfirmDeleteIdArchiveId(entry.id);
                                }
                              }}
                              aria-label={`Efase pyès ${entry.fullName}`}
                              className="h-8 px-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white font-bold inline-flex items-center justify-center gap-1 transition-colors disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {isDeletingThis ? '...' : idArchiveRapidDelete ? 'Efase 1-Klik' : 'Efase'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* 10b. Baz Achiv Biwo (Foto Resi Tranzaksyon MonCash & Natcash — Pa Janm Efase) */}
      {(subTab === 'all' || subTab === 'receipt_archive') && (
        <OfficeReceiptArchivePanel
          archiveEntries={officeReceiptArchive}
          loanApplications={loanApplications}
          loanPayments={loanPayments}
          tournamentRegistrations={tournamentRegistrations}
          tournamentCount={tournamentCount}
          loyaltyOperations={loyaltyOperations}
          caissesCounters={caissesCounters}
          canDelete={true}
          onShowToast={showToast}
        />
      )}

      {/* 10b-bis. Achiv & Sòvgad Dosye Biwo (Kesye Biwo + Anketè Teren) */}
      {(subTab === 'all' || subTab === 'dossier_backup') && (
        <OfficeDossierBackupPanel
          mode="admin"
          dossiers={officeDossierBackups}
          staffCode={activeAgentContract?.agentCode || 'ADMIN'}
          staffZone={activeAgentContract?.zone || activeAgentContract?.branch || 'Delmas 24'}
          staffRole="Admin"
          onToast={(msg) => showToast(msg)}
        />
      )}

      {/* 10c. Sistèm Jackpot Fòtres (3 Nivo) */}
      {(subTab === 'all' || subTab === 'game_gifts') && (
        <AdminGameGiftsPanel
          claims={gameGiftClaims}
          caissesCounters={caissesCounters}
          gameStats={gameStats}
          adminName="Direksyon Administrasyon"
          jackpotState={jackpotState}
          jackpotWinners={jackpotWinners}
          jackpotCycleEntries={jackpotCycleEntries}
        />
      )}

      {/* Printable Audit Receipt Modal */}
      {activeReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between no-print">
              <h3 className="text-base font-extrabold text-[#0B2241]">
                Resi Bilan Kontwòl 8 Èdtan
              </h3>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-extrabold text-[#0B2241] text-sm">FÒTRES MIKRO KREDI S.A.</p>
                <span className="text-[10px] font-bold text-[#137A4B]">{activeReceipt.controlType}</span>
              </div>
              <p className="text-slate-600">
                Dat ak Lè Kontwòl: <strong>{activeReceipt.generatedAtLabel}</strong>
              </p>
              <p className="text-slate-600">
                Tranch 8 Èdtan: <strong>{activeReceipt.periodSlot}</strong>
              </p>
              <div className="border-t border-slate-200 pt-2 space-y-1.5 tabular-nums">
                {/* Fòmil Dinamik 8 Èdtan */}
                <div className="p-2.5 rounded-xl bg-[#0B2241] text-white space-y-1">
                  <p className="text-[10px] font-extrabold text-[#FACC15] uppercase">
                    Kès 100% Dinamik (Depa 0.00 Goud)
                  </p>
                  <div className="flex justify-between">
                    <span className="text-slate-300">Balans Repòte (Tranch anvan)</span>
                    <strong>{formatGoudDecimal(activeReceipt.carriedOverBalance ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>+ Total Antre (8h)</span>
                    <strong>
                      +{formatGoudDecimal(activeReceipt.totalInflows ?? activeReceipt.periodTotalAmount)} G
                    </strong>
                  </div>
                  <div className="flex justify-between text-red-300">
                    <span>− Total Sòti (8h)</span>
                    <strong>−{formatGoudDecimal(activeReceipt.totalOutflows ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between border-t border-white/15 pt-1 font-extrabold text-[#FACC15]">
                    <span>= Balans Reyèl Atann Biwo</span>
                    <strong>
                      {formatGoudDecimal(
                        activeReceipt.expectedOfficeBalance ??
                          (activeReceipt.carriedOverBalance ?? 0) +
                            (activeReceipt.totalInflows ?? activeReceipt.periodTotalAmount) -
                            (activeReceipt.totalOutflows ?? 0)
                      )}{' '}
                      G
                    </strong>
                  </div>
                  <div className="flex justify-between text-[11px] pt-1 border-t border-white/10">
                    <span>🏦 Kès Depo Kliyan</span>
                    <strong>{formatGoudDecimal(activeReceipt.depositCashBalance ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>💰 Kès Operasyon &amp; Pwofi</span>
                    <strong>{formatGoudDecimal(activeReceipt.operationsProfitBalance ?? 0)} G</strong>
                  </div>
                </div>

                <div className="flex justify-between">
                  <span>Enskripsyon Fèt (Tranch 8h / Jodi a)</span>
                  <strong>
                    {activeReceipt.periodRegistrations} / {activeReceipt.dayRegistrations}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Prè Fèt (Apwouve / Ankou / Pa Kalifye)</span>
                  <strong>
                    {activeReceipt.approvedCount} / {activeReceipt.pendingCount} /{' '}
                    {activeReceipt.rejectedCount}
                  </strong>
                </div>
                <div className="border-t border-slate-200 pt-1.5 space-y-1">
                  <div className="flex justify-between">
                    <span>Enskripsyon Prè / Ide (Tranch 8h)</span>
                    <strong>{formatGoudDecimal(activeReceipt.periodLoanRegAmount ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Tournoi du Savoir 500G (Tranch 8h)</span>
                    <strong>{formatGoudDecimal(activeReceipt.periodTourneyAmount ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Peman Prè / Vèsman (Tranch 8h)</span>
                    <strong>{formatGoudDecimal(activeReceipt.periodLoanPaymentAmount)} G</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Depo Kanè &amp; Frè Jesyon (8h)</span>
                    <strong>
                      {formatGoudDecimal(
                        (activeReceipt.periodKanneDepositsAmount ?? 0) +
                          (activeReceipt.periodFeesAmount ?? 0)
                      )}{' '}
                      G
                    </strong>
                  </div>
                  <div className="flex justify-between text-[#137A4B]">
                    <span>Asirans Ti Machann (5%+2%, Tranch 8h)</span>
                    <strong>{formatGoudDecimal(activeReceipt.periodInsuranceAmount ?? 0)} G</strong>
                  </div>
                  <div className="flex justify-between text-red-700">
                    <span>Retrè + Debousman + Depans Biwo (8h)</span>
                    <strong>
                      −
                      {formatGoudDecimal(
                        (activeReceipt.periodWithdrawalsAmount ?? 0) +
                          (activeReceipt.periodDisbursementsAmount ?? 0) +
                          (activeReceipt.periodExpensesAmount ?? 0)
                      )}{' '}
                      G
                    </strong>
                  </div>
                </div>
                <div className="flex justify-between text-[#0B2241] font-bold pt-1 border-t border-slate-200">
                  <span>Total Sèvis Jodi a (Tout Sèvis)</span>
                  <span>{formatGoudDecimal(activeReceipt.dayTotalAmount)} Goud</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 h-10 rounded-xl bg-[#0B2241] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Enprime Resi</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptToDelete(activeReceipt)}
                className="h-10 px-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold"
              >
                Efase Resi sa a
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Receipt Modal */}
      {receiptToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-[#0B2241]">
              Konfimasyon Sipresyon Resi Bilan
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              ⚠️ Èske w sèten ou vle efase resi bilan <strong>{receiptToDelete.dateLabel}</strong> (
              {receiptToDelete.periodSlot}) la nèt?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptToDelete(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Anile
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteReceipt()}
                className="h-10 px-5 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Client Modal */}
      {clientToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-[#0B2241]">
              Konfimasyon Sipresyon Kliyan
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ⚠️ Èske w sèten ou vle siprime kliyan{' '}
              <strong className="text-[#0B2241]">{clientToDelete.displayName}</strong> nèt nan
              sistèm Fòtres Mikro Kredi a ?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setClientToDelete(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-60"
              >
                Anile
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDeleteClient()}
                className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {deleteBusy ? 'Ap efase...' : 'Wi, Efase Nèt'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Record (Efase Fich) Modal - z-[70] so it overlays inspectedRecord */}
      {recordToDelete && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-[#0B2241]">Konfimasyon Efase Fich</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ⚠️ Èske w sèten ou vle efase fich{' '}
              <strong className="text-[#0B2241]">{recordToDelete.label}</strong> la nèt nan espas
              administrasyon an ? Aksyon sa a pa ka tounen dèyè.
            </p>
            {recordToDelete.kind === 'loyaltyOp' && recordToDelete.isConfirmed && (
              <p className="text-xs text-orange-800 bg-orange-50 border border-orange-200 rounded-xl p-2.5 font-semibold">
                Remak: Operasyon sa a deja konfime. Si w vle retire pwen li te ajoute a nan kazye
                kliyan an tou, klike &ldquo;↩️ Retire Pwen (Erè Ajan)&rdquo; anvan ou efase l.
              </p>
            )}
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setRecordToDelete(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 disabled:opacity-60"
              >
                Anile
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDeleteRecord()}
                className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {deleteBusy ? 'Ap efase...' : 'Wi, Efase Fich la'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirm Update / Overwrite Cloud Backup File Modal */}
      {driveFileToUpdate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-[#0B2241]">
              Konfimasyon Mizajou nan Sovgad Sekirize
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Èske w vle ranplase kontni fichye{' '}
              <strong className="text-[#0B2241]">{driveFileToUpdate.name}</strong> nan achiv nwaj la
              avèk dènye done travay Fòtres Mikro Kredi yo kounye a?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDriveFileToUpdate(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Anile
              </button>
              <button
                type="button"
                disabled={driveBusy}
                onClick={() => void handleConfirmUpdateDriveFile()}
                className="h-10 px-5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-bold disabled:opacity-60"
              >
                {driveBusy ? 'Ap mete ajou...' : 'Wi, Mete Fichye a Ajou'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Information Inspection Modal (Gade Enfòmasyon Kliyan) */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Enfòmasyon Konplè Kliyan"
        >
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#0B2241] text-white px-6 py-4 flex items-center justify-between gap-3 z-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <Eye className="w-5 h-5 text-[#FACC15] shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold truncate">
                    Enfòmasyon Konplè Kliyan an
                  </h3>
                  <p className="text-[11px] text-slate-300 truncate">
                    ID Dosye: {inspectedRecord.data.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                aria-label="Fèmen"
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {inspectedRecord.kind === 'loan' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <span className="text-slate-500">Non Konplè:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.fullName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Imèl:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.userEmail}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Telefòn:</span>{' '}
                      <a
                        href={`tel:${inspectedRecord.data.phone}`}
                        className="font-extrabold text-[#137A4B] underline"
                      >
                        {inspectedRecord.data.phone}
                      </a>
                    </div>
                    <div>
                      <span className="text-slate-500">Zòn / Adrès:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.zone} · {inspectedRecord.data.address}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Tip Aktivite / Komès:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.businessType}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Montan &amp; Plan:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {formatGoud(inspectedRecord.data.amount)} G · {inspectedRecord.data.months} mwa (
                        {formatGoud(inspectedRecord.data.monthlyPayment)} G/m)
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Pyès Idantite:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.idType} ({inspectedRecord.data.idNumber || 'N/A'})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Ekspirasyon &amp; Verifikasyon:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.idExpiryDate || 'Pa espesifye'} ·{' '}
                        {inspectedRecord.data.idVerificationStatus === 'Bon'
                          ? '✅ PYÈS LA BON'
                          : inspectedRecord.data.idVerificationStatus === 'Espire'
                            ? '❌ PYÈS LA EKSPIRE'
                            : inspectedRecord.data.idVerificationStatus === 'Pa Klè' ||
                                inspectedRecord.data.idVerificationStatus === 'Pa Valid'
                              ? '⚠️ PYÈS LA MAL PARÈT'
                              : '⏳ Tann Verifikasyon'}
                      </strong>
                    </div>
                  </div>

                  {inspectedRecord.data.idVerificationNote && (
                    <div className="p-3 rounded-xl bg-slate-100 text-slate-800">
                      <strong>Kontwòl Otomatik Pyès la:</strong>{' '}
                      {inspectedRecord.data.idVerificationNote}
                    </div>
                  )}

                  {inspectedRecord.data.projectDetails && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700">
                      <strong>Detay Pwojè:</strong> {inspectedRecord.data.projectDetails}
                    </div>
                  )}

                  {(inspectedRecord.data.guarantorName || inspectedRecord.data.faceMatchSummary) && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      {inspectedRecord.data.faceMatchSummary && (
                        <p
                          className={`font-extrabold ${
                            inspectedRecord.data.faceVerified ? 'text-[#137A4B]' : 'text-red-700'
                          }`}
                        >
                          {inspectedRecord.data.faceMatchSummary}
                        </p>
                      )}
                      {inspectedRecord.data.guarantorName && (
                        <p className="text-slate-700">
                          <strong>Garan / Aval:</strong> {inspectedRecord.data.guarantorName} ·{' '}
                          {inspectedRecord.data.guarantorPhone}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3">
                    {inspectedRecord.data.idPhotoPreview && (
                      <div className="space-y-1">
                        <p className="font-bold text-[#0B2241]">Foto Pyès Idantite:</p>
                        <img
                          src={inspectedRecord.data.idPhotoPreview}
                          alt="Pyès Idantite Kliyan"
                          className="w-full max-h-56 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                        />
                      </div>
                    )}
                    {inspectedRecord.data.selfiePhotoPreview && (
                      <div className="space-y-1">
                        <p className="font-bold text-[#0B2241]">
                          Selfie Kliyan (Verifikasyon Sistèm Kontwòl):
                        </p>
                        <img
                          src={inspectedRecord.data.selfiePhotoPreview}
                          alt="Selfie Kliyan"
                          className="w-full max-h-56 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                        />
                      </div>
                    )}
                    {inspectedRecord.data.clientSignatureDataUrl && (
                      <div className="space-y-1">
                        <p className="font-bold text-[#0B2241]">Siyati Kliyan:</p>
                        <img
                          src={inspectedRecord.data.clientSignatureDataUrl}
                          alt="Siyati Kliyan"
                          className="w-full h-28 object-contain rounded-2xl border border-slate-200 bg-white p-1"
                        />
                      </div>
                    )}
                    {inspectedRecord.data.guarantorSignatureDataUrl && (
                      <div className="space-y-1">
                        <p className="font-bold text-[#0B2241]">Siyati Garan / Aval:</p>
                        <img
                          src={inspectedRecord.data.guarantorSignatureDataUrl}
                          alt="Siyati Garan"
                          className="w-full h-28 object-contain rounded-2xl border border-slate-200 bg-white p-1"
                        />
                      </div>
                    )}
                    {inspectedRecord.data.receiptPhotoPreview && (
                      <div className="space-y-1 sm:col-span-2">
                        <p className="font-bold text-[#0B2241]">Foto Resi 157.50 Goud:</p>
                        <img
                          src={inspectedRecord.data.receiptPhotoPreview}
                          alt="Resi Peman"
                          className="w-full max-h-56 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        void handleUpdateLoanStatus(inspectedRecord.data, '🎉 Kalifye pou Prè');
                        setInspectedRecord(null);
                      }}
                      className="h-10 px-4 rounded-xl bg-[#2ecc71] hover:bg-[#27ae60] text-white font-bold flex items-center gap-1.5"
                    >
                      <span>✅ Pase Tès la (Kalifye pou Prè)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleUpdateLoanStatus(
                          inspectedRecord.data,
                          '⏳ Pa Pase Tès la (Bloke 15 Jou)'
                        );
                        setInspectedRecord(null);
                      }}
                      className="h-10 px-4 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 text-white font-bold flex items-center gap-1.5"
                    >
                      <span>⏳ Pa Pase Tès la (Bloke 15 Jou)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleUpdateLoanStatus(inspectedRecord.data, 'Pa Kalifye');
                        setInspectedRecord(null);
                      }}
                      className="h-10 px-4 rounded-xl bg-red-600 text-white font-bold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Make Pa Kalifye</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordToDelete({
                          kind: 'loan',
                          id: inspectedRecord.data.id,
                          label: inspectedRecord.data.fullName,
                        });
                      }}
                      className="h-10 px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Efase Fich la</span>
                    </button>
                  </div>
                </>
              )}

              {inspectedRecord.kind === 'insurance' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <span className="text-slate-500">Kliyan:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.userName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Imèl:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.userEmail}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Telefòn:</span>{' '}
                      <a
                        href={`tel:${inspectedRecord.data.phone}`}
                        className="font-extrabold text-[#137A4B] underline"
                      >
                        {inspectedRecord.data.phone}
                      </a>
                    </div>
                    <div>
                      <span className="text-slate-500">Zòn:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.zone}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Tip Malè:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.hardshipType}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Dat / Ane:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.incidentDate} ({inspectedRecord.data.documentYear})
                      </strong>
                    </div>
                  </div>
                  {inspectedRecord.data.description && (
                    <div className="p-3 rounded-xl bg-white border border-slate-200">
                      <strong>Eksplikasyon:</strong> {inspectedRecord.data.description}
                    </div>
                  )}
                  {inspectedRecord.data.proofPhotoPreview && (
                    <img
                      src={inspectedRecord.data.proofPhotoPreview}
                      alt="Prèv Asirans"
                      className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                    />
                  )}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        void handleSaveInsuranceClaim(inspectedRecord.data, 'Pa Kalifye');
                        setInspectedRecord(null);
                      }}
                      className="h-10 px-4 rounded-xl bg-red-600 text-white font-bold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Make Pa Kalifye</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordToDelete({
                          kind: 'insurance',
                          id: inspectedRecord.data.id,
                          label: inspectedRecord.data.userName,
                        });
                      }}
                      className="h-10 px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Efase Fich la</span>
                    </button>
                  </div>
                </>
              )}

              {inspectedRecord.kind === 'tournament' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <span className="text-slate-500">Patisipan:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.firstName} {inspectedRecord.data.lastName}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Laj &amp; Klas:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.age} an · {inspectedRecord.data.grade}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Dat Nesans:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.birthDate}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Telefòn:</span>{' '}
                      <a
                        href={`tel:${inspectedRecord.data.phone}`}
                        className="font-extrabold text-[#137A4B] underline"
                      >
                        {inspectedRecord.data.phone}
                      </a>
                    </div>
                    <div>
                      <span className="text-slate-500">Adrès:</span>{' '}
                      <strong className="text-[#0B2241]">{inspectedRecord.data.address}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Peman 500G:</span>{' '}
                      <strong className="text-[#0B2241]">
                        {inspectedRecord.data.paymentMethod} ({inspectedRecord.data.transactionCode || 'N/A'})
                      </strong>
                    </div>
                  </div>
                  {inspectedRecord.data.receiptPhotoPreview && (
                    <img
                      src={inspectedRecord.data.receiptPhotoPreview}
                      alt="Prèv Peman 500G"
                      className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                    />
                  )}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        void handleUpdateTournamentStatus(inspectedRecord.data, 'Pa Kalifye');
                        setInspectedRecord(null);
                      }}
                      className="h-10 px-4 rounded-xl bg-red-600 text-white font-bold flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Make Pa Kalifye</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordToDelete({
                          kind: 'tournament',
                          id: inspectedRecord.data.id,
                          label: `${inspectedRecord.data.firstName} ${inspectedRecord.data.lastName}`,
                        });
                      }}
                      className="h-10 px-4 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Efase Fich la</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Cloud Backup File Modal */}
      {driveFileToDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-[#0B2241]">
              Konfimasyon Sipresyon nan Sovgad Sekirize
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ⚠️ Èske w sèten ou vle efase fichye{' '}
              <strong className="text-[#0B2241]">{driveFileToDelete.name}</strong> nèt nan achiv
              sovgad ou a? Aksyon sa a pa ka tounen dèyè.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDriveFileToDelete(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Anile
              </button>
              <button
                type="button"
                disabled={driveBusy}
                onClick={() => void handleConfirmDeleteDriveFile()}
                className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {driveBusy ? 'Ap efase...' : 'Wi, Efase Fichye a'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Proof Photo Preview Modal for Loyalty Operations */}
      {loyaltyProofOp && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#0b3c5d]">
                Prèv Transaksyon · {loyaltyProofOp.userName}
              </h3>
              <button
                type="button"
                onClick={() => setLoyaltyProofOp(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 space-y-1">
              <p>
                <strong>Operasyon:</strong> {getLoyaltyOperationLabel(loyaltyProofOp.operationType)}
              </p>
              <p>
                <strong>Mwayen &amp; Kòd:</strong> {loyaltyProofOp.paymentMethod} ·{' '}
                <span className="font-mono-tabular">{loyaltyProofOp.transactionCode}</span>
              </p>
              <p>
                <strong>Montan:</strong> {formatGoud(loyaltyProofOp.amount)} Goud
              </p>
            </div>
            {loyaltyProofOp.receiptPhotoPreview && (
              <img
                src={loyaltyProofOp.receiptPhotoPreview}
                alt={`Prèv ${loyaltyProofOp.userName}`}
                className="w-full max-h-80 object-contain rounded-2xl border border-slate-200 bg-slate-50"
              />
            )}
          </div>
        </div>
      )}

      {inspectedIdArchive && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Detay Pyès Idantite Kliyan"
        >
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-extrabold mb-1">
                  {inspectedIdArchive.idType} · {inspectedIdArchive.sourceModule}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  🪪 {inspectedIdArchive.fullName}
                </h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {inspectedIdArchive.clientCode || generateClientCode(inspectedIdArchive.userId)}
                  {inspectedIdArchive.phone ? ` · ${inspectedIdArchive.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedIdArchive(null)}
                className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className={`grid gap-4 ${inspectedIdArchive.selfiePhotoPreview ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold text-[#0B2241]">
                  Foto Pyès Idantite ({inspectedIdArchive.idType})
                </p>
                <img
                  src={inspectedIdArchive.idPhotoPreview}
                  alt={`Foto ${inspectedIdArchive.idType}`}
                  className="w-full max-h-80 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                />
              </div>
              {inspectedIdArchive.selfiePhotoPreview && (
                <div className="space-y-1.5">
                  <p className="text-xs font-extrabold text-[#0B2241]">Selfie Verifikasyon</p>
                  <img
                    src={inspectedIdArchive.selfiePhotoPreview}
                    alt={`Selfie ${inspectedIdArchive.fullName}`}
                    className="w-full max-h-80 object-contain rounded-2xl border border-slate-200 bg-slate-50 p-1"
                  />
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">Nimewo Pyès:</span>{' '}
                <strong className="font-mono text-[#0B2241]">
                  {inspectedIdArchive.idNumber || 'Pa tape'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Dat Ekspirasyon:</span>{' '}
                <strong className="text-[#0B2241]">
                  {inspectedIdArchive.idExpiryDate || 'Pa espesifye'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Estati Verifikasyon:</span>{' '}
                <strong className="text-[#137A4B]">
                  {inspectedIdArchive.idVerificationStatus || 'Tann Verifikasyon'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Rekonèsans Figi:</span>{' '}
                <strong className="text-[#0B2241]">
                  {inspectedIdArchive.faceVerified === true
                    ? '✅ Konfime'
                    : inspectedIdArchive.faceVerified === false
                      ? 'Pa Konfime'
                      : 'Pa gen selfie'}
                </strong>
              </div>
              {inspectedIdArchive.idVerificationNote && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Nòt Verifikasyon:</span>{' '}
                  <strong className="text-slate-700">{inspectedIdArchive.idVerificationNote}</strong>
                </div>
              )}
              {inspectedIdArchive.faceMatchSummary && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Rezime Figi:</span>{' '}
                  <strong className="text-slate-700">{inspectedIdArchive.faceMatchSummary}</strong>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-slate-100">
              {confirmDeleteIdArchiveId === inspectedIdArchive.id ? (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                  <span className="text-xs font-bold text-red-800">Efase nèt?</span>
                  <button
                    type="button"
                    disabled={deletingIdArchiveIds.has(inspectedIdArchive.id)}
                    onClick={() => void handleDeleteIdArchiveEntry(inspectedIdArchive)}
                    className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-60"
                  >
                    {deletingIdArchiveIds.has(inspectedIdArchive.id) ? 'Ap efase...' : 'Konfime Efase'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingIdArchiveIds.has(inspectedIdArchive.id)}
                    onClick={() => setConfirmDeleteIdArchiveId(null)}
                    className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold"
                  >
                    Anile
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={deletingIdArchiveIds.has(inspectedIdArchive.id)}
                  onClick={() => setConfirmDeleteIdArchiveId(inspectedIdArchive.id)}
                  className="h-10 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Efase Pyès sa a</span>
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={inspectedIdArchive.idPhotoPreview}
                  download={`fotres-${inspectedIdArchive.idType.toLowerCase().replace(/\s+/g, '-')}-${inspectedIdArchive.clientCode || inspectedIdArchive.id}.jpg`}
                  className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Telechaje Foto Pyès la</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteIdArchiveId(null);
                    setInspectedIdArchive(null);
                  }}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Fèmen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {journalLightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setJournalLightboxPhoto(null)}
        >
          <div
            className="max-w-3xl w-full rounded-3xl bg-white p-4 sm:p-5 space-y-3 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                {journalLightboxPhoto.title}
              </h3>
              <button
                type="button"
                onClick={() => setJournalLightboxPhoto(null)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={journalLightboxPhoto.url}
              alt={journalLightboxPhoto.title}
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-slate-100 border border-slate-200"
            />
          </div>
        </div>
      )}

      {permanentDeleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="permanent-agent-delete-title"
          onClick={() => {
            if (!permanentDeletingBusy) setPermanentDeleteTarget(null);
          }}
        >
          <div
            className="max-w-md w-full rounded-3xl bg-white border-2 border-red-200 p-6 shadow-2xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 text-left">
              <div className="w-11 h-11 rounded-2xl bg-red-100 text-[#dc2626] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1 text-left">
                <h3
                  id="permanent-agent-delete-title"
                  className="text-base font-extrabold text-[#0B2241]"
                >
                  🗑️ Siprime Ajan Nèt (Definitif)
                </h3>
                <p className="text-xs font-bold text-[#dc2626]">
                  {permanentDeleteTarget.label}
                  {permanentDeleteTarget.email ? ` · ${permanentDeleteTarget.email}` : ''}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed text-left">
              Èske w sèten ou vle siprime ajan sa a nèt? Aksyon sa a ap efase tout tras li nan
              baz done sistèm nan pou toutan : non li, kòd ajan li, kontra li, foto kat ID/selfie ak
              siyati li, prezans li, ak tout aksè li. Li pap ka rekonekte ankò sof si Administrasyon an
              kreye yon nouvo kont pou li.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={permanentDeletingBusy}
                onClick={() => setPermanentDeleteTarget(null)}
                className="h-10 px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                Anile
              </button>
              <button
                type="button"
                disabled={permanentDeletingBusy}
                onClick={() => {
                  const target = permanentDeleteTarget;
                  if (!target || permanentDeletingBusy) return;
                  setPermanentDeletingBusy(true);
                  void (async () => {
                    try {
                      await deleteAgentCompletelyPermanently({
                        authorizedAgent: target.authorizedAgent,
                        agentContract: target.agentContract,
                        blockedAgent: target.blockedAgent,
                        allAuthorizedAgents: authorizedAgents,
                        allAgentContracts: agentContracts,
                        allBlockedAgents: blockedAgents,
                        allAgentPresences: agentPresences,
                      });
                      if (target.isCurrentActive && onResetCurrentAgent) {
                        await onResetCurrentAgent();
                      }
                      setPermanentDeleteTarget(null);
                      const msg = `🗑️ Ajan ${target.label} siprime nèt (definitif) nan tout sistèm nan!`;
                      showToast(msg);
                      setStatusFeedback(msg);
                    } catch (err) {
                      showToast(
                        err instanceof Error
                          ? err.message
                          : 'Erè pandan sipresyon definitif ajan an.'
                      );
                    } finally {
                      setPermanentDeletingBusy(false);
                    }
                  })();
                }}
                className="h-10 px-4 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {permanentDeletingBusy
                    ? 'Ap Siprime Nèt...'
                    : 'Wi, Siprime Ajan Nèt (Definitif)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin-only Compact Circular Trigger & Slide-over Modal for Asistan Dijital Administrasyon */}
      {!adminAssistantDrawerOpen && (
        <button
          type="button"
          onClick={() => setAdminAssistantDrawerOpen(true)}
          aria-label="Asistan Administrasyon"
          title="Asistan Administrasyon"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 w-11 h-11 rounded-full bg-[#0B2241] hover:bg-[#14335d] text-white shadow-xl border border-[#FACC15]/40 flex items-center justify-center transition-transform active:scale-95 no-print"
        >
          <Bot className="w-5 h-5 text-[#FACC15] shrink-0" />
        </button>
      )}

      {adminAssistantDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end md:items-center justify-center md:p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Asistan Dijital Administrasyon"
        >
          <AdminAssistantPanel
            siteSnapshot={adminSiteSnapshot}
            variant="modal"
            onClose={() => setAdminAssistantDrawerOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
