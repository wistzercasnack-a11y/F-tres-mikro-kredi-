import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  CreditCard,
  ExternalLink,
  FileArchive,
  FileImage,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  PiggyBank,
  QrCode,
  Rocket,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Store,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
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
import { useAuth } from '../context/AuthContext';
import { ensureClientDebitCard } from '../lib/debitCard';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { saveOrUpdateClientIdArchiveEntry } from '../lib/idArchive';
import { checkClientRegistrationEligibility } from '../lib/idRegistry';
import {
  buildCaissesCountersFromSnapshot,
  createAgentPersonalizedKanneAtomic,
  deleteKanneSabotayByStaff,
  recordBlockedSavingsAtomic,
  recordDigitalReceiptAtomic,
  recordKanneSabotayTransactionAtomic,
  recordOfficeLoanRepaymentAtomic,
  recordOfficeWalkInRegistrationAtomic,
} from '../lib/financialCounters';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { formatSubmissionError, runWithTrafficWaitingRoom } from '../lib/trafficGuard';
import { disburseApprovedLoanTopUpAtomic } from '../lib/loanTopUp';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import { createPartnerBusinessAtomic } from '../lib/partners';
import { fetchClientBundle, searchClientsByQuery } from '../lib/scalability';
import { computeSolLateDays, getSolPlanById, recordSolDailyPaymentAtomic } from '../lib/solFotres';
import {
  analyzeIdClarityLocally,
  buildPartnerWelcomeWhatsAppUrl,
  calculateBlockedSavings,
  calculateCustomSavingsPlan,
  calculateLoan,
  checkIdExpiryDate,
  compressIdPhotoFast,
  DUPLICATE_CLIENT_ALERT,
  EMPTY_CAISSES_COUNTERS,
  EXPIRED_ID_ALERT,
  formatGoud,
  formatGoudDecimal,
  generateClientCode,
  generateReceiptNumber,
  generateSafeId,
  getAppTimestampMs,
  getHaitiTimeInfo,
  getKanneActivityStatus,
  KANNE_FEE_INTERVAL_CASES,
  KANNE_FEE_PER_MILESTONE_GOUD,
  KANNE_QUICK_DAILY_AMOUNTS,
  KANNE_QUICK_DURATIONS_DAYS,
  LOAN_MAX_AMOUNT,
  LOAN_MIN_AMOUNT,
  normalizePhoneDigits,
  PARTNER_BUSINESS_TYPES,
  REGISTRATION_TOTAL_FEE,
  SOL_PLANS,
  TOTAL_KANNE_CASES,
  ZONES,
  type AgentContract,
  type AuthorizedAgent,
  type AuthorizedAgentRole,
  type BlacklistAppointment,
  type BlacklistEntry,
  type BlockedSavingsReservation,
  type CaissesCounters,
  type DigitalReceipt,
  type IdVerificationStatus,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type LoyaltyProfile,
  type OfficeDossierBackup,
  type OfficeReceiptArchiveEntry,
  type PartnerBusiness,
  type PartnerBusinessType,
  type SolMembership,
  type SolPayment,
  type SolPlanId,
  type UserProfile,
} from '../types/fotres';
import { BlacklistAdminPanel } from './BlacklistAdminPanel';
import { DebitCardScannerPanel } from './DebitCardScannerPanel';
import { DigitalReceiptModal } from './DigitalReceiptModal';
import { FaceIdVerificationBlock, type FaceIdVerificationResult } from './FaceIdVerificationBlock';
import { JenYoAnvanManagerPanel } from './JenYoAnvanManagerPanel';
import { KanneSabotaySection } from './KanneSabotaySection';
import { LoanWorkflowDashboard } from './LoanWorkflowDashboard';
import { OfficeDossierBackupPanel } from './OfficeDossierBackupPanel';
import { OfficeReceiptArchivePanel } from './OfficeReceiptArchivePanel';
import { SignaturePad } from './SignaturePad';
import { SolidarityGroupSection } from './SolidarityGroupSection';
import { SolFotresSection } from './SolFotresSection';

export type GuichetSection =
  | 'walkin'
  | 'search'
  | 'kanne'
  | 'sol'
  | 'jya'
  | 'partners'
  | 'debit_card'
  | 'blocked'
  | 'repayment'
  | 'topup'
  | 'workflow'
  | 'blacklist'
  | 'receipt_archive'
  | 'dossier_backup'
  | 'field_dossier_backup';

interface GuichetAgentViewProps {
  agentContract: AgentContract;
  authorizedAgents?: AuthorizedAgent[];
  connectedAtLabel?: string;
  initialSection?: GuichetSection;
  solMemberships?: SolMembership[];
  solPayments?: SolPayment[];
  onExitGuichet: () => void;
  onResetCurrentAgent: () => Promise<void> | void;
}

export const GuichetAgentView: React.FC<GuichetAgentViewProps> = ({
  agentContract,
  authorizedAgents = [],
  connectedAtLabel,
  initialSection,
  solMemberships = [],
  solPayments = [],
  onExitGuichet,
  onResetCurrentAgent,
}) => {
  const { isAdmin } = useAuth();
  const matchedAuthorizedForAgent = authorizedAgents.find(
    (a) =>
      a.active &&
      (a.id === agentContract.authorizedAgentDocId ||
        a.agentCode.trim().toUpperCase() === agentContract.agentCode.trim().toUpperCase())
  );
  const agentRole: AuthorizedAgentRole = isAdmin
    ? 'Toulede'
    : matchedAuthorizedForAgent?.role || agentContract.role || 'Toulede';

  const agentConfidentialLabel = `${agentContract.agentCode} (${agentContract.zone || agentContract.branch})`;
  const isFieldOnlySection = (s: GuichetSection) =>
    s === 'workflow' || s === 'field_dossier_backup';
  const [section, setSection] = useState<GuichetSection>(() => {
    if (agentRole === 'Anketè Teren') {
      return initialSection === 'field_dossier_backup' ? 'field_dossier_backup' : 'workflow';
    }
    if (agentRole === 'Kesye Biwo') {
      return initialSection && !isFieldOnlySection(initialSection) ? initialSection : 'walkin';
    }
    return initialSection || 'walkin';
  });
  useEffect(() => {
    if (agentRole === 'Anketè Teren') {
      setSection(initialSection === 'field_dossier_backup' ? 'field_dossier_backup' : 'workflow');
    } else if (initialSection) {
      setSection(
        agentRole === 'Kesye Biwo' && isFieldOnlySection(initialSection) ? 'walkin' : initialSection
      );
    }
  }, [initialSection, agentRole]);
  useEffect(() => {
    if (agentRole === 'Anketè Teren' && !isFieldOnlySection(section)) {
      setSection('workflow');
    } else if (agentRole === 'Kesye Biwo' && isFieldOnlySection(section)) {
      setSection('walkin');
    }
  }, [agentRole, section]);
  const [activeReceipt, setActiveReceipt] = useState<DigitalReceipt | null>(null);
  const [receiptHideExternalShare, setReceiptHideExternalShare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // --- Walk-in New Client State ---
  const [wkName, setWkName] = useState('');
  const [wkPhone, setWkPhone] = useState('');
  const [wkZone, setWkZone] = useState<string>(ZONES[1]);
  const [wkBusiness, setWkBusiness] = useState('');
  const [wkAddress, setWkAddress] = useState('');
  const [wkIdType, setWkIdType] = useState<'CIN' | 'Lisans Kondwi' | 'Paspò'>('CIN');
  const [wkIdNumber, setWkIdNumber] = useState('');
  const [wkIdExpiryDate, setWkIdExpiryDate] = useState('');
  const [wkAmount, setWkAmount] = useState('25000');
  const [wkMonths, setWkMonths] = useState(5);
  const [wkFaceCheck, setWkFaceCheck] = useState<FaceIdVerificationResult>({
    idPhotoPreview: '',
    selfiePhotoPreview: '',
    faceVerified: false,
    faceMatchSummary: '',
  });
  const [wkClientSignature, setWkClientSignature] = useState('');
  const [wkGuarantorName, setWkGuarantorName] = useState('');
  const [wkGuarantorPhone, setWkGuarantorPhone] = useState('');
  const [wkGuarantorSignature, setWkGuarantorSignature] = useState('');
  const [wkSubmitting, setWkSubmitting] = useState(false);
  const [resettingAgent, setResettingAgent] = useState(false);

  // --- Fast Client Lookup State ---
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [selectedClient, setSelectedClient] = useState<UserProfile | null>(null);
  const [clientLoans, setClientLoans] = useState<LoanApplication[]>([]);
  const [clientKannes, setClientKannes] = useState<KanneSabotay[]>([]);
  const [clientBlocked, setClientBlocked] = useState<BlockedSavingsReservation[]>([]);
  const [clientLoyalty, setClientLoyalty] = useState<LoyaltyProfile | null>(null);
  const [clientReceipts, setClientReceipts] = useState<DigitalReceipt[]>([]);

  // --- Kanè Transaction & Unused Kanè Cleanup State ---
  const [selectedKanne, setSelectedKanne] = useState<KanneSabotay | null>(null);
  const [kanneMode, setKanneMode] = useState<'deposit' | 'withdrawal'>('deposit');
  const [kanneCasesCount, setKanneCasesCount] = useState(1);
  const [kanneWithdrawAmount, setKanneWithdrawAmount] = useState('');
  const [newClientKanneTitle, setNewClientKanneTitle] = useState('');
  const [newClientKanneHand, setNewClientKanneHand] = useState(100);
  const [kanneBusy, setKanneBusy] = useState(false);
  const [officeKannes, setOfficeKannes] = useState<KanneSabotay[]>([]);
  const [officeKanneFilter, setOfficeKanneFilter] = useState<'ALL' | 'INACTIVE'>('ALL');
  const [officeKanneSearch, setOfficeKanneSearch] = useState('');
  const [confirmDeleteKanneId, setConfirmDeleteKanneId] = useState<string | null>(null);
  const [deletingKanneIds, setDeletingKanneIds] = useState<Set<string>>(() => new Set());
  const [selectedOfficeKanneIds, setSelectedOfficeKanneIds] = useState<Set<string>>(() => new Set());
  const [officeKanneRapidDelete, setOfficeKanneRapidDelete] = useState(false);
  const [officeKanneBatchBusy, setOfficeKanneBatchBusy] = useState(false);
  const [confirmBatchOfficeKannes, setConfirmBatchOfficeKannes] = useState(false);

  // --- Blocked Savings Office Form ---
  const [blkAmount, setBlkAmount] = useState('5000');
  const [blkMonths, setBlkMonths] = useState(3);
  const [blkSignature, setBlkSignature] = useState('');
  const [blkBusy, setBlkBusy] = useState(false);

  // --- Loan Repayment State ---
  const [repayAmount, setRepayAmount] = useState('6500');
  const [repayAwardPoint, setRepayAwardPoint] = useState(true);
  const [repayNote, setRepayNote] = useState('');
  const [repayBusy, setRepayBusy] = useState(false);

  // --- Approved Top-Up Handover State (Cashier only sees Apwouve / Remèt) ---
  const [approvedTopUps, setApprovedTopUps] = useState<LoanTopUpRequest[]>([]);
  const [topUpBusyId, setTopUpBusyId] = useState<string | null>(null);

  // --- Agent Personalized Kanè Dossier Form State ---
  const [pkFullName, setPkFullName] = useState('');
  const [pkPhone, setPkPhone] = useState('');
  const [pkZone, setPkZone] = useState<string>(ZONES[1]);
  const [pkIdType, setPkIdType] = useState<'CIN' | 'Lisans Kondwi' | 'Paspò'>('CIN');
  const [pkCinNumber, setPkCinNumber] = useState('');
  const [pkIdPhotoPreview, setPkIdPhotoPreview] = useState('');
  const [pkBusyPhoto, setPkBusyPhoto] = useState(false);
  const [pkTitle, setPkTitle] = useState('Plan Epay Pèsonalize');
  const [pkDailyAmount, setPkDailyAmount] = useState('100');
  const [pkDays, setPkDays] = useState('120');
  const [pkInitialDeposit, setPkInitialDeposit] = useState('500');
  const [pkSignature, setPkSignature] = useState('');
  const [pkSubmitting, setPkSubmitting] = useState(false);

  // --- Partner Business Onboarding State ---
  const [ptBizName, setPtBizName] = useState('');
  const [ptBizType, setPtBizType] = useState<PartnerBusinessType>('Boutik Manje');
  const [ptOwnerName, setPtOwnerName] = useState('');
  const [ptWhatsappPhone, setPtWhatsappPhone] = useState('');
  const [ptAddressZone, setPtAddressZone] = useState('');
  const [ptIdType, setPtIdType] = useState<'CIN' | 'Lisans Kondwi' | 'Paspò'>('CIN');
  const [ptIdNumber, setPtIdNumber] = useState('');
  const [ptIdExpiryDate, setPtIdExpiryDate] = useState('');
  const [ptIdPhotoPreview, setPtIdPhotoPreview] = useState('');
  const [ptIdVerifyPayload, setPtIdVerifyPayload] = useState('');
  const [ptIdVerifying, setPtIdVerifying] = useState(false);
  const [ptIdVerifyProgress, setPtIdVerifyProgress] = useState(0);
  const [ptIdPhotoBaseValid, setPtIdPhotoBaseValid] = useState(false);
  const [ptIdVerifyFeedback, setPtIdVerifyFeedback] = useState<{
    valid: boolean;
    status: IdVerificationStatus;
    detectedIdType?: string;
    typeMatches?: boolean;
    summary: string;
  } | null>(null);
  const [ptBusyPhoto, setPtBusyPhoto] = useState(false);
  const [ptSignature, setPtSignature] = useState('');
  const [ptSubmitting, setPtSubmitting] = useState(false);
  const [lastCreatedPartner, setLastCreatedPartner] = useState<PartnerBusiness | null>(null);
  const [recentPartners, setRecentPartners] = useState<PartnerBusiness[]>([]);

  // --- JÈN YO ANVAN (20 Plas) State ---
  const [jyaEntries, setJyaEntries] = useState<JenYoAnvanEntry[]>([]);
  const [jyaRegisteredCount, setJyaRegisteredCount] = useState<number>(0);

  // --- Lis Nwa & Randevou State ---
  const [blacklistEntries, setBlacklistEntries] = useState<BlacklistEntry[]>([]);
  const [blacklistAppointments, setBlacklistAppointments] = useState<BlacklistAppointment[]>([]);
  const [agentUsersList, setAgentUsersList] = useState<UserProfile[]>([]);
  const [agentLoansList, setAgentLoansList] = useState<LoanApplication[]>([]);

  // --- Baz Achiv Biwo (Achiv Foto Tranzaksyon) & Sòvgad Dosye Biwo State ---
  const [receiptArchiveEntries, setReceiptArchiveEntries] = useState<OfficeReceiptArchiveEntry[]>([]);
  const [officeDossierBackups, setOfficeDossierBackups] = useState<OfficeDossierBackup[]>([]);
  const [agentLoanPayments, setAgentLoanPayments] = useState<LoanPayment[]>([]);
  const [agentCaissesCounters, setAgentCaissesCounters] = useState<CaissesCounters>(
    EMPTY_CAISSES_COUNTERS
  );
  const [agentTournamentCount, setAgentTournamentCount] = useState<number>(0);

  // --- Sòl Fòtres Agent Payment Tracking State ---
  const [solPlanFilter, setSolPlanFilter] = useState<'ALL' | SolPlanId>('ALL');
  const [solSearch, setSolSearch] = useState('');
  const [solPayMethod, setSolPayMethod] = useState<
    'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash'
  >(agentContract.branch === 'Biwo Solino' ? 'Biwo Solino' : 'Biwo Delmas 24');
  const [solPayBusyId, setSolPayBusyId] = useState<string | null>(null);

  const wkArchiveIdRef = useRef<string | null>(null);
  const pkArchiveIdRef = useRef<string | null>(null);
  const ptArchiveIdRef = useRef<string | null>(null);

  // Real-time synchronization listener on selected client's shared Ti Kanè Sabotay & Digital Receipts
  useEffect(() => {
    if (!selectedClient?.uid) {
      setClientReceipts([]);
      return;
    }

    const toMs = (val: unknown): number => getAppTimestampMs(val);

    const kanneQ = query(
      collection(db, 'kanneSabotay'),
      where('userId', '==', selectedClient.uid),
      limit(15)
    );
    const unsubKanne = onSnapshot(
      kanneQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as KanneSabotay), id: d.id }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setClientKannes(list);
        setSelectedKanne((prev) => {
          if (prev) {
            const refreshed = list.find((item) => item.id === prev.id);
            if (refreshed) return refreshed;
          }
          return list.find((item) => item.status !== 'Retire') || list[0] || null;
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'kanneSabotay')
    );

    const rcptQ = query(
      collection(db, 'digitalReceipts'),
      where('userId', '==', selectedClient.uid),
      limit(15)
    );
    const unsubReceipts = onSnapshot(
      rcptQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as DigitalReceipt), id: d.id }))
          .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
        setClientReceipts(list);
      },
      () => {
        // Non-fatal if receipts listener cannot subscribe
      }
    );

    return () => {
      unsubKanne();
      unsubReceipts();
    };
  }, [selectedClient?.uid]);

  // Real-time office registry of client Ti Kanè accounts so agents can track opening dates, unpaid durations, and delete unused carnets
  useEffect(() => {
    if (section !== 'kanne' && section !== 'jya') return;
    const allQ = query(
      collection(db, 'kanneSabotay'),
      orderBy('createdAt', 'desc'),
      limit(120)
    );
    const unsub = onSnapshot(
      allQ,
      (snap) => {
        setOfficeKannes(snap.docs.map((d) => ({ ...(d.data() as KanneSabotay), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'kanneSabotay')
    );
    return () => unsub();
  }, [section]);

  // Real-time JÈN YO ANVAN (20 Plas) roster & live counter
  useEffect(() => {
    if (section !== 'jya') return;
    const jyaQ = query(collection(db, 'jenYoAnvan'), orderBy('createdAt', 'desc'), limit(25));
    const unsubEntries = onSnapshot(
      jyaQ,
      (snap) => {
        setJyaEntries(snap.docs.map((d) => ({ ...(d.data() as JenYoAnvanEntry), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'jenYoAnvan')
    );
    const unsubMeta = onSnapshot(
      doc(db, 'publicMeta', 'jenYoAnvan'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { registeredCount?: number };
          setJyaRegisteredCount(Math.max(0, Number(data.registeredCount ?? 0)));
        } else {
          setJyaRegisteredCount(0);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'publicMeta/jenYoAnvan')
    );
    return () => {
      unsubEntries();
      unsubMeta();
    };
  }, [section]);

  // Real-time recent Partner Businesses list when inside Partners section
  useEffect(() => {
    if (section !== 'partners') return;
    const partnersQ = query(
      collection(db, 'partnerBusinesses'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsub = onSnapshot(
      partnersQ,
      (snap) => {
        setRecentPartners(snap.docs.map((d) => d.data() as PartnerBusiness));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'partnerBusinesses')
    );
    return () => unsub();
  }, [section]);

  // Real-time Lis Nwa (Blacklist), Regularization Appointments & Loan Workflow when inside Blacklist or Workflow section
  useEffect(() => {
    if (section !== 'blacklist' && section !== 'workflow') return;
    const unsubLoans = onSnapshot(
      query(collection(db, 'loanApplications'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setAgentLoansList(snap.docs.map((d) => d.data() as LoanApplication));
      },
      () => {}
    );

    if (section !== 'blacklist') {
      return () => {
        unsubLoans();
      };
    }

    const unsubBl = onSnapshot(
      query(collection(db, 'blacklistEntries'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setBlacklistEntries(
          snap.docs.map((d) => ({ ...(d.data() as BlacklistEntry), id: d.id }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'blacklistEntries')
    );
    const unsubApt = onSnapshot(
      query(collection(db, 'blacklistAppointments'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setBlacklistAppointments(
          snap.docs.map((d) => ({ ...(d.data() as BlacklistAppointment), id: d.id }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'blacklistAppointments')
    );
    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(80)),
      (snap) => {
        setAgentUsersList(snap.docs.map((d) => d.data() as UserProfile));
      },
      () => {}
    );
    return () => {
      unsubLoans();
      unsubBl();
      unsubApt();
      unsubUsers();
    };
  }, [section]);

  // Real-time listener ONLY on Admin-approved / disbursed Top-Up requests for Cashiers (strict RBAC: cannot see Ankou)
  useEffect(() => {
    if (agentRole === 'Anketè Teren') {
      setApprovedTopUps([]);
      return;
    }
    const topUpQ = query(
      collection(db, 'loanTopUpRequests'),
      where('status', 'in', ['Apwouve', 'Remèt']),
      limit(100)
    );
    const unsub = onSnapshot(
      topUpQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ ...(d.data() as LoanTopUpRequest), id: d.id }))
          .sort((a, b) => getAppTimestampMs(b.createdAt) - getAppTimestampMs(a.createdAt));
        setApprovedTopUps(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'loanTopUpRequests')
    );
    return () => unsub();
  }, [agentRole]);

  // Real-time Baz Achiv Biwo (Achiv Foto Tranzaksyon) & site registration/payment counts
  useEffect(() => {
    if (section !== 'receipt_archive') return;
    const unsubArchive = onSnapshot(
      query(collection(db, 'officeReceiptArchive'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        setReceiptArchiveEntries(
          snap.docs.map((d) => ({ ...(d.data() as OfficeReceiptArchiveEntry), id: d.id }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'officeReceiptArchive')
    );
    const unsubLoans = onSnapshot(
      query(collection(db, 'loanApplications'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        setAgentLoansList(snap.docs.map((d) => d.data() as LoanApplication));
      },
      () => {}
    );
    const unsubPay = onSnapshot(
      query(collection(db, 'loanPayments'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        setAgentLoanPayments(snap.docs.map((d) => d.data() as LoanPayment));
      },
      () => {}
    );
    const unsubCaisses = onSnapshot(
      doc(db, 'publicMeta', 'caisses'),
      (snap) => {
        setAgentCaissesCounters(buildCaissesCountersFromSnapshot(snap));
      },
      () => {}
    );
    const unsubTourney = onSnapshot(
      doc(db, 'publicMeta', 'tournament'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as { registeredCount?: number };
          setAgentTournamentCount(Math.max(0, Number(d.registeredCount ?? 0)));
        }
      },
      () => {}
    );
    return () => {
      unsubArchive();
      unsubLoans();
      unsubPay();
      unsubCaisses();
      unsubTourney();
    };
  }, [section]);

  // Real-time Achiv & Sòvgad Dosye Biwo (strictly segregated by role category)
  useEffect(() => {
    if (section !== 'dossier_backup' && section !== 'field_dossier_backup') return;
    const category = section === 'field_dossier_backup' ? 'anket_teren' : 'kesye_biwo';
    const q = query(
      collection(db, 'officeDossierBackups'),
      where('dossierCategory', '==', category),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as OfficeDossierBackup), id: d.id }))
          .sort((a, b) => getAppTimestampMs(b.createdAt) - getAppTimestampMs(a.createdAt));
        setOfficeDossierBackups(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'officeDossierBackups')
    );
    return () => unsub();
  }, [section]);

  // Pre-fill personalized Kanè dossier fields when a client is selected
  useEffect(() => {
    if (!selectedClient) return;
    setPkFullName((prev) => prev || selectedClient.displayName || '');
    setPkPhone((prev) => prev || selectedClient.phone || '');
    if (selectedClient.zone) setPkZone(selectedClient.zone);
  }, [selectedClient]);

  const handleDeleteKanneFromRegistry = async (kanne: KanneSabotay) => {
    setDeletingKanneIds((prev) => {
      const next = new Set(prev);
      next.add(kanne.id);
      return next;
    });
    setError(null);
    try {
      await deleteKanneSabotayByStaff(kanne.id);
      setOfficeKannes((prev) => prev.filter((item) => item.id !== kanne.id));
      setSelectedOfficeKanneIds((prev) => {
        const next = new Set(prev);
        next.delete(kanne.id);
        return next;
      });
      if (selectedKanne?.id === kanne.id) {
        setSelectedKanne(null);
      }
      setConfirmDeleteKanneId((prev) => (prev === kanne.id ? null : prev));
      setToast(`🗑️ Kanè "${kanne.title}" (${kanne.userName}) efase nèt paske l pa sèvi ankò.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan efasman Kanè a.');
    } finally {
      setDeletingKanneIds((prev) => {
        const next = new Set(prev);
        next.delete(kanne.id);
        return next;
      });
    }
  };

  const handleBatchDeleteOfficeKannes = async (ids: string[]) => {
    if (ids.length === 0 || officeKanneBatchBusy) return;
    setOfficeKanneBatchBusy(true);
    setError(null);
    const succeeded: string[] = [];
    let failedCount = 0;
    try {
      const CHUNK_SIZE = 10;
      for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
        const chunk = ids.slice(i, i + CHUNK_SIZE);
        const results = await Promise.allSettled(
          chunk.map(async (id) => {
            await deleteKanneSabotayByStaff(id);
            return id;
          })
        );
        for (const r of results) {
          if (r.status === 'fulfilled') succeeded.push(r.value);
          else failedCount += 1;
        }
      }
      if (succeeded.length > 0) {
        const deletedSet = new Set(succeeded);
        setOfficeKannes((prev) => prev.filter((item) => !deletedSet.has(item.id)));
        setSelectedOfficeKanneIds((prev) => {
          const next = new Set(prev);
          succeeded.forEach((id) => next.delete(id));
          return next;
        });
        if (selectedKanne && deletedSet.has(selectedKanne.id)) {
          setSelectedKanne(null);
        }
      }
      setConfirmBatchOfficeKannes(false);
      if (failedCount > 0 && succeeded.length > 0) {
        setToast(`🗑️ ${succeeded.length} kanè efase nèt, men ${failedCount} pa t kapab efase.`);
      } else if (failedCount > 0) {
        setError('Pa t kapab efase kanè yo. Verifye koneksyon an.');
      } else {
        setToast(`🗑️ ${succeeded.length} kanè efase nèt yon sèl kou.`);
      }
    } finally {
      setOfficeKanneBatchBusy(false);
    }
  };

  const loadClientBundle = async (client: UserProfile) => {
    setSelectedClient(client);
    setSelectedKanne(null);
    try {
      const bundle = await fetchClientBundle(client.uid);
      setClientLoans(bundle.loans);
      setClientKannes(bundle.kanneList);
      setClientBlocked(bundle.blockedSavings);
      setClientLoyalty(bundle.loyalty);
      if (bundle.kanneList.length > 0) {
        setSelectedKanne(
          bundle.kanneList.find((k) => k.status !== 'Retire') || bundle.kanneList[0]
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan chajman dosye kliyan an.');
    }
  };

  const handleSelectYouthForDeposit = async (entry: JenYoAnvanEntry) => {
    setError(null);
    setToast(null);
    try {
      const q = (entry.clientCode || entry.whatsappPhone || '').trim();
      if (q) {
        const matches = await searchClientsByQuery(q);
        const exact = matches.find((u) => u.uid === entry.userId) || matches[0];
        if (exact) {
          await loadClientBundle(exact);
          setSection('kanne');
          setToast(`📒 Kont Ti Kanè ${entry.fullName} chaje. W ap kapab anrejistre depo a dirèkteman.`);
          return;
        }
      }
      const fallbackClient: UserProfile = {
        uid: entry.userId,
        displayName: entry.fullName,
        email: '',
        phone: entry.whatsappPhone,
        zone: entry.zone,
        clientCode: entry.clientCode || generateClientCode(entry.userId),
        clientStatus: '🟢 Fidèl',
        walletBalance: 0,
        totalLoanDisbursed: 0,
        totalPaymentsMade: 0,
      };
      await loadClientBundle(fallbackClient);
      setSection('kanne');
      setToast(`📒 Kont Ti Kanè ${entry.fullName} chaje. W ap kapab anrejistre depo a dirèkteman.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan chajman Ti Kanè jèn nan.');
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setToast(null);
    const clean = searchQuery.trim();
    if (!clean) return;
    setSearching(true);
    try {
      const users = await searchClientsByQuery(clean);
      setSearchResults(users);
      if (users.length === 1) {
        await loadClientBundle(users[0]);
      } else if (users.length === 0) {
        setError(`Okenn kliyan pa jwenn pou "${clean}". Verifye telefòn nan oswa kòd FMK-... la.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan rechèch kliyan an.');
    } finally {
      setSearching(false);
    }
  };

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);

    const digits = normalizePhoneDigits(wkPhone);
    if (wkName.trim().length < 2 || digits.length < 7) {
      setError('Tanpri antre non konplè kliyan an ak yon nimewo telefòn valab.');
      return;
    }
    if (!wkBusiness.trim() || !wkAddress.trim() || !wkIdNumber.trim()) {
      setError('Tanpri ranpli kalite komès la, adrès la, ak nimewo pyès idantite a.');
      return;
    }

    // Condition B: Date d'Expiration obligatwa
    const effectiveExpiry = (wkIdExpiryDate || wkFaceCheck.detectedExpiryDate || '').trim();
    if (
      checkIdExpiryDate(effectiveExpiry).expired ||
      wkFaceCheck.isExpired ||
      wkFaceCheck.idVerificationStatus === 'Espire'
    ) {
      setError(EXPIRED_ID_ALERT);
      return;
    }

    if (wkFaceCheck.typeMismatch || wkFaceCheck.idVerificationStatus !== 'Bon') {
      setError(
        wkFaceCheck.idVerificationNote ||
          `🚨 ERÈ TIP PYÈS IDANTITE : Foto kat idantite a dwe yon « ${wkIdType} » ki klè epi verifye anvan enskripsyon an.`
      );
      return;
    }

    // Condition C: Foto kat ID + Selfie + Face Match obligatwa
    if (!wkFaceCheck.idPhotoPreview || !wkFaceCheck.selfiePhotoPreview || !wkFaceCheck.faceVerified) {
      setError('Pyès idantite ak selfie kliyan an dwe verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a anvan enskripsyon an.');
      return;
    }

    // Condition A: Anti-Doublon (Kat Idantite + Telefòn nan kliyan_yo / loanApplications / rejis)
    if (wkFaceCheck.duplicateBlocked) {
      setError(wkFaceCheck.duplicateMessage || DUPLICATE_CLIENT_ALERT);
      return;
    }

    const wkSep = checkOfficeSeparationConflict({
      targetZoneOrBranch: wkZone,
      phone: wkPhone,
      fullName: wkName,
      authorizedAgents,
      currentAgent: agentContract,
    });
    if (wkSep.blocked) {
      setError(wkSep.message);
      return;
    }

    if (!wkClientSignature || !wkGuarantorName.trim() || !wkGuarantorPhone.trim() || !wkGuarantorSignature) {
      setError('Tanpri pran siyati kliyan an ak tout enfòmasyon + siyati garan (aval) li.');
      return;
    }

    setWkSubmitting(true);
    try {
      const eligibility = await checkClientRegistrationEligibility({
        idType: wkIdType,
        idNumber: wkIdNumber.trim(),
        detectedIdNumber: wkFaceCheck.detectedIdNumber,
        phone: wkPhone.trim(),
        currentUserId: agentContract.agentUid,
        isVerified: true,
        isOfficeAgent: true,
        requireBrandNew: true,
        localApplications: [],
      });
      if (eligibility.isBlocked) {
        setError(eligibility.message || DUPLICATE_CLIENT_ALERT);
        setWkSubmitting(false);
        return;
      }

      if (!wkFaceCheck.allConditionsVerified) {
        setError(
          'Tout 3 kondisyon yo (Poko Enskri, Kat Poko Ekspire, ak Verifikasyon Vizaj Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a) dwe konfime anvan enskripsyon an.'
        );
        setWkSubmitting(false);
        return;
      }

      const wkAmtRaw = Math.round(Number(wkAmount));
      if (!Number.isFinite(wkAmtRaw) || wkAmtRaw < LOAN_MIN_AMOUNT || wkAmtRaw > LOAN_MAX_AMOUNT) {
        setError('Montan prè a dwe ant 5,000 Goud ak 50,000,000 Goud.');
        setWkSubmitting(false);
        return;
      }

      const wkCalc = calculateLoan(wkAmtRaw, wkMonths);
      // Reuse existing authenticated client account if same phone is already registered so phone & bureau stay 100% synced
      const matchedExistingUsers = await searchClientsByQuery(digits).catch(() => []);
      const existingOwner = matchedExistingUsers.find(
        (u) => normalizePhoneDigits(u.phoneNormalized || u.phone) === digits
      );
      const walkinUid = existingOwner
        ? existingOwner.uid
        : `walkin_${digits}_${Date.now().toString(36)}`.slice(0, 120);
      const clientCode = existingOwner?.clientCode || generateClientCode(walkinUid);
      const receiptNumber = generateReceiptNumber();
      const haiti = getHaitiTimeInfo();

      const clientProfile: UserProfile = {
        uid: walkinUid,
        clientCode,
        displayName: existingOwner?.displayName || wkName.trim().slice(0, 100),
        email: existingOwner?.email || `${clientCode.toLowerCase()}@fotres.local`,
        phone: wkPhone.trim().slice(0, 30),
        phoneNormalized: digits,
        zone: wkZone,
        clientStatus: existingOwner?.clientStatus || '🟢 Fidèl',
        walletBalance: Number(existingOwner?.walletBalance || 0),
        totalLoanDisbursed: Number(existingOwner?.totalLoanDisbursed || 0),
        totalPaymentsMade: Number(existingOwner?.totalPaymentsMade || 0),
      };

      const loanId = generateSafeId('loan');
      const loanApp: LoanApplication = {
        id: loanId,
        userId: walkinUid,
        clientCode,
        userEmail: clientProfile.email,
        type: 'business_loan',
        fullName: wkName.trim().slice(0, 100),
        phone: wkPhone.trim().slice(0, 30),
        phoneNormalized: digits,
        zone: wkZone,
        businessType: wkBusiness.trim().slice(0, 120),
        address: wkAddress.trim().slice(0, 200),
        monthlyRevenue: 25000,
        projectDetails: `Enskripsyon kach an pèsòn nan ${agentContract.branch} (Prè ${formatGoud(wkCalc.amount)} Goud / ${formatGoudDecimal(wkCalc.haitianDollars)} Dola Ayisyen).`,
        presentationMethod: `Gichè ${agentContract.branch}`,
        idType: wkIdType,
        idNumber: wkIdNumber.trim().slice(0, 60),
        idExpiryDate: effectiveExpiry.slice(0, 20),
        idVerificationStatus: wkFaceCheck.idVerificationStatus || 'Bon',
        idVerificationNote: wkFaceCheck.idVerificationNote || 'Verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a.',
        idPhotoPreview: wkFaceCheck.idPhotoPreview,
        selfiePhotoPreview: wkFaceCheck.selfiePhotoPreview,
        faceVerified: true,
        faceMatchSummary: wkFaceCheck.faceMatchSummary,
        clientSignatureDataUrl: wkClientSignature,
        guarantorName: wkGuarantorName.trim().slice(0, 100),
        guarantorPhone: wkGuarantorPhone.trim().slice(0, 30),
        guarantorSignatureDataUrl: wkGuarantorSignature,
        createdByAgentName: agentContract.agentCode,
        createdByAgentCode: agentContract.agentCode,
        officeReceiptNumber: receiptNumber,
        amount: wkCalc.amount,
        months: wkCalc.months,
        monthlyPayment: wkCalc.monthlyPayment,
        totalRepayment: wkCalc.totalRepayment,
        paymentMethod: agentContract.branch === 'Biwo Solino' ? 'Natcash' : 'MonCash',
        transactionCode: receiptNumber,
        receiptPhotoPreview: 'BIWO_KACH_157_50G',
        acceptedTerms: true,
        acceptedDiscipline: true,
        status: 'Ankou',
        adminNote: '',
      };

      const receipt: DigitalReceipt = {
        id: generateSafeId('rcpt'),
        receiptNumber,
        userId: walkinUid,
        clientCode,
        clientName: clientProfile.displayName,
        clientPhone: clientProfile.phone,
        operationType: 'Enskripsyon Prè 157.50G',
        amount: REGISTRATION_TOTAL_FEE,
        newBalance: 0,
        loyaltyPoints: 0,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: `Kliyan enskri nan biwo pou Prè ${formatGoud(wkCalc.amount)} G. Kontè 30 jou anvan tès evalyasyon an kòmanse.`,
      };

      await recordOfficeWalkInRegistrationAtomic({
        clientProfile,
        loanApp,
        detectedIdNumber: wkFaceCheck.detectedIdNumber,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        receipt,
      });

      void saveOrUpdateClientIdArchiveEntry({
        archiveId: wkArchiveIdRef.current,
        userId: agentContract.agentUid,
        clientCode,
        userEmail: clientProfile.email,
        fullName: loanApp.fullName,
        phone: loanApp.phone,
        idType: loanApp.idType,
        idNumber: loanApp.idNumber,
        idExpiryDate: loanApp.idExpiryDate,
        idVerificationStatus: loanApp.idVerificationStatus,
        idVerificationNote: loanApp.idVerificationNote,
        idPhotoPreview: loanApp.idPhotoPreview,
        selfiePhotoPreview: loanApp.selfiePhotoPreview,
        faceVerified: true,
        faceMatchSummary: loanApp.faceMatchSummary,
        sourceModule: 'Gichè Biwo',
        sourceRecordId: loanId,
        submittedByEmail: agentContract.agentEmail,
      });
      wkArchiveIdRef.current = null;

      void ensureClientDebitCard({
        uid: clientProfile.uid,
        clientCode: clientProfile.clientCode,
        holderName: clientProfile.displayName,
        phone: clientProfile.phone,
      });

      setActiveReceipt(receipt);
      setToast(
        `✅ Kliyan ${clientProfile.displayName} (${clientCode}) enskri! Kontè 30 jou anvan tès la kòmanse.`
      );
      setWkName('');
      setWkPhone('');
      setWkBusiness('');
      setWkAddress('');
      setWkIdNumber('');
      setWkIdExpiryDate('');
      setWkFaceCheck({
        idPhotoPreview: '',
        selfiePhotoPreview: '',
        faceVerified: false,
        faceMatchSummary: '',
      });
      setWkClientSignature('');
      setWkGuarantorName('');
      setWkGuarantorPhone('');
      setWkGuarantorSignature('');
      await loadClientBundle(clientProfile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè pandan enskripsyon kliyan an.');
    } finally {
      setWkSubmitting(false);
    }
  };

  const handleCreateClientKanne = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setError(null);
    const activeExisting = clientKannes.find((k) => k.status !== 'Retire');
    if (activeExisting) {
      setSelectedKanne(activeExisting);
      setError(
        `Kliyan an deja gen yon Kanè Inik 120 Kaz ki aktif (« ${activeExisting.title} »). Tout depo biwo fèt sou menm kanè sa a.`
      );
      return;
    }

    const cleanTitle = newClientKanneTitle.trim();
    const hand = Math.max(10, Math.round(Number(newClientKanneHand) || 100));
    if (cleanTitle.length < 2) {
      setError('Bay Kanè Sabotay kliyan an yon non (egz: Kanè Kès Solino).');
      return;
    }
    setKanneBusy(true);
    try {
      const id = generateSafeId('kan');
      const payload: KanneSabotay = {
        id,
        userId: selectedClient.uid,
        clientCode: selectedClient.clientCode || generateClientCode(selectedClient.uid),
        userName: selectedClient.displayName,
        phone: selectedClient.phone,
        phoneNormalized: selectedClient.phoneNormalized || normalizePhoneDigits(selectedClient.phone),
        title: cleanTitle.slice(0, 100),
        handAmount: hand,
        totalCases: TOTAL_KANNE_CASES,
        filledCases: 0,
        currentBalance: 0,
        targetTotal: hand * TOTAL_KANNE_CASES,
        managementFeesDeducted: 0,
        feeMilestonesPaid: 0,
        caseDatesJson: '{}',
        lastAgentName: agentConfidentialLabel,
        status: 'Aktif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'kanneSabotay', id), payload);
      setNewClientKanneTitle('');
      setSelectedKanne(payload);
      setToast(
        `✅ Kanè Inik 120 Kaz "${cleanTitle}" kreye epi senkronize an dirèk ak telefòn ${selectedClient.displayName}!`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'kanneSabotay');
    } finally {
      setKanneBusy(false);
    }
  };

  const handleKanneTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !selectedKanne) {
      setError('Chwazi yon kliyan ak yon Kanè Sabotay anvan.');
      return;
    }
    setError(null);
    setToast(null);
    const haiti = getHaitiTimeInfo();
    const receiptNumber = generateReceiptNumber();
    const depositStamp = `${haiti.dateLabel} · ${haiti.timeLabel}`;
    const amount =
      kanneMode === 'deposit'
        ? Math.round(selectedKanne.handAmount * Math.max(1, kanneCasesCount) * 100) / 100
        : Math.round(Math.max(1, Number(kanneWithdrawAmount) || 0) * 100) / 100;

    if (amount <= 0) {
      setError('Antre yon montan valab.');
      return;
    }

    setKanneBusy(true);
    try {
      const kTotalCases = Math.max(1, Number(selectedKanne.totalCases || TOTAL_KANNE_CASES));
      const prevFilled = Number(selectedKanne.filledCases || 0);
      const nextFilledEst = Math.min(kTotalCases, prevFilled + Math.max(1, kanneCasesCount));
      const baseNote =
        kanneMode === 'deposit'
          ? `Kanè "${selectedKanne.title}" (+${kanneCasesCount} kaz · ${nextFilledEst}/${kTotalCases} kaz)`
          : `Retrè Epay nan Biwo sou Kanè "${selectedKanne.title}"`;

      const receipt: DigitalReceipt = {
        id: generateSafeId('rcpt'),
        receiptNumber,
        userId: selectedClient.uid,
        clientCode: selectedClient.clientCode,
        clientName: selectedClient.displayName,
        clientPhone: selectedClient.phone,
        operationType: kanneMode === 'deposit' ? 'Depo Kanè Sabotay' : 'Retrè Epay',
        amount,
        newBalance: selectedKanne.currentBalance,
        loyaltyPoints: clientLoyalty?.points || 0,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: baseNote,
      };

      const res = await recordKanneSabotayTransactionAtomic({
        kanneId: selectedKanne.id,
        mode: kanneMode,
        casesCount: kanneCasesCount,
        amount,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        depositTimestampLabel: depositStamp,
        receipt,
      });

      const feeNote =
        res.feeDeductedNow > 0
          ? ` · Frè jesyon palye 20 jou (Kaz ${res.crossedMilestones.map((m) => `#${m}`).join(', ')}): -${res.feeDeductedNow} Goud`
          : '';
      const finalReceipt: DigitalReceipt = {
        ...receipt,
        newBalance: res.newBalance,
        notes: `${baseNote}${feeNote}`.slice(0, 300),
      };
      setActiveReceipt(finalReceipt);
      setKanneWithdrawAmount('');
      setToast(
        `✅ ${kanneMode === 'deposit' ? 'Depo' : 'Retrè'} anrejistre & senkronize! Nouvo balans Kanè: ${formatGoudDecimal(res.newBalance)} G (${res.newFilledCases}/${kTotalCases} kaz)${res.feeDeductedNow > 0 ? ` · Frè 20j: -${res.feeDeductedNow} G` : ''}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan operasyon Kanè Sabotay la.');
    } finally {
      setKanneBusy(false);
    }
  };

  const handleAgentPersonalizedKanneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);
    const pkSep = checkOfficeSeparationConflict({
      targetZoneOrBranch: pkZone,
      phone: pkPhone,
      fullName: pkFullName,
      authorizedAgents,
      currentAgent: agentContract,
    });
    if (pkSep.blocked) {
      setError(pkSep.message);
      return;
    }
    setPkSubmitting(true);
    try {
      const res = await createAgentPersonalizedKanneAtomic({
        fullName: pkFullName,
        phone: pkPhone,
        zone: pkZone,
        cinNumber: pkCinNumber,
        idPhotoPreview: pkIdPhotoPreview,
        clientSignatureDataUrl: pkSignature,
        title: pkTitle,
        dailyAmount: Number(pkDailyAmount) || 0,
        days: Number(pkDays) || 0,
        initialDepositGoud: Number(pkInitialDeposit) || 0,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        existingClient: selectedClient,
      });

      await saveOrUpdateClientIdArchiveEntry({
        archiveId: pkArchiveIdRef.current,
        userId: agentContract.agentUid,
        clientCode: res.clientProfile.clientCode,
        userEmail: res.clientProfile.email,
        fullName: res.clientProfile.displayName,
        phone: res.clientProfile.phone,
        idType: pkIdType,
        idNumber: pkCinNumber.trim(),
        idVerificationStatus: 'Bon',
        idPhotoPreview: pkIdPhotoPreview,
        sourceModule: 'Kanè Pèsonalize',
        sourceRecordId: res.kanne.id,
        submittedByEmail: agentContract.agentEmail,
      });
      pkArchiveIdRef.current = null;

      await loadClientBundle(res.clientProfile);
      setSelectedKanne(res.kanne);
      setActiveReceipt(res.receipt);
      setPkCinNumber('');
      setPkIdPhotoPreview('');
      setPkSignature('');
      setToast(
        `✅ Plan Epay Pèsonalize "${res.kanne.title}" (${res.kanne.totalCases} jou) kreye pou ${res.clientProfile.displayName}!${res.debitCardActivated ? ' 💳 Kat Debi li aktive tou (500G+).' : ''}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erè pandan kreyasyon Plan Epay Pèsonalize a.'
      );
    } finally {
      setPkSubmitting(false);
    }
  };

  const runPartnerIdVerification = async (
    imageDataUrl: string,
    selectedType: 'CIN' | 'Lisans Kondwi' | 'Paspò',
    expiry: string,
    uploadedPhotoUrl?: string
  ) => {
    setPtIdVerifying(true);
    setPtIdVerifyProgress((p) => (p > 40 ? p : 50));
    const progressTimer = window.setInterval(() => {
      setPtIdVerifyProgress((prev) => (prev < 94 ? prev + 11 : prev));
    }, 90);

    try {
      const expiryCheck = checkIdExpiryDate(expiry);
      if (expiryCheck.expired) {
        setPtIdPhotoBaseValid(false);
        setPtIdVerifyProgress(100);
        setPtIdVerifyFeedback({
          valid: false,
          status: 'Espire',
          summary: EXPIRED_ID_ALERT,
        });
        return;
      }

      const localClarity = await analyzeIdClarityLocally(imageDataUrl);
      if (!localClarity.isClear) {
        setPtIdPhotoBaseValid(false);
        setPtIdVerifyProgress(100);
        setPtIdVerifyFeedback({
          valid: false,
          status: 'Pa Klè',
          summary:
            localClarity.reason ||
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }

      const res = await fetch('/api/verify-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          idType: selectedType,
          expiryDate: expiry,
        }),
      });
      const result = (await res.json()) as {
        valid?: boolean;
        status?: IdVerificationStatus;
        isClear?: boolean;
        isAuthentic?: boolean;
        typeMatches?: boolean;
        detectedIdType?: string;
        detectedIdNumber?: string;
        detectedExpiryDate?: string;
        summary?: string;
      };

      setPtIdVerifyProgress(100);

      const detectedExpiryCheck = checkIdExpiryDate(result.detectedExpiryDate || expiry);
      const status: IdVerificationStatus =
        result.status === 'Pa Koresponn' || result.typeMatches === false
          ? 'Pa Koresponn'
          : detectedExpiryCheck.expired
            ? 'Espire'
            : result.status || (result.valid ? 'Bon' : 'Pa Klè');
      const typeMatches = status !== 'Pa Koresponn' && result.typeMatches !== false;

      if (typeMatches && result.detectedExpiryDate && !expiry) {
        setPtIdExpiryDate(result.detectedExpiryDate);
      }
      if (typeMatches && result.detectedIdNumber && !ptIdNumber.trim()) {
        setPtIdNumber(result.detectedIdNumber.trim());
      }

      if (!res.ok) {
        setPtIdPhotoBaseValid(false);
        const failSummary =
          result.summary ||
          '⚠️ PYÈS LA MAL PARÈT : Verifikasyon an pa reyisi kounye a. Tanpri repran yon foto ki klè.';
        setPtIdVerifyFeedback({
          valid: false,
          status: result.status || 'Pa Klè',
          detectedIdType: result.detectedIdType,
          typeMatches: false,
          summary: failSummary,
        });
        return;
      }

      const isValid =
        Boolean(result.valid) &&
        status === 'Bon' &&
        typeMatches &&
        !detectedExpiryCheck.expired;
      setPtIdPhotoBaseValid(
        Boolean(
          isValid &&
            result.isClear !== false &&
            result.isAuthentic !== false &&
            typeMatches &&
            !detectedExpiryCheck.expired
        )
      );
      const summaryText =
        status === 'Espire'
          ? EXPIRED_ID_ALERT
          : result.summary ||
            (isValid
              ? `✅ PYÈS LA BON (${selectedType}) : Kat mèt boutik la klè, otantik, epi li poko ekspire. Ou ka kreye kont patnè a !`
              : '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.');
      setPtIdVerifyFeedback({
        valid: isValid,
        status,
        detectedIdType: result.detectedIdType,
        typeMatches,
        summary: summaryText,
      });

      const finalPhoto = uploadedPhotoUrl || ptIdPhotoPreview;
      if (finalPhoto) {
        void saveOrUpdateClientIdArchiveEntry({
          archiveId: ptArchiveIdRef.current,
          userId: agentContract.agentUid,
          fullName: ptOwnerName.trim() || ptBizName.trim() || 'Patnè Biznis Fòtres',
          phone: ptWhatsappPhone.trim(),
          idType: selectedType,
          idNumber: ptIdNumber.trim() || (typeMatches ? result.detectedIdNumber?.trim() || '' : ''),
          idExpiryDate: (result.detectedExpiryDate || expiry).trim(),
          idVerificationStatus: status,
          idVerificationNote: `${summaryText}${ptBizName.trim() ? ` · ${ptBizName.trim()} (${ptBizType})` : ''}`,
          idPhotoPreview: finalPhoto,
          sourceModule: 'Patnè Biznis',
          submittedByEmail: agentContract.agentEmail,
        }).then((savedId) => {
          if (savedId) ptArchiveIdRef.current = savedId;
        });
      }
    } catch {
      setPtIdPhotoBaseValid(false);
      setPtIdVerifyFeedback({
        valid: false,
        status: 'Pa Klè',
        summary:
          '⚠️ PYÈS LA MAL PARÈT : Erè koneksyon pandan analiz pyès la. Tanpri eseye ankò.',
      });
    } finally {
      window.clearInterval(progressTimer);
      setPtIdVerifying(false);
    }
  };

  const handlePartnerIdPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError(null);
    setPtBusyPhoto(true);
    setPtIdVerifying(true);
    setPtIdVerifyProgress(25);
    setPtIdVerifyFeedback(null);
    setPtIdPhotoBaseValid(false);
    ptArchiveIdRef.current = null;
    try {
      const [{ verifyDataUrl }, up] = await Promise.all([
        compressIdPhotoFast(f),
        uploadCompressedDocumentImage(f, {
          userId: agentContract.agentUid,
          folder: 'ids',
        }),
      ]);
      setPtIdVerifyProgress(55);
      setPtIdPhotoPreview(up.url);
      setPtIdVerifyPayload(verifyDataUrl);
      await runPartnerIdVerification(verifyDataUrl, ptIdType, ptIdExpiryDate, up.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman foto pyès idantite a.');
      setPtIdVerifying(false);
    } finally {
      setPtBusyPhoto(false);
    }
  };

  const handleCreatePartnerBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);

    if (!ptIdPhotoPreview) {
      setError(`Tanpri ajoute yon foto klè pyès idantite (${ptIdType}) mèt boutik la.`);
      return;
    }
    if (ptBusyPhoto || ptIdVerifying) {
      setError('⚡ Analiz pyès idantite a an kou... Tanpri tann yon segonn anvan ou valide.');
      return;
    }
    const expiryCheck = checkIdExpiryDate(ptIdExpiryDate);
    if (expiryCheck.expired || ptIdVerifyFeedback?.status === 'Espire') {
      setError(EXPIRED_ID_ALERT);
      return;
    }
    if (
      !ptIdVerifyFeedback ||
      !ptIdVerifyFeedback.valid ||
      ptIdVerifyFeedback.status !== 'Bon' ||
      ptIdVerifyFeedback.typeMatches === false
    ) {
      setError(
        ptIdVerifyFeedback?.summary ||
          '⚠️ PYÈS LA MAL PARÈT : Foto pyès mèt boutik la dwe verifye ak estati "✅ PYÈS LA BON" epi koresponn ak tip pyès ou chwazi a anvan ou ka kreye kont patnè a.'
      );
      return;
    }

    setPtSubmitting(true);
    try {
      const created = await createPartnerBusinessAtomic({
        businessName: ptBizName,
        businessType: ptBizType,
        ownerFullName: ptOwnerName,
        whatsappPhone: ptWhatsappPhone,
        addressZone: ptAddressZone,
        ownerIdPhotoPreview: ptIdPhotoPreview,
        ownerSignatureDataUrl: ptSignature,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        agentBranch: agentContract.branch,
      });

      await saveOrUpdateClientIdArchiveEntry({
        archiveId: ptArchiveIdRef.current,
        userId: agentContract.agentUid,
        clientCode: created.partnerCode,
        fullName: created.ownerFullName,
        phone: created.whatsappPhone,
        idType: ptIdType,
        idNumber: ptIdNumber.trim() || created.partnerCode,
        idExpiryDate: ptIdExpiryDate.trim(),
        idVerificationStatus: ptIdVerifyFeedback.status,
        idVerificationNote: `Patnè Biznis: ${created.businessName} (${created.businessType}) · ${ptIdVerifyFeedback.summary}`,
        idPhotoPreview: created.ownerIdPhotoPreview,
        sourceModule: 'Patnè Biznis',
        sourceRecordId: created.partnerCode,
        submittedByEmail: agentContract.agentEmail,
      });
      ptArchiveIdRef.current = null;

      setLastCreatedPartner(created);
      setPtBizName('');
      setPtOwnerName('');
      setPtWhatsappPhone('');
      setPtAddressZone('');
      setPtIdNumber('');
      setPtIdExpiryDate('');
      setPtIdPhotoPreview('');
      setPtIdVerifyPayload('');
      setPtIdVerifyFeedback(null);
      setPtIdPhotoBaseValid(false);
      setPtIdVerifyProgress(0);
      setPtSignature('');
      setToast(
        `✅ Kont Patnè Biznis "${created.businessName}" kreye ak Kòd Kesye ${created.partnerCode} (Balans: 0.00 Goud)!`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erè pandan ouvèti Kont Patnè Biznis la.'
      );
    } finally {
      setPtSubmitting(false);
    }
  };

  const handleBlockedSavingsCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) {
      setError('Chwazi yon kliyan nan ba rechèch la anvan.');
      return;
    }
    if (!blkSignature) {
      setError('Tanpri fè kliyan an siyen ak dwèt li pou kontra Epay Bloke a.');
      return;
    }
    const amt = Number(blkAmount);
    if (!Number.isFinite(amt) || amt < 500) {
      setError('Montan minimòm Epay Bloke a se 500 Goud.');
      return;
    }

    const blkSep = checkOfficeSeparationConflict({
      targetZoneOrBranch: agentContract.branch,
      userEmail: selectedClient.email,
      phone: selectedClient.phone,
      fullName: selectedClient.displayName,
      authorizedAgents,
      currentAgent: agentContract,
    });
    if (blkSep.blocked) {
      setError(blkSep.message);
      return;
    }

    setBlkBusy(true);
    setError(null);
    try {
      const calc = calculateBlockedSavings(amt, blkMonths);
      const haiti = getHaitiTimeInfo();
      const receiptNumber = generateReceiptNumber();
      const resId = generateSafeId('blk');

      const payload: BlockedSavingsReservation = {
        id: resId,
        userId: selectedClient.uid,
        clientCode: selectedClient.clientCode,
        fullName: selectedClient.displayName,
        phone: selectedClient.phone,
        phoneNormalized: selectedClient.phoneNormalized || normalizePhoneDigits(selectedClient.phone),
        preferredBranch: agentContract.branch,
        amount: calc.amount,
        months: calc.months,
        monthlyInterest: calc.monthlyInterest,
        totalInterest: calc.totalInterest,
        totalReturn: calc.totalReturn,
        status: 'Kontra Siyen (Aktif)',
        signatureDataUrl: blkSignature,
        createdByAgentName: agentContract.agentCode,
        officeReceiptNumber: receiptNumber,
        agentNote: `Kontra Epay Bloke siyen nan ${agentContract.branch} pa ${agentConfidentialLabel}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await runWithTrafficWaitingRoom(() => recordBlockedSavingsAtomic(payload));

      const receipt: DigitalReceipt = {
        id: generateSafeId('rcpt'),
        receiptNumber,
        userId: selectedClient.uid,
        clientCode: selectedClient.clientCode,
        clientName: selectedClient.displayName,
        clientPhone: selectedClient.phone,
        operationType: 'Epay Bloke',
        amount: calc.amount,
        newBalance: calc.totalReturn,
        loyaltyPoints: clientLoyalty?.points || 0,
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: `Epay Bloke ${calc.months} mwa (10% anyèl). Total pou touche lè l fini: ${formatGoudDecimal(calc.totalReturn)} G.`,
      };
      await recordDigitalReceiptAtomic(receipt);
      setActiveReceipt(receipt);
      setBlkSignature('');
      await loadClientBundle(selectedClient);
      setToast(`✅ Kontra Epay Bloke ${calc.months} mwa aktive pou ${selectedClient.displayName}!`);
    } catch (err) {
      setError(formatSubmissionError(err, 'Erè nan ouvèti Epay Bloke a.'));
    } finally {
      setBlkBusy(false);
    }
  };

  const handleLoanRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) {
      setError('Chwazi yon kliyan nan ba rechèch la anvan.');
      return;
    }
    const amt = Number(repayAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Antre montan vèsman prè a.');
      return;
    }

    setRepayBusy(true);
    setError(null);
    try {
      const haiti = getHaitiTimeInfo();
      const receiptNumber = generateReceiptNumber();
      const receipt: DigitalReceipt = {
        id: generateSafeId('rcpt'),
        receiptNumber,
        userId: selectedClient.uid,
        clientCode: selectedClient.clientCode,
        clientName: selectedClient.displayName,
        clientPhone: selectedClient.phone,
        operationType: 'Vèsman Prè',
        amount: amt,
        newBalance: Math.max(0, (selectedClient.walletBalance || 0) - amt),
        loyaltyPoints: (clientLoyalty?.points || 0) + (repayAwardPoint ? 1 : 0),
        agentName: agentContract.agentCode,
        agentCode: agentContract.agentCode,
        branch: agentContract.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: repayNote.trim() || `Vèsman Prè nan ${agentContract.branch}`,
      };

      const res = await runWithTrafficWaitingRoom(() =>
        recordOfficeLoanRepaymentAtomic({
          targetUser: selectedClient,
          amount: amt,
          branch: agentContract.branch,
          note: repayNote.trim() || `Vèsman Prè (${agentConfidentialLabel})`,
          dateKey: haiti.dateKey,
          periodSlot: haiti.periodSlot,
          agentName: agentContract.agentCode,
          agentCode: agentContract.agentCode,
          awardLoyaltyPoint: repayAwardPoint,
          receipt,
        })
      );

      setActiveReceipt({
        ...receipt,
        newBalance: res.newWalletBalance,
        loyaltyPoints: res.newLoyaltyPoints,
      });
      setRepayNote('');
      await loadClientBundle(selectedClient);
      setToast(
        `✅ Vèsman ${formatGoudDecimal(amt)} Goud anrejistre! Pwen Fidelite: ${res.newLoyaltyPoints}/30.`
      );
    } catch (err) {
      setError(formatSubmissionError(err, 'Erè nan ankesman vèsman prè a.'));
    } finally {
      setRepayBusy(false);
    }
  };

  const blockedCalcPreview = calculateBlockedSavings(Number(blkAmount) || 0, blkMonths);

  return (
    <div className="space-y-5 pb-8 text-left">
      {/* Guichet Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0b3c5d] to-[#0B2241] p-5 text-white shadow-lg text-left">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-[#f39c12]">
              <Monitor className="w-3.5 h-3.5" />
              {agentRole === 'Kesye Biwo'
                ? 'AJAN KESYE BIWO'
                : agentRole === 'Anketè Teren'
                ? 'AJAN ANKETÈ TEREN'
                : 'AJAN OTORIZE'}{' '}
              · {(agentContract.zone || agentContract.branch).toUpperCase()}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              {agentRole === 'Anketè Teren'
                ? `📍 ESPAS ANKETÈ TEREN · ${agentContract.agentCode} (${agentContract.zone || agentContract.branch})`
                : `🖥️ GICHÈ AJAN BIWO · ${agentContract.agentCode} (${agentContract.zone || agentContract.branch})`}
            </h2>
            <p className="text-xs text-slate-300 flex flex-wrap items-center gap-3">
              <span>
                Kòd Ajan: <strong className="text-white">{agentContract.agentCode}</strong>
              </span>
              <span>
                · Biwo Travay:{' '}
                <strong className="text-emerald-300">
                  {agentContract.zone || agentContract.branch}
                </strong>
              </span>
              <span>
                · 🕒 Konekte :{' '}
                <strong className="text-[#FACC15]">
                  {connectedAtLabel || agentContract.signedAtLabel}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Lock className="w-3 h-3" /> Espas Prive · Non Pèsonèl Pwoteje
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={resettingAgent}
              onClick={() => {
                setResettingAgent(true);
                void Promise.resolve(onResetCurrentAgent()).finally(() => {
                  setResettingAgent(false);
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#dc2626] px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-red-700 disabled:opacity-60"
            >
              {resettingAgent ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>🚪 Dekonekte / Retire Ajan Aktyèl la</span>
            </button>
            <button
              type="button"
              onClick={onExitGuichet}
              className="rounded-xl bg-white/15 px-4 py-2 text-xs font-extrabold text-white hover:bg-white/25"
            >
              ← Retounen sou Sit Kliyan an
            </button>
          </div>
        </div>

        {/* Role-Separated Navigation Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {agentRole === 'Anketè Teren' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setSection('workflow');
                  setError(null);
                }}
                className={`w-full sm:w-auto inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold shadow-md text-left transition-all ${
                  section === 'workflow'
                    ? 'bg-[#f39c12] text-[#0b3c5d]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                <span>📍 Espas Travay Anketè Teren (Fè Ankèt &amp; Foto)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSection('field_dossier_backup');
                  setError(null);
                }}
                className={`w-full sm:w-auto inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold shadow-md text-left transition-all ${
                  section === 'field_dossier_backup'
                    ? 'bg-[#f39c12] text-[#0b3c5d]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <FileArchive className="w-4 h-4 shrink-0" />
                <span>🗄️ Achiv &amp; Sòvgad Dosye Ankèt Teren</span>
              </button>
            </>
          ) : (
            [
              { id: 'walkin' as const, label: '➕ Enskri Nouvo Kliyan (157.50 G)', icon: UserPlus },
              ...(agentRole === 'Toulede'
                ? [
                    {
                      id: 'workflow' as const,
                      label: '📍 Espas Travay Anketè Teren (Fè Ankèt & Foto)',
                      icon: ClipboardCheck,
                    },
                    {
                      id: 'field_dossier_backup' as const,
                      label: '🗄️ Achiv Dosye Ankèt Teren',
                      icon: FileArchive,
                    },
                  ]
                : []),
              { id: 'search' as const, label: '🔍 Rechèch Rapid (Telefòn / FMK)', icon: Search },
              { id: 'kanne' as const, label: '📒 Kanè Sabotay', icon: BookOpen },
              { id: 'sol' as const, label: '🤝 Sòl Fòtres', icon: Users },
              { id: 'blocked' as const, label: '🔒 Epay Pa Jou / Bloke 1-12 Mwa', icon: PiggyBank },
              { id: 'debit_card' as const, label: '💳 Kat Debi', icon: QrCode },
              { id: 'repayment' as const, label: '💵 Vèsman Prè (+1 Pwen)', icon: CreditCard },
              {
                id: 'topup' as const,
                label: `🚀 Ralonj Apwouve (${approvedTopUps.filter((t) => t.status === 'Apwouve').length})`,
                icon: Rocket,
              },
              { id: 'jya' as const, label: '🌟 JÈN YO ANVAN (20 Plas)', icon: Sparkles },
              { id: 'partners' as const, label: '🏪 Ouvè Kont Patnè Biznis', icon: Store },
              { id: 'blacklist' as const, label: '🚫 Lis Nwa & Randevou', icon: AlertOctagon },
              { id: 'receipt_archive' as const, label: '🧾 Achiv Foto Tranzaksyon', icon: FileImage },
              { id: 'dossier_backup' as const, label: '🗄️ Achiv & Sòvgad Dosye Biwo', icon: FileArchive },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSection(tab.id);
                    setError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-[#f39c12] text-[#0b3c5d] shadow'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Selected Client Bar */}
      {selectedClient && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold text-[#10b981] uppercase">
              Kliyan Aktif nan Gichè a
            </div>
            <div className="text-base font-extrabold text-[#0b3c5d]">
              {selectedClient.displayName}{' '}
              <span className="font-mono text-xs text-slate-600">
                ({selectedClient.clientCode || 'FMK-KLIYAN'})
              </span>
            </div>
            <div className="text-xs text-slate-600 flex flex-wrap gap-3 mt-0.5 tabular-nums">
              <span>Tel: <strong>{selectedClient.phone}</strong></span>
              <span>Zòn: <strong>{selectedClient.zone}</strong></span>
              <span>Balans Prè: <strong>{formatGoudDecimal(selectedClient.walletBalance)} G</strong></span>
              <span>Pwen Fidelite: <strong>{clientLoyalty?.points || 0} / 30</strong></span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-xl bg-white border border-emerald-200 px-3 py-1.5 text-xs font-bold text-[#0b3c5d]">
              {selectedClient.clientStatus || '🟢 Fidèl'}
            </span>
          </div>
        </div>
      )}

      {/* Persistent Fast Lookup Bar inside search/kanne/blocked/repayment */}
      {section !== 'walkin' &&
        section !== 'debit_card' &&
        section !== 'partners' &&
        section !== 'sol' &&
        section !== 'jya' &&
        section !== 'workflow' &&
        section !== 'blacklist' &&
        section !== 'receipt_archive' &&
        section !== 'dossier_backup' &&
        section !== 'field_dossier_backup' &&
        section !== 'topup' && (
        <form
          onSubmit={(e) => void handleSearch(e)}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
        >
          <div className="text-xs sm:text-sm font-extrabold text-[#0b3c5d] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#f39c12]" />
            <span>Rechèch Rapid Kliyan pa Telefòn (8 chif) oswa Kòd Kliyan (FMK-...)</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Egz: 3712-3456 oswa FMK-AB123456"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b3c5d] focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b3c5d] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white hover:bg-[#0B2241] disabled:opacity-60"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Chèche Kliyan an</span>
            </button>
          </div>

          {searchResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {searchResults.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  onClick={() => void loadClientBundle(c)}
                  className={`text-left rounded-xl border p-3 transition-all ${
                    selectedClient?.uid === c.uid
                      ? 'border-[#10b981] bg-emerald-50'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-sm font-extrabold text-[#0b3c5d]">{c.displayName}</div>
                  <div className="text-xs text-slate-600 tabular-nums">
                    {c.phone} · <span className="font-mono">{c.clientCode}</span> · {c.zone}
                  </div>
                </button>
              ))}
            </div>
          )}
        </form>
      )}

      {toast && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#10b981]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-[#dc2626]">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SECTION 1: Walk-in Client Registration */}
      {section === 'walkin' && (
        <form
          onSubmit={(e) => void handleWalkInSubmit(e)}
          className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-[#0b3c5d]">
                ➕ Enskri yon Nouvo Kliyan (Kach nan Biwo — 157.50 Goud)
              </h3>
              <p className="text-xs text-slate-600 tabular-nums">
                Montan prè fleksib : <strong>5,000 Goud rive 50,000,000 Goud</strong> · 30% enterè · Total{' '}
                <strong>
                  {formatGoud(calculateLoan(Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Number(wkAmount) || 25000)), wkMonths).totalRepayment)}{' '}
                  G
                </strong>{' '}
                +{' '}
                <strong>
                  {formatGoud(calculateLoan(Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Number(wkAmount) || 25000)), wkMonths).insurance2Pct)}{' '}
                  G
                </strong>{' '}
                (2% Asirans).
              </p>
            </div>
            <span className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-extrabold text-amber-900 tabular-nums">
              Frè Enskripsyon Kach : 157.50 Goud
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Non Konplè Kliyan *</label>
              <input
                type="text"
                value={wkName}
                onChange={(e) => setWkName(e.target.value)}
                required
                placeholder="Egz: Marie-Ange Jean"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Telefòn / WhatsApp *</label>
              <input
                type="tel"
                value={wkPhone}
                onChange={(e) => setWkPhone(e.target.value)}
                required
                placeholder="+509 3712-3456"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Zòn Kliyan an *</label>
              <select
                value={wkZone}
                onChange={(e) => setWkZone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Kalite Komès *</label>
              <input
                type="text"
                value={wkBusiness}
                onChange={(e) => setWkBusiness(e.target.value)}
                required
                placeholder="Egz: Machann Pwovizyon / Boutik"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Adrès Egzak *</label>
              <input
                type="text"
                value={wkAddress}
                onChange={(e) => setWkAddress(e.target.value)}
                required
                placeholder="Ri, nimewo kay, katye"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Montan Prè Kliyan an (5,000 – 50,000,000 G) *
              </label>
              <input
                type="number"
                min={LOAN_MIN_AMOUNT}
                max={LOAN_MAX_AMOUNT}
                step={500}
                value={wkAmount}
                onChange={(e) => setWkAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Dire Ranbousman (Mwa) *</label>
              <select
                value={wkMonths}
                onChange={(e) => setWkMonths(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((m) => {
                  const previewTotal = calculateLoan(
                    Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Number(wkAmount) || 25000)),
                    m
                  ).monthlyPayment;
                  return (
                    <option key={m} value={m}>
                      {m} mwa ({formatGoud(previewTotal)} G / mwa)
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tip Pyès Idantite *</label>
              <select
                value={wkIdType}
                onChange={(e) => setWkIdType(e.target.value as 'CIN' | 'Lisans Kondwi' | 'Paspò')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="CIN">CIN (Kat Idantifikasyon Nasyonal)</option>
                <option value="Lisans Kondwi">Lisans Kondwi</option>
                <option value="Paspò">Paspò</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nimewo Pyès Idantite *</label>
              <input
                type="text"
                value={wkIdNumber}
                onChange={(e) => setWkIdNumber(e.target.value)}
                required
                placeholder="Antre nimewo CIN / Paspò a"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Dat Ekspirasyon Kat la (Detekte oswa Tape)
              </label>
              <input
                type="date"
                value={wkIdExpiryDate}
                onChange={(e) => setWkIdExpiryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <FaceIdVerificationBlock
            userId={agentContract.agentUid}
            idType={wkIdType}
            idNumber={wkIdNumber}
            idExpiryDate={wkIdExpiryDate}
            phone={wkPhone}
            enableClientDuplicateCheck={true}
            requireNewClient={true}
            isOfficeAgent={true}
            value={wkFaceCheck}
            archiveContext={{
              enabled: true,
              sourceModule: 'Gichè Biwo',
              fullName: wkName,
              phone: wkPhone,
              idNumber: wkIdNumber,
              idExpiryDate: wkIdExpiryDate,
              submittedByEmail: agentContract.agentEmail,
              onArchived: (id) => {
                wkArchiveIdRef.current = id;
              },
            }}
            onChange={(next) => {
              setWkFaceCheck(next);
              if (!wkIdNumber.trim() && next.detectedIdNumber) {
                setWkIdNumber(next.detectedIdNumber);
              }
              if (!wkIdExpiryDate.trim() && next.detectedExpiryDate) {
                setWkIdExpiryDate(next.detectedExpiryDate);
              }
            }}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SignaturePad
              label={`✍️ Siyati Kliyan an (Reklamasyon Prè ${formatGoud(Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Number(wkAmount) || 25000)))} G)`}
              value={wkClientSignature}
              onChange={setWkClientSignature}
              required
            />
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={wkGuarantorName}
                  onChange={(e) => setWkGuarantorName(e.target.value)}
                  placeholder="Non Konplè Garan / Aval *"
                  required
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                />
                <input
                  type="tel"
                  value={wkGuarantorPhone}
                  onChange={(e) => setWkGuarantorPhone(e.target.value)}
                  placeholder="Telefòn Garan an *"
                  required
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                />
              </div>
              <SignaturePad
                label="✍️ Siyati Garan / Aval la"
                value={wkGuarantorSignature}
                onChange={setWkGuarantorSignature}
                height={110}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={
              wkSubmitting ||
              Boolean(wkFaceCheck.duplicateBlocked) ||
              Boolean(wkFaceCheck.isExpired) ||
              Boolean(wkFaceCheck.typeMismatch) ||
              (Boolean(wkFaceCheck.idPhotoPreview) && wkFaceCheck.idVerificationStatus !== 'Bon')
            }
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#10b981] px-5 py-3.5 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-600 disabled:bg-slate-400 disabled:cursor-not-allowed"
          >
            {wkSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
            <span>
              {wkSubmitting
                ? 'Ap Kreye Kont Kliyan & Resi Dijital...'
                : 'Ankese 157.50 G Kach & Kreye Dosye Kliyan + Resi WhatsApp'}
            </span>
          </button>
        </form>
      )}

      {/* SECTION 2: Client Search Summary */}
      {section === 'search' && selectedClient && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="text-base font-extrabold text-[#0b3c5d]">
            📂 Rezime Dosye Kliyan : {selectedClient.displayName}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Demann Prè</div>
              <div className="text-lg font-extrabold text-[#0b3c5d]">{clientLoans.length}</div>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Kanè Sabotay Aktif</div>
              <div className="text-lg font-extrabold text-[#10b981]">{clientKannes.length}</div>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Kontra Epay Bloke</div>
              <div className="text-lg font-extrabold text-[#f39c12]">{clientBlocked.length}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSection('kanne')}
              className="rounded-xl bg-[#10b981] px-4 py-2 text-xs font-extrabold text-white"
            >
              📒 Fè Depo / Retrè Kanè
            </button>
            <button
              type="button"
              onClick={() => setSection('repayment')}
              className="rounded-xl bg-[#0b3c5d] px-4 py-2 text-xs font-extrabold text-white"
            >
              💳 Ankese Vèsman Prè (+1 Pwen)
            </button>
            <button
              type="button"
              onClick={() => setSection('debit_card')}
              className="rounded-xl bg-[#0b3c5d] px-4 py-2 text-xs font-extrabold text-[#f39c12]"
            >
              📷 Sèvi ak Kat Debi Kliyan
            </button>
            <button
              type="button"
              onClick={() => setSection('blocked')}
              className="rounded-xl bg-[#f39c12] px-4 py-2 text-xs font-extrabold text-[#0b3c5d]"
            >
              🔒 Louvri Epay Bloke
            </button>
          </div>
        </div>
      )}

      {/* SECTION 2b: Debit Card QR Scanner & PIN Terminal */}
      {section === 'debit_card' && (
        <DebitCardScannerPanel
          agentContract={agentContract}
          selectedClient={selectedClient}
          onReceiptCreated={(receipt) => {
            setToast(`✅ Kat Debi trete ak siksè (${receipt.receiptNumber}).`);
            if (selectedClient) {
              void loadClientBundle(selectedClient);
            }
          }}
        />
      )}

      {/* SECTION 3: Kanè Sabotay Personalized Dossier + Deposit / Withdrawal */}
      {section === 'kanne' && (
        <div className="space-y-5">
          {/* Embedded Personalized Kanè Dossier Form Filled by Office Agent */}
          {(() => {
            const pkPlan = calculateCustomSavingsPlan(
              Number(pkDailyAmount) || 0,
              Number(pkDays) || 0
            );
            return (
              <form
                onSubmit={(e) => void handleAgentPersonalizedKanneSubmit(e)}
                className="rounded-3xl border-2 border-[#10b981]/30 bg-white p-5 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#10b981]">
                      Ranpli Dosye Kliyan an Dirèkteman nan Biwo a
                    </p>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                      📝 Ouvè &amp; Konfigire Plan Epay Pèsonalize pou Kliyan an
                    </h3>
                  </div>
                  <span className="rounded-xl bg-[#0b3c5d] px-3 py-1.5 text-xs font-extrabold text-[#f39c12]">
                    {agentConfidentialLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Non Konplè Kliyan an *
                    </label>
                    <input
                      type="text"
                      required
                      value={pkFullName}
                      onChange={(e) => setPkFullName(e.target.value)}
                      placeholder="Ex: Marie Jean"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Telefòn WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={pkPhone}
                      onChange={(e) => setPkPhone(e.target.value)}
                      placeholder="Ex: 3712-3456"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pyès Idantite ({pkIdType}) *
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        value={pkIdType}
                        onChange={(e) =>
                          setPkIdType(e.target.value as 'CIN' | 'Lisans Kondwi' | 'Paspò')
                        }
                        className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-[#0b3c5d]"
                      >
                        <option value="CIN">CIN</option>
                        <option value="Lisans Kondwi">Lisans</option>
                        <option value="Paspò">Paspò</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={pkCinNumber}
                        onChange={(e) => setPkCinNumber(e.target.value)}
                        placeholder={`Nimewo ${pkIdType} kliyan an`}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Zòn / Adrès
                    </label>
                    <select
                      value={pkZone}
                      onChange={(e) => setPkZone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {ZONES.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Daily amount & custom duration */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="space-y-2">
                    <label className="block text-xs font-extrabold text-[#0b3c5d]">
                      Montan pa Jou Chwazi (Goud) *
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {KANNE_QUICK_DAILY_AMOUNTS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setPkDailyAmount(String(amt))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-extrabold border ${
                            Number(pkDailyAmount) === amt
                              ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {amt} G
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={pkDailyAmount}
                      onChange={(e) => setPkDailyAmount(e.target.value)}
                      placeholder="Lòt montan lib..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-extrabold"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-extrabold text-[#0b3c5d]">
                      Kantite Jou Chwazi (Dire Lib) *
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {KANNE_QUICK_DURATIONS_DAYS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setPkDays(String(d))}
                          className={`rounded-lg px-2.5 py-1 text-xs font-extrabold border ${
                            Number(pkDays) === d
                              ? 'bg-[#10b981] text-white border-[#10b981]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {d} jou
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={1095}
                      required
                      value={pkDays}
                      onChange={(e) => setPkDays(e.target.value)}
                      placeholder="Lòt kantite jou..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-extrabold"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-extrabold text-[#0b3c5d]">
                      Non Plan &amp; Premye Depo Kach (Goud)
                    </label>
                    <input
                      type="text"
                      value={pkTitle}
                      onChange={(e) => setPkTitle(e.target.value)}
                      placeholder="Plan Epay Pèsonalize"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={pkInitialDeposit}
                      onChange={(e) => setPkInitialDeposit(e.target.value)}
                      placeholder="Premye depo kach (500 G aktive Kat Debi)"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>

                {/* Real-time Target & Release Date Summary */}
                <div className="rounded-2xl bg-[#0b3c5d] text-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-300 block">Total kòb kliyan an ap rasanble</span>
                    <strong className="text-lg font-extrabold text-[#f39c12]">
                      {formatGoudDecimal(pkPlan.totalAmount)} Goud
                    </strong>
                    <span className="ml-2 text-slate-300">
                      ({formatGoudDecimal(pkPlan.dailyAmount)} G × {pkPlan.days} jou)
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-300 block">Dat egzak kòb la ap libere</span>
                    <strong className="text-sm sm:text-base font-extrabold text-emerald-300">
                      📅 {pkPlan.releaseDateLabel}
                    </strong>
                  </div>
                </div>

                {/* ID Photo Upload + Touch Signature */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                    <label className="block text-xs font-extrabold text-[#0b3c5d]">
                      🪪 Foto Pyès Idantite ({pkIdType}) Kliyan an *
                    </label>
                    <label className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-[#0b3c5d] cursor-pointer">
                      {pkBusyPhoto ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#f39c12]" />
                      ) : (
                        <Upload className="w-4 h-4 text-[#f39c12]" />
                      )}
                      <span>
                        {pkBusyPhoto
                          ? 'Ap Sovgade Foto a...'
                          : pkIdPhotoPreview
                            ? `Chanje Foto ${pkIdType}`
                            : `Chwazi / Pran Foto ${pkIdType}`}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          setPkBusyPhoto(true);
                          void uploadCompressedDocumentImage(f, {
                            userId: selectedClient?.uid || agentContract.agentUid,
                            folder: 'ids',
                          })
                            .then((up) => {
                              setPkIdPhotoPreview(up.url);
                              return saveOrUpdateClientIdArchiveEntry({
                                archiveId: null,
                                userId: agentContract.agentUid,
                                clientCode:
                                  selectedClient?.clientCode ||
                                  generateClientCode(selectedClient?.uid || agentContract.agentUid),
                                userEmail: selectedClient?.email || '',
                                fullName:
                                  pkFullName.trim() || selectedClient?.displayName || 'Kliyan Kanè',
                                phone: pkPhone.trim() || selectedClient?.phone || '',
                                idType: pkIdType,
                                idNumber: pkCinNumber.trim(),
                                idVerificationStatus: 'Bon',
                                idPhotoPreview: up.url,
                                sourceModule: 'Kanè Pèsonalize',
                                submittedByEmail: agentContract.agentEmail,
                              }).then((savedId) => {
                                if (savedId) pkArchiveIdRef.current = savedId;
                              });
                            })
                            .finally(() => setPkBusyPhoto(false));
                        }}
                        className="hidden"
                      />
                    </label>
                    {pkIdPhotoPreview && (
                      <img
                        src={pkIdPhotoPreview}
                        alt={`Foto ${pkIdType} kliyan an`}
                        className="h-32 w-full object-cover rounded-xl border border-slate-200"
                      />
                    )}
                  </div>

                  <SignaturePad
                    label="✍️ Siyati Taktil Kliyan an sou Ekran an *"
                    value={pkSignature}
                    onChange={setPkSignature}
                    height={120}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={pkSubmitting}
                  className="w-full h-12 rounded-2xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow disabled:opacity-60"
                >
                  {pkSubmitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5" />
                  )}
                  <span>
                    {pkSubmitting
                      ? 'Ap Kreye Dosye & Kanè Pèsonalize...'
                      : '✅ Valide Dosye a, Kreye Kanè Pèsonalize & Voye Resi WhatsApp'}
                  </span>
                </button>
              </form>
            );
          })()}

          {!selectedClient ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-950">
              Chèche yon kliyan nan ba rechèch ki anlè a (oswa valide fòm ki anwo a) pou w ka fè depo oswa retrè sou Kanè Sabotay li.
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => void handleCreateClientKanne(e)}
                className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Louvri yon Lòt Kanè Rapid pou {selectedClient.displayName}
                  </label>
                  <input
                    type="text"
                    value={newClientKanneTitle}
                    onChange={(e) => setNewClientKanneTitle(e.target.value)}
                    placeholder="Non Kanè a (egz: Kanè Machandiz)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Men (Goud)</label>
                  <input
                    type="number"
                    min={10}
                    value={newClientKanneHand}
                    onChange={(e) => setNewClientKanneHand(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={kanneBusy}
                  className="rounded-xl bg-[#0b3c5d] px-4 py-2.5 text-xs font-extrabold text-white"
                >
                  + Kreye Kanè
                </button>
              </form>

              {selectedKanne && (() => {
                const kTotalCases = Math.max(1, Number(selectedKanne.totalCases || TOTAL_KANNE_CASES));
                const prevFilled = Number(selectedKanne.filledCases || 0);
                const maxAddable = Math.max(1, kTotalCases - prevFilled);
                const clampedCases = Math.min(maxAddable, Math.max(1, kanneCasesCount));
                const nextFilledPreview = Math.min(kTotalCases, prevFilled + clampedCases);
                const paidMilestones = Number(
                  selectedKanne.feeMilestonesPaid ?? Math.floor(prevFilled / KANNE_FEE_INTERVAL_CASES)
                );
                const nextMilestones = Math.floor(nextFilledPreview / KANNE_FEE_INTERVAL_CASES);
                const previewFee = Math.max(0, nextMilestones - paidMilestones) * KANNE_FEE_PER_MILESTONE_GOUD;
                const grossDeposit = Math.round(selectedKanne.handAmount * clampedCases * 100) / 100;
                const netAdded = Math.max(0, Math.round((grossDeposit - previewFee) * 100) / 100);

                return (
                <form
                  onSubmit={(e) => void handleKanneTransaction(e)}
                  className="rounded-3xl border border-[#10b981]/30 bg-emerald-50/40 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-[#0b3c5d]">
                      Operasyon sou Kanè : {selectedKanne.title} (Balans: {formatGoudDecimal(selectedKanne.currentBalance)} G · {selectedKanne.filledCases}/{kTotalCases} kaz)
                    </h4>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setKanneMode('deposit')}
                        className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                          kanneMode === 'deposit'
                            ? 'bg-[#10b981] text-white'
                            : 'bg-white border border-slate-300 text-slate-700'
                        }`}
                      >
                        ➕ Depo Kaz (#10b981)
                      </button>
                      <button
                        type="button"
                        onClick={() => setKanneMode('withdrawal')}
                        className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                          kanneMode === 'withdrawal'
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-white border border-slate-300 text-slate-700'
                        }`}
                      >
                        💵 Retrè Epay (Lendi-Samdi)
                      </button>
                    </div>
                  </div>

                  {kanneMode === 'deposit' ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Kantite Kaz pou Ranpli ({formatGoudDecimal(selectedKanne.handAmount)} G chak)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={maxAddable}
                            value={kanneCasesCount}
                            onChange={(e) => setKanneCasesCount(Math.max(1, Number(e.target.value) || 1))}
                            className="w-40 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                          />
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[#10b981] pb-1.5 tabular-nums space-y-0.5">
                          <div>Total Kach Depoze : {formatGoudDecimal(grossDeposit)} Goud</div>
                          {previewFee > 0 && (
                            <div className="text-xs text-amber-800">
                              ⭐ Palye 20 jou (Frè jesyon): -{previewFee} G · Nèt ajoute: +{formatGoudDecimal(netAdded)} Goud
                            </div>
                          )}
                        </div>
                        <button
                          type="submit"
                          disabled={kanneBusy || prevFilled >= kTotalCases}
                          className="ml-auto rounded-xl bg-[#10b981] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow disabled:opacity-50"
                        >
                          {kanneBusy ? 'Ap Anrejistre...' : '✅ Konfime Depo & Voye Resi WhatsApp'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Montan Retrè nan Biwo (Max {formatGoudDecimal(selectedKanne.currentBalance)} G)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={selectedKanne.currentBalance}
                          value={kanneWithdrawAmount}
                          onChange={(e) => setKanneWithdrawAmount(e.target.value)}
                          placeholder="Antre montan retrè a"
                          className="w-48 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={kanneBusy}
                        className="ml-auto rounded-xl bg-[#dc2626] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow"
                      >
                        {kanneBusy ? 'Ap Anrejistre...' : '💵 Konfime Retrè & Voye Resi WhatsApp'}
                      </button>
                    </div>
                  )}
                </form>
                );
              })()}

              <KanneSabotaySection
                kanneList={clientKannes}
                kanneReceipts={clientReceipts}
                viewerMode="agent"
                allowDelete={false}
                viewedClientName={selectedClient.displayName}
                viewedClientPhone={selectedClient.phone}
                viewedClientCode={selectedClient.clientCode || generateClientCode(selectedClient.uid)}
                onAgentActionSelect={(k) => setSelectedKanne(k)}
                onDeleted={(kanneId) => {
                  if (selectedKanne?.id === kanneId) {
                    setSelectedKanne(null);
                  }
                  setToast('🗑️ Kanè kliyan an efase nèt nan rejis biwo a.');
                }}
              />
            </>
          )}

          {/* Office Kanè Registry: Opening Date, Time Since Last Payment & Delete Unused Carnets */}
          {(() => {
            const q = officeKanneSearch.trim().toLowerCase();
            const qDigits = normalizePhoneDigits(q);
            const filteredOfficeKannes = officeKannes.filter((k) => {
              const activity = getKanneActivityStatus(k);
              if (
                officeKanneFilter === 'INACTIVE' &&
                activity.severity === 'active' &&
                k.status !== 'Retire'
              ) {
                return false;
              }
              if (!q) return true;
              return (
                (k.userName || '').toLowerCase().includes(q) ||
                (k.title || '').toLowerCase().includes(q) ||
                (k.clientCode || '').toLowerCase().includes(q) ||
                (k.phone || '').toLowerCase().includes(q) ||
                (qDigits.length >= 4 && normalizePhoneDigits(k.phone || '').includes(qDigits))
              );
            });

            const visibleKanneIds = filteredOfficeKannes.map((k) => k.id);
            const allVisibleKannesSelected =
              visibleKanneIds.length > 0 &&
              visibleKanneIds.every((id) => selectedOfficeKanneIds.has(id));
            const selectedVisibleKanneIds = visibleKanneIds.filter((id) =>
              selectedOfficeKanneIds.has(id)
            );

            return (
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-[#0b3c5d] flex items-center gap-2">
                      <Trash2 className="w-4 h-4 text-[#dc2626]" />
                      <span>📒 Rejis Kanè Kliyan yo — Dat Ouvèti &amp; Dènye Pèman</span>
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Gade kilè chak kliyan te ouvè kanè l ak depi kilè l pa peye pou w ka fè suivi. (Sipresyon rezève pou Administrasyon).
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOfficeKanneFilter('ALL')}
                      className={`h-8 px-3 rounded-xl border text-xs font-extrabold whitespace-nowrap ${
                        officeKanneFilter === 'ALL'
                          ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      Tout Kanè ({officeKannes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfficeKanneFilter('INACTIVE')}
                      className={`h-8 px-3 rounded-xl border text-xs font-extrabold whitespace-nowrap ${
                        officeKanneFilter === 'INACTIVE'
                          ? 'bg-[#dc2626] text-white border-[#dc2626]'
                          : 'bg-red-50 text-[#dc2626] border-red-200'
                      }`}
                    >
                      ⏳ Inaktif / Pa Peye
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={officeKanneSearch}
                    onChange={(e) => setOfficeKanneSearch(e.target.value)}
                    placeholder="Filtre pa non kliyan, telefòn, kòd FMK-..., oswa non kanè..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>

                {filteredOfficeKannes.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-left text-xs text-slate-500">
                    Okenn kanè pa jwenn nan kategori sa a.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {isAdmin && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmBatchOfficeKannes(false);
                            if (allVisibleKannesSelected) {
                              setSelectedOfficeKanneIds(new Set());
                            } else {
                              setSelectedOfficeKanneIds(new Set(visibleKanneIds));
                            }
                          }}
                          className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-extrabold text-[#0b3c5d] inline-flex items-center gap-1.5"
                        >
                          {allVisibleKannesSelected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-[#10b981]" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>
                            {allVisibleKannesSelected
                              ? `Deseleksyone Tout (${visibleKanneIds.length})`
                              : `Chwazi Tout (${visibleKanneIds.length})`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setOfficeKanneRapidDelete((v) => !v);
                            setConfirmDeleteKanneId(null);
                          }}
                          className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                            officeKanneRapidDelete
                              ? 'bg-amber-500 text-white border-amber-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                          title="Efase kanè yo younn dèyè lòt ak 1 sèl klik"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>
                            {officeKanneRapidDelete
                              ? '⚡ Mòd Efase 1-Klik: AKTIF'
                              : '⚡ Mòd Efase 1-Klik'}
                          </span>
                        </button>
                      </div>

                      {selectedVisibleKanneIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {confirmBatchOfficeKannes ? (
                            <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                              <span className="text-[11px] font-extrabold text-red-800">
                                Efase {selectedVisibleKanneIds.length} kanè nèt?
                              </span>
                              <button
                                type="button"
                                disabled={officeKanneBatchBusy}
                                onClick={() => void handleBatchDeleteOfficeKannes(selectedVisibleKanneIds)}
                                className="h-7 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                              >
                                {officeKanneBatchBusy ? 'Ap efase...' : 'Konfime Efase Tout'}
                              </button>
                              <button
                                type="button"
                                disabled={officeKanneBatchBusy}
                                onClick={() => setConfirmBatchOfficeKannes(false)}
                                className="h-7 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={officeKanneBatchBusy}
                              onClick={() => {
                                if (officeKanneRapidDelete) {
                                  void handleBatchDeleteOfficeKannes(selectedVisibleKanneIds);
                                } else {
                                  setConfirmBatchOfficeKannes(true);
                                }
                              }}
                              className="h-8 px-3.5 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {officeKanneBatchBusy
                                  ? 'Ap efase...'
                                  : `🗑️ Efase Sa M Chwazi Yo Yon Sèl Kou (${selectedVisibleKanneIds.length})`}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    )}

                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs border-collapse min-w-[800px]">
                        <thead>
                          <tr className="bg-[#0b3c5d] text-white text-[11px] uppercase tracking-wider">
                            <th className="py-2.5 px-3 w-10">
                              <input
                                type="checkbox"
                                checked={allVisibleKannesSelected}
                                onChange={() => {
                                  setConfirmBatchOfficeKannes(false);
                                  if (allVisibleKannesSelected) {
                                    setSelectedOfficeKanneIds(new Set());
                                  } else {
                                    setSelectedOfficeKanneIds(new Set(visibleKanneIds));
                                  }
                                }}
                                aria-label="Chwazi tout kanè yo"
                                className="h-4 w-4 accent-[#FACC15] rounded cursor-pointer"
                              />
                            </th>
                            <th className="py-2.5 px-3 font-extrabold">Kliyan &amp; Kanè</th>
                            <th className="py-2.5 px-3 font-extrabold">Kaz &amp; Balans</th>
                            <th className="py-2.5 px-3 font-extrabold">📅 Dat Ouvèti Kanè a</th>
                            <th className="py-2.5 px-3 font-extrabold">⏳ Depi Kilè li Pa Peye</th>
                            <th className="py-2.5 px-3 font-extrabold text-right">Aksyon</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {filteredOfficeKannes.map((k) => {
                            const activity = getKanneActivityStatus(k);
                            const isDeleting = deletingKanneIds.has(k.id);
                            const isChecked = selectedOfficeKanneIds.has(k.id);
                            return (
                              <tr key={k.id} className={isChecked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                                <td className="py-3 px-3">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      setConfirmBatchOfficeKannes(false);
                                      setSelectedOfficeKanneIds((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(k.id)) next.delete(k.id);
                                        else next.add(k.id);
                                        return next;
                                      });
                                    }}
                                    aria-label={`Chwazi ${k.title}`}
                                    className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                                  />
                                </td>
                                <td className="py-3 px-3">
                                  <p className="font-extrabold text-[#0b3c5d]">{k.userName}</p>
                                  <p className="text-[11px] text-slate-600">
                                    📒 {k.title} · <span className="font-mono">{k.clientCode || 'FMK'}</span>
                                    {k.phone ? ` · ${k.phone}` : ''}
                                  </p>
                                </td>
                                <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                                  <p className="font-extrabold text-[#10b981]">
                                    {formatGoudDecimal(k.currentBalance)} G
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {k.filledCases || 0}/{Math.max(1, Number(k.totalCases || TOTAL_KANNE_CASES))} kaz · {k.status}
                                  </p>
                                </td>
                                <td className="py-3 px-3 tabular-nums whitespace-nowrap text-slate-700 font-semibold">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5 text-[#f39c12]" />
                                    {activity.openedAtLabel}
                                  </span>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold border ${
                                      activity.severity === 'active'
                                        ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                                        : activity.severity === 'warn'
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-red-50 text-[#dc2626] border-red-200'
                                    }`}
                                  >
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>{activity.inactivitySummary}</span>
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedKanne(k);
                                        void searchClientsByQuery(k.clientCode || k.phone || k.userName).then((found) => {
                                          const match = found.find((u) => u.uid === k.userId) || found[0];
                                          if (match) void loadClientBundle(match);
                                        });
                                      }}
                                      className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-[#0b3c5d] text-[#0b3c5d] hover:text-white text-[11px] font-extrabold transition-colors"
                                    >
                                      Chwazi
                                    </button>
                                    {isAdmin && (!officeKanneRapidDelete && confirmDeleteKanneId === k.id ? (
                                      <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-1.5 py-0.5">
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => void handleDeleteKanneFromRegistry(k)}
                                          className="h-7 px-2 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                                        >
                                          {isDeleting ? '...' : 'Konfime'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => setConfirmDeleteKanneId(null)}
                                          className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                                        >
                                          Anile
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => {
                                          if (officeKanneRapidDelete) {
                                            void handleDeleteKanneFromRegistry(k);
                                          } else {
                                            setConfirmDeleteKanneId(k.id);
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold transition-colors disabled:opacity-60"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>
                                          {isDeleting
                                            ? '...'
                                            : officeKanneRapidDelete
                                              ? 'Efase 1-Klik'
                                              : 'Efase'}
                                        </span>
                                      </button>
                                    ))}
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
              </div>
            );
          })()}
        </div>
      )}

      {/* SECTION 3b: Open Partner Business Account (Boutik, Makèt, Famasi) */}
      {section === 'partners' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleCreatePartnerBusiness(e)}
            className="rounded-3xl border-2 border-[#0b3c5d]/20 bg-white p-5 space-y-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#10b981]">
                  Enskripsyon Komèsan sou Teren an · Balans Inisyal 0.00 Goud
                </p>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  🏪 OUVÈ KONT PATNÈ BIZNIS (Boutik, Makèt, Famasi)
                </h3>
              </div>
              <span className="rounded-xl bg-[#0b3c5d] px-3 py-1.5 text-xs font-extrabold text-[#f39c12]">
                Kòd Ajan : {agentContract.agentCode} ({agentContract.zone || agentContract.branch})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Non Biznis / Boutik la *
                </label>
                <input
                  type="text"
                  required
                  value={ptBizName}
                  onChange={(e) => setPtBizName(e.target.value)}
                  placeholder="Ex: Makèt Solino Lakay"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kalite Biznis la *
                </label>
                <select
                  value={ptBizType}
                  onChange={(e) => setPtBizType(e.target.value as PartnerBusinessType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                >
                  {PARTNER_BUSINESS_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Non Konplè Mèt Biznis la *
                </label>
                <input
                  type="text"
                  required
                  value={ptOwnerName}
                  onChange={(e) => setPtOwnerName(e.target.value)}
                  placeholder="Ex: Jean Pierre"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Telefòn WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={ptWhatsappPhone}
                  onChange={(e) => setPtWhatsappPhone(e.target.value)}
                  placeholder="Ex: 3712-3456"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Adrès / Zòn Biznis la *
                </label>
                <input
                  type="text"
                  required
                  value={ptAddressZone}
                  onChange={(e) => setPtAddressZone(e.target.value)}
                  placeholder="Ex: Delmas 24 #18, anfas mache a"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0b3c5d]">
                    🪪 Verifikasyon Pyès Idantite ({ptIdType}) Mèt Boutik la *
                  </label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Analiz otomatik sou 4 kritè (klète, tip pyès CIN / Lisans / Paspò, otantisite ak ekspirasyon).
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {([
                    { value: 'CIN', label: 'CIN / NIF' },
                    { value: 'Lisans Kondwi', label: 'Pèmi / Lisans' },
                    { value: 'Paspò', label: 'Paspò' },
                  ] as const).map((item) => {
                    const active = ptIdType === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setPtIdType(item.value);
                          const verifyImg = ptIdVerifyPayload || ptIdPhotoPreview;
                          if (verifyImg) {
                            void runPartnerIdVerification(verifyImg, item.value, ptIdExpiryDate);
                          } else {
                            setPtIdVerifyFeedback(null);
                          }
                        }}
                        className={`h-10 px-2 rounded-xl border text-xs font-extrabold transition-all ${
                          active
                            ? 'bg-[#0b3c5d] text-white border-[#0b3c5d]'
                            : 'bg-white text-[#0b3c5d] border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nimewo {ptIdType} (Detekte oswa Tape)
                    </label>
                    <input
                      type="text"
                      value={ptIdNumber}
                      onChange={(e) => setPtIdNumber(e.target.value)}
                      placeholder={
                        ptIdType === 'Paspò'
                          ? 'PP-9482184'
                          : ptIdType === 'CIN'
                            ? '001-234-567-8'
                            : 'DL-884120'
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Dat Ekspirasyon {ptIdType}
                    </label>
                    <input
                      type="date"
                      value={ptIdExpiryDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPtIdExpiryDate(val);
                        const exp = checkIdExpiryDate(val);
                        if (exp.expired) {
                          setPtIdPhotoBaseValid(false);
                          setPtIdVerifyFeedback({
                            valid: false,
                            status: 'Espire',
                            summary: EXPIRED_ID_ALERT,
                          });
                        } else if (ptIdPhotoBaseValid) {
                          setPtIdVerifyFeedback({
                            valid: true,
                            status: 'Bon',
                            summary:
                              `✅ PYÈS LA BON (${ptIdType}) : Kat mèt boutik la klè, otantik, epi li poko ekspire. Ou ka kreye kont patnè a !`,
                          });
                        } else if (ptIdVerifyPayload || ptIdPhotoPreview) {
                          void runPartnerIdVerification(
                            ptIdVerifyPayload || ptIdPhotoPreview,
                            ptIdType,
                            val
                          );
                        } else if (ptIdVerifyFeedback?.status === 'Espire') {
                          setPtIdVerifyFeedback(null);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <label className="block rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0b3c5d] bg-white p-3.5 text-left cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePartnerIdPhotoUpload(e)}
                    className="hidden"
                  />
                  {ptIdPhotoPreview ? (
                    <div className="space-y-2">
                      <img
                        src={ptIdPhotoPreview}
                        alt={`Foto ${ptIdType} mèt boutik la`}
                        className="h-32 w-full object-contain rounded-xl border border-slate-200 bg-slate-50"
                      />
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0b3c5d] underline">
                        <Upload className="w-3.5 h-3.5 text-[#f39c12]" />
                        <span>
                          {ptBusyPhoto
                            ? 'Ap Chaje & Verifye...'
                            : `Chanje Foto ${ptIdType} Mèt Boutik la`}
                        </span>
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-2">
                      <Camera className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-xs font-extrabold text-[#0b3c5d]">
                        Chwazi / Pran Foto {ptIdType} Mèt Boutik la
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Sistèm nan ap verifye otomatikman si se yon vrè {ptIdType} ki klè e valid
                      </p>
                    </div>
                  )}
                </label>

                {ptIdVerifying && (
                  <div className="p-3 rounded-2xl bg-[#0b3c5d]/5 border border-[#0b3c5d]/20 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#0b3c5d]">
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#f39c12]" />
                        <span>⚡ Analiz &amp; verifikasyon pyès la an kou...</span>
                      </span>
                      <span className="tabular-nums">{ptIdVerifyProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0b3c5d] via-[#f39c12] to-[#2ecc71] transition-all duration-200"
                        style={{ width: `${Math.max(18, ptIdVerifyProgress)}%` }}
                      />
                    </div>
                  </div>
                )}

                {ptIdVerifyFeedback && !ptIdVerifying && (
                  <div
                    className={`p-3.5 rounded-2xl border-2 text-xs font-bold flex items-start gap-2.5 ${
                      ptIdVerifyFeedback.valid && ptIdVerifyFeedback.status === 'Bon'
                        ? 'bg-emerald-50 border-[#2ecc71] text-emerald-950'
                        : ptIdVerifyFeedback.status === 'Espire' ||
                            ptIdVerifyFeedback.status === 'Pa Koresponn'
                          ? 'bg-red-50 border-red-500 text-red-950'
                          : 'bg-orange-50 border-orange-400 text-orange-950'
                    }`}
                  >
                    {ptIdVerifyFeedback.valid && ptIdVerifyFeedback.status === 'Bon' ? (
                      <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#2ecc71]" />
                    ) : ptIdVerifyFeedback.status === 'Pa Koresponn' ? (
                      <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                    ) : ptIdVerifyFeedback.status === 'Espire' ? (
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-orange-600" />
                    )}
                    <div className="flex-1 space-y-2">
                      <p className="leading-relaxed">{ptIdVerifyFeedback.summary}</p>
                      {ptIdVerifyFeedback.status === 'Pa Koresponn' &&
                        (ptIdVerifyFeedback.detectedIdType === 'CIN' ||
                          ptIdVerifyFeedback.detectedIdType === 'Lisans Kondwi' ||
                          ptIdVerifyFeedback.detectedIdType === 'Paspò') && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetType = ptIdVerifyFeedback.detectedIdType as
                                | 'CIN'
                                | 'Lisans Kondwi'
                                | 'Paspò';
                              setPtIdType(targetType);
                              const verifyImg = ptIdVerifyPayload || ptIdPhotoPreview;
                              if (verifyImg) {
                                void runPartnerIdVerification(verifyImg, targetType, ptIdExpiryDate);
                              }
                            }}
                            className="h-9 px-3 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-white text-[11px] font-extrabold inline-flex items-center gap-1.5"
                          >
                            <span>
                              Chanje tip pyès la pou « {ptIdVerifyFeedback.detectedIdType} » epi Re-verifye
                            </span>
                          </button>
                        )}
                    </div>
                  </div>
                )}
              </div>

              <SignaturePad
                label="✍️ Siyati Taktil Mèt Biznis la sou Ekran an *"
                value={ptSignature}
                onChange={setPtSignature}
                height={120}
                required
              />
            </div>

            <button
              type="submit"
              disabled={ptSubmitting || ptBusyPhoto || ptIdVerifying}
              className="w-full h-12 rounded-2xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow disabled:opacity-60"
            >
              {ptSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Store className="w-5 h-5" />
              )}
              <span>
                {ptSubmitting
                  ? 'Ap Jenere Kòd Kesye Patnè...'
                  : '✅ Valide & Kreye Kòd Kesye Patnè (0.00 Goud)'}
              </span>
            </button>
          </form>

          {lastCreatedPartner && (
            <div className="rounded-3xl border-2 border-[#10b981] bg-emerald-50 p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase text-[#10b981]">
                    Kont Patnè Biznis Kreye ak Siksè!
                  </p>
                  <h4 className="text-lg font-extrabold text-[#0b3c5d]">
                    {lastCreatedPartner.businessName} ({lastCreatedPartner.businessType})
                  </h4>
                  <p className="text-xs text-slate-600">
                    Mèt Biznis : <strong>{lastCreatedPartner.ownerFullName}</strong> · Zòn :{' '}
                    <strong>{lastCreatedPartner.addressZone}</strong>
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded-xl bg-[#0b3c5d] text-[#f39c12] px-3.5 py-2 text-sm font-mono font-extrabold">
                    {lastCreatedPartner.partnerCode}
                  </span>
                  <p className="text-xs font-extrabold text-[#10b981] mt-1">
                    Balans Inisyal : {formatGoudDecimal(lastCreatedPartner.balanceGoud)} Goud
                  </p>
                </div>
              </div>

              <a
                href={buildPartnerWelcomeWhatsAppUrl(lastCreatedPartner)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 rounded-2xl bg-[#10b981] hover:bg-emerald-600 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md"
              >
                <span>📲 Voye Kòd Kesye &amp; Byenvini sou WhatsApp Patnè a</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          {recentPartners.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-[#0b3c5d]">
                🏪 Dènye Patnè Biznis yo ({recentPartners.length})
              </h4>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {recentPartners.map((p) => (
                  <div
                    key={p.partnerCode}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-[#0b3c5d]">{p.businessName}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.businessType} · {p.ownerFullName}
                        </p>
                      </div>
                      <span className="rounded-lg bg-[#0b3c5d] text-[#f39c12] px-2 py-0.5 font-mono text-[11px] font-extrabold">
                        {p.partnerCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{p.addressZone}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`font-extrabold ${
                          p.status === 'Aktif' ? 'text-[#10b981]' : 'text-[#dc2626]'
                        }`}
                      >
                        {p.status === 'Aktif' ? '🟢 Aktif' : '🔒 Sispann'}
                      </span>
                      <a
                        href={buildPartnerWelcomeWhatsAppUrl(p)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10b981] text-white px-2.5 py-1 text-[11px] font-extrabold"
                      >
                        📲 WhatsApp
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: Blocked Savings (1-12 months + Signature Pad) */}
      {section === 'blocked' && (
        <form
          onSubmit={(e) => void handleBlockedSavingsCreate(e)}
          className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <h3 className="text-lg font-extrabold text-[#0b3c5d]">
            🔒 Ouvri Kontra Epay Bloke (1 - 12 Mwa · 10% Anyèl)
          </h3>
          {!selectedClient ? (
            <p className="text-xs font-bold text-amber-800 bg-amber-50 p-3 rounded-xl">
              Chèche kliyan an anlè a anvan pou w siyen kontra epay bloke a pou li.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Montan Kach Depoze (Goud) *
                  </label>
                  <input
                    type="number"
                    min={500}
                    value={blkAmount}
                    onChange={(e) => setBlkAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Dire Bloke (1 a 12 Mwa) *
                  </label>
                  <select
                    value={blkMonths}
                    onChange={(e) => setBlkMonths(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>{m} mwa</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
                <span>Enterè total (10% / 12 × {blkMonths} mwa): <strong className="text-[#10b981]">+{formatGoudDecimal(blockedCalcPreview.totalInterest)} G</strong></span>
                <span>Total pou touche lè l fini: <strong className="text-[#0b3c5d]">{formatGoudDecimal(blockedCalcPreview.totalReturn)} Goud</strong></span>
              </div>

              <SignaturePad
                label={`✍️ Siyati Kliyan an (${selectedClient.displayName})`}
                value={blkSignature}
                onChange={setBlkSignature}
                required
              />

              <button
                type="submit"
                disabled={blkBusy}
                className="w-full rounded-xl bg-[#0b3c5d] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#0B2241]"
              >
                {blkBusy ? 'Ap Aktive Kontra a...' : '🔒 Aktive Kontra Epay Bloke & Voye Resi WhatsApp'}
              </button>
            </>
          )}
        </form>
      )}

      {/* SECTION 5: Loan Repayment */}
      {section === 'repayment' && (
        <form
          onSubmit={(e) => void handleLoanRepayment(e)}
          className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <h3 className="text-lg font-extrabold text-[#0b3c5d]">
            💳 Ankesman Vèsman Prè + Pwen Fidelite
          </h3>
          {!selectedClient ? (
            <p className="text-xs font-bold text-amber-800 bg-amber-50 p-3 rounded-xl">
              Chèche kliyan an anlè a anvan pou w ankese vèsman prè l la.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Montan Vèsman Prè (Goud) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={repayAmount}
                    onChange={(e) => setRepayAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nòt (Opsyonèl)</label>
                  <input
                    type="text"
                    value={repayNote}
                    onChange={(e) => setRepayNote(e.target.value)}
                    placeholder="Egz: 1ye vèsman oswa Peman konplè"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#0b3c5d]">
                <input
                  type="checkbox"
                  checked={repayAwardPoint}
                  onChange={(e) => setRepayAwardPoint(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#10b981]"
                />
                <span>Ajoute +1 Pwen Fidelite otomatikman nan kazye kliyan an (Prè peye / Vèsman valab)</span>
              </label>

              <button
                type="submit"
                disabled={repayBusy}
                className="w-full rounded-xl bg-[#10b981] px-5 py-3 text-sm font-extrabold text-white shadow hover:bg-emerald-600"
              >
                {repayBusy ? 'Ap Ankese...' : '💳 Ankese Vèsman Prè & Voye Resi WhatsApp'}
              </button>
            </>
          )}
        </form>
      )}

      {/* SECTION 5b: RALONJ KAPITAL (TOP-UP) APWOUVE PA ADMIN */}
      {section === 'topup' && (
        <div className="space-y-4 text-left">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 space-y-1.5">
            <h3 className="text-base font-extrabold text-[#0B2241] flex items-center gap-2">
              <Rocket className="w-5 h-5 text-[#137A4B]" />
              <span>🚀 Ralonj Kapital (Top-Up) Apwouve pou Remèt Kliyan</span>
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Sekirite Strik : Gichè Ajan an ka sèlman wè demann Ralonj ke Direksyon Administrasyon an (Espas Admin) deja <strong>APWOUVE</strong>. Ajan an pa ka apwouve ni rejte yon Ralonj poukont li; li ka sèlman remèt kliyan an lajan an epi ba li resi ofisyèl sou sit la.
            </p>
          </div>

          {(() => {
            const readyToHandOut = approvedTopUps.filter((t) => t.status === 'Apwouve');
            const alreadyHandedOut = approvedTopUps.filter((t) => t.status === 'Remèt');
            return (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-sm">
                  <h4 className="text-sm font-extrabold text-[#0B2241]">
                    💵 Prè Ralonj ki Pare pou Remèt ({readyToHandOut.length})
                  </h4>
                  {readyToHandOut.length === 0 ? (
                    <p className="text-xs text-slate-500 p-4 rounded-xl bg-slate-50 border border-slate-200">
                      Poko gen okenn Ralonj Kapital apwouve ki ap tann pou remèt kliyan nan moman an.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {readyToHandOut.map((req) => {
                        const isBusy = topUpBusyId === req.id;
                        return (
                          <div
                            key={req.id}
                            className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-extrabold text-[#0B2241]">
                                  {req.clientName}{' '}
                                  <span className="font-mono text-xs text-slate-600">
                                    ({req.clientCode})
                                  </span>
                                </p>
                                <p className="text-xs text-slate-600 tabular-nums">
                                  Tel: <strong>{req.clientPhone}</strong> · Dosye:{' '}
                                  <span className="font-mono">{req.loanReferenceCode}</span>
                                </p>
                              </div>
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-[#137A4B] text-[11px] font-extrabold">
                                ✅ Apwouve pa Admin
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs tabular-nums">
                              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Kapital Ralonj pou Remèt
                                </span>
                                <strong className="text-sm text-[#137A4B]">
                                  +{formatGoudDecimal(req.requestedAmountGoud)} Goud
                                </strong>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Randevou Biwo
                                </span>
                                <strong className="text-[#0B2241]">
                                  {req.disbursementBranch || agentContract.branch} ·{' '}
                                  {req.disbursementDate || '—'} ({req.disbursementTime || '—'})
                                </strong>
                              </div>
                              <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Total Ralonj + Enterè
                                </span>
                                <strong className="text-[#0B2241]">
                                  +{formatGoudDecimal(req.topUpTotalRepaymentGoud)} Goud
                                </strong>
                              </div>
                            </div>

                            {req.adminNote && (
                              <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-2">
                                <strong>Nòt Admin:</strong> {req.adminNote}
                              </p>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setTopUpBusyId(req.id);
                                setError(null);
                                void disburseApprovedLoanTopUpAtomic({
                                  request: req,
                                  agentName: agentContract.agentCode,
                                  agentCode: agentContract.agentCode,
                                  branch: agentContract.branch,
                                })
                                  .then(({ receipt, receiptNumber }) => {
                                    setToast(
                                      `✅ Ralonj +${formatGoudDecimal(req.requestedAmountGoud)} Goud remèt a ${req.clientName} (${receiptNumber})!`
                                    );
                                    setReceiptHideExternalShare(true);
                                    setActiveReceipt(receipt);
                                  })
                                  .catch((err) => {
                                    setError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Erè pandan remiz Ralonj lan.'
                                    );
                                  })
                                  .finally(() => setTopUpBusyId(null));
                              }}
                              className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold disabled:opacity-60 inline-flex items-center gap-2"
                            >
                              {isBusy ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Rocket className="w-4 h-4" />
                              )}
                              <span>
                                {isBusy
                                  ? 'Ap Anrejistre Remiz...'
                                  : '💵 Remèt Kòb Ralonj lan & Jenere Resi'}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {alreadyHandedOut.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5 shadow-sm">
                    <h4 className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
                      🧾 Istorik Ralonj ki Deja Remèt ({alreadyHandedOut.length})
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {alreadyHandedOut.slice(0, 12).map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[#0B2241]">
                              {req.clientName} ({req.clientCode})
                            </strong>
                            <span className="font-mono text-[11px] font-extrabold text-[#137A4B]">
                              {req.receiptNumber || 'REMÈT'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 tabular-nums">
                            +{formatGoudDecimal(req.requestedAmountGoud)} Goud · Ajan:{' '}
                            {req.handedOutByAgentCode || '—'} · {req.handedOutAtLabel || '—'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* SECTION 6: SÒL FÒTRES (Gratis Pou Antre) */}
      {section === 'sol' && (
        <div className="space-y-5 text-left">
          <SolFotresSection
            mode="agent"
            solMemberships={solMemberships}
            activeBlacklistEntries={blacklistEntries}
            loanApplications={agentLoansList}
            agentName={agentContract.agentCode}
            agentCode={agentContract.agentCode}
            authorizedAgents={authorizedAgents}
            onEnrolled={(m) =>
              setToast(`✅ ${m.fullName} enskri nan Sòl ${formatGoud(m.dailyAmountGoud)}G (Plas #${m.seatNumber})!`)
            }
          />

          <div className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs text-left">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#0B2241]">
                  💵 Suivi &amp; Ankesman Pèman Chak Jou — Sòl Fòtres ({solMemberships.length})
                </h3>
                <p className="text-xs text-slate-600">
                  Ajan yo ka anrejistre pèman chak jou kliyan yo isit la. Sipresyon kliyan an reta se sèl Administrasyon ki fè l.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={solPayMethod}
                  onChange={(e) =>
                    setSolPayMethod(
                      e.target.value as 'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash'
                    )
                  }
                  className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#0B2241]"
                >
                  <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                  <option value="Biwo Solino">Biwo Solino</option>
                  <option value="MonCash">MonCash</option>
                  <option value="Natcash">Natcash</option>
                </select>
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
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={solSearch}
                onChange={(e) => setSolSearch(e.target.value)}
                placeholder="Chèche manm Sòl pa non, telefòn, oswa nimewo plas..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-[#0B2241] focus:outline-none"
              />
            </div>

            {(() => {
              const q = solSearch.trim().toLowerCase();
              const filtered = solMemberships.filter((m) => {
                if (solPlanFilter !== 'ALL' && m.planId !== solPlanFilter) return false;
                if (!q) return true;
                return (
                  m.fullName.toLowerCase().includes(q) ||
                  m.phone.toLowerCase().includes(q) ||
                  `#${m.seatNumber}`.includes(q) ||
                  (m.clientCode || '').toLowerCase().includes(q)
                );
              });

              if (filtered.length === 0) {
                return (
                  <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    Poko gen manm Sòl Fòtres nan kategori sa a.
                  </p>
                );
              }

              return (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse min-w-[720px]">
                    <thead>
                      <tr className="bg-[#0B2241] text-white">
                        <th className="py-2.5 px-3 font-extrabold">Manm &amp; Telefòn</th>
                        <th className="py-2.5 px-3 font-extrabold">Plan &amp; Plas</th>
                        <th className="py-2.5 px-3 font-extrabold">Jou Peye / Total</th>
                        <th className="py-2.5 px-3 font-extrabold">Reta / Estati</th>
                        <th className="py-2.5 px-3 font-extrabold">Ankese Jounen an</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {filtered.map((m) => {
                        const plan = getSolPlanById(m.planId);
                        const late = computeSolLateDays(m);
                        const isBusy = solPayBusyId === m.id;
                        return (
                          <tr
                            key={m.id}
                            className={late.isSeverelyLate ? 'bg-red-50/70' : 'hover:bg-slate-50'}
                          >
                            <td className="py-2.5 px-3">
                              <p className="font-extrabold text-[#0B2241]">{m.fullName}</p>
                              <p className="text-[11px] text-slate-500">
                                {m.phone} · <span className="font-mono">{m.clientCode}</span>
                              </p>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums">
                              <p className="font-extrabold text-[#137A4B]">{plan.label}</p>
                              <p className="text-[11px] text-slate-600">
                                Plas #{m.seatNumber} · Touche {formatGoud(m.netPayoutGoud)} G
                              </p>
                            </td>
                            <td className="py-2.5 px-3 tabular-nums">
                              <p className="font-extrabold text-[#0B2241]">
                                {m.daysPaidCount} jou ({formatGoudDecimal(m.totalPaidGoud)} G)
                              </p>
                              <p className="text-[10px] text-slate-500">{m.lastPaymentAtLabel}</p>
                            </td>
                            <td className="py-2.5 px-3">
                              {late.isSeverelyLate ? (
                                <span className="px-2 py-1 rounded-lg bg-red-100 border border-red-300 text-red-800 font-extrabold text-[11px]">
                                  🚨 {late.lateDays} jou reta (Siyal Admin)
                                </span>
                              ) : late.lateDays === 1 ? (
                                <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-[11px]">
                                  ⏳ 1 jou reta
                                </span>
                              ) : (
                                <span className="px-2 py-1 rounded-lg bg-emerald-100 text-[#137A4B] font-bold text-[11px]">
                                  ✅ A Jou
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setSolPayBusyId(m.id);
                                  setError(null);
                                  void recordSolDailyPaymentAtomic({
                                    membership: m,
                                    paymentMethod: solPayMethod,
                                    agentCode: agentContract.agentCode,
                                  })
                                    .then(() => {
                                      setToast(
                                        `✅ Pèman ${formatGoud(m.dailyAmountGoud)} Goud anrejistre pou ${m.fullName} (Plas #${m.seatNumber})!`
                                      );
                                    })
                                    .catch((err) => {
                                      setError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Erè pandan ankesman Sòl la.'
                                      );
                                    })
                                    .finally(() => setSolPayBusyId(null));
                                }}
                                className="h-8 px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-extrabold disabled:opacity-60 whitespace-nowrap"
                              >
                                {isBusy
                                  ? 'Ap ankese...'
                                  : `+ Ankese ${formatGoud(m.dailyAmountGoud)} G`}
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

            {solPayments.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <p className="text-[11px] font-extrabold text-[#0B2241]">
                  Dènye Pèman Sòl Fòtres yo ({solPayments.length})
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {solPayments.slice(0, 6).map((sp) => (
                    <div
                      key={sp.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]"
                    >
                      <p className="font-extrabold text-[#0B2241] truncate">
                        {sp.fullName} · Plas #{sp.seatNumber}
                      </p>
                      <p className="text-slate-600 tabular-nums">
                        +{formatGoud(sp.amountGoud)} G · {sp.paymentMethod} · {sp.paidAtLabel}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <SolidarityGroupSection
            mode="agent"
            staffName={agentContract.agentCode}
            staffCode={agentContract.agentCode}
            defaultBranch={agentContract.zone || agentContract.branch || 'Biwo Delmas 24'}
            onToast={(msg) => setToast(msg)}
          />
        </div>
      )}

      {/* SECTION 6b: JÈN YO ANVAN (20 Plas) */}
      {section === 'jya' && (
        <JenYoAnvanManagerPanel
          mode="agent"
          entries={jyaEntries}
          registeredCount={jyaRegisteredCount}
          kanneList={officeKannes}
          digitalReceipts={clientReceipts}
          agentName={agentContract.agentCode}
          agentCode={agentContract.agentCode}
          branch={agentContract.branch}
          selectedClient={selectedClient}
          onSelectYouthForDeposit={(entry) => void handleSelectYouthForDeposit(entry)}
        />
      )}

      {/* SECTION 7: Anketè Teren & Suivi Etap Prè */}
      {section === 'workflow' && (
        <LoanWorkflowDashboard
          loanApplications={agentLoansList}
          staffName={agentContract.agentCode}
          agentCode={agentContract.agentCode}
          agentZone={agentContract.zone || agentContract.branch}
          canAdminApprove={false}
          onToast={(msg) => setToast(msg)}
        />
      )}

      {/* SECTION 8: Lis Nwa (Blacklist) & Regilarizasyon / Randevou */}
      {section === 'blacklist' && (
        <BlacklistAdminPanel
          blacklistEntries={blacklistEntries}
          blacklistAppointments={blacklistAppointments}
          users={agentUsersList}
          loanApplications={agentLoansList}
          staffName={agentContract.agentCode}
          staffCode={agentContract.agentCode}
          allowDelete={false}
          autoUnlock={true}
          onToast={(msg) => setToast(msg)}
        />
      )}

      {/* SECTION 9: Baz Achiv Biwo (Achiv Foto Tranzaksyon MonCash & Natcash) */}
      {section === 'receipt_archive' && (
        <OfficeReceiptArchivePanel
          archiveEntries={receiptArchiveEntries}
          loanApplications={agentLoansList}
          loanPayments={agentLoanPayments}
          tournamentCount={agentTournamentCount}
          caissesCounters={agentCaissesCounters}
        />
      )}

      {/* SECTION 10: Achiv & Sòvgad Dosye Biwo (Kesye Biwo) */}
      {section === 'dossier_backup' && (
        <OfficeDossierBackupPanel
          mode="kesye_biwo"
          dossiers={officeDossierBackups}
          staffCode={agentContract.agentCode}
          staffZone={agentContract.zone || agentContract.branch}
          staffRole={agentRole}
          onToast={(msg) => setToast(msg)}
        />
      )}

      {/* SECTION 11: Achiv & Sòvgad Dosye Ankèt Teren (Anketè Teren) */}
      {section === 'field_dossier_backup' && (
        <OfficeDossierBackupPanel
          mode="anket_teren"
          dossiers={officeDossierBackups}
          staffCode={agentContract.agentCode}
          staffZone={agentContract.zone || agentContract.branch}
          staffRole={agentRole}
          onToast={(msg) => setToast(msg)}
        />
      )}

      <DigitalReceiptModal
        receipt={activeReceipt}
        hideExternalShare={receiptHideExternalShare}
        onClose={() => {
          setActiveReceipt(null);
          setReceiptHideExternalShare(false);
        }}
      />
    </div>
  );
};
