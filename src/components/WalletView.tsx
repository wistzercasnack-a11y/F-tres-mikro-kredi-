import React, { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calculator,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Headphones,
  Lightbulb,
  Lock,
  MapPin,
  MessageSquare,
  PauseCircle,
  PiggyBank,
  Receipt,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { checkBlacklistStatusForClient, type BlacklistCheckResult } from '../lib/blacklist';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { cancelExpiredLoanApplication48h } from '../lib/loanWorkflow';
import { clearWalletCacheAndStaleSessions } from '../lib/sessionRecovery';
import { AdminWalletPanel, type AdminWalletTargetSection } from './AdminWalletPanel';
import { BlacklistBlockAndAppointmentPanel } from './BlacklistBlockAndAppointmentPanel';
import { BlockedSavingsSection } from './BlockedSavingsSection';
import { ClientLoanCalendarAndTopUpSection } from './ClientLoanCalendarAndTopUpSection';
import { DigitalReceiptModal } from './DigitalReceiptModal';
import { KanneSabotaySection } from './KanneSabotaySection';
import { LoyaltySection } from './LoyaltySection';
import { VirtualDebitCardSection } from './VirtualDebitCardSection';
import {
  buildWhatsAppReceiptUrl,
  BUSINESS_IDEA_LOGO,
  formatGoud,
  formatGoudDecimal,
  formatTimestampHaiti,
  generateClientCode,
  getLoanEvaluationUnlockInfo,
  getLoanTestCooldown,
  getLoanTestDeadlineInfo,
  INSURANCE_LOGO,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  resolveLoanWorkflowStage,
  TOURNAMENT_LOGO,
  type AppTab,
  type AuthorizedAgent,
  type BlacklistAppointment,
  type BlacklistEntry,
  type BlockedSavingsReservation,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DigitalReceipt,
  type DisciplineMessage,
  type InsuranceClaim,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanTopUpRequest,
  type LoyaltyOperation,
  type LoyaltyProfile,
  type ServiceKey,
  type SupportMessage,
  type TournamentRegistration,
} from '../types/fotres';

import type {
  CaissesCounters,
  OfficeExpense,
  PartnerBusiness,
} from '../types/fotres';

interface WalletViewProps {
  loanApplications: LoanApplication[];
  tournamentRegistrations: TournamentRegistration[];
  disciplineMessages: DisciplineMessage[];
  loanPayments: LoanPayment[];
  insuranceClaims: InsuranceClaim[];
  supportMessages: SupportMessage[];
  loyaltyProfiles: LoyaltyProfile[];
  loyaltyOperations: LoyaltyOperation[];
  blockedSavings: BlockedSavingsReservation[];
  kanneList?: KanneSabotay[];
  digitalReceipts?: DigitalReceipt[];
  debitCard?: DebitCardRecord | null;
  debitTransactions?: DebitCardTransaction[];
  blacklistEntries?: BlacklistEntry[];
  blacklistAppointments?: BlacklistAppointment[];
  authorizedAgents?: AuthorizedAgent[];
  loanTopUpRequests?: LoanTopUpRequest[];
  caissesCounters?: CaissesCounters;
  officeExpenses?: OfficeExpense[];
  partnerBusinesses?: PartnerBusiness[];
  adminDebitCards?: DebitCardRecord[];
  tournamentCount?: number;
  tournamentCapacity?: number;
  onNavigateTab: (tab: AppTab) => void;
  onOpenAdminSection?: (section: AdminWalletTargetSection) => void;
  onOpenService?: (service: ServiceKey) => void;
  onOpenInsurance: () => void;
  onOpenAgentSupport: (topic?: string) => void;
  onStartEvaluationTest?: (app?: LoanApplication | null) => void;
}

function statusStyle(status: string) {
  if (
    status === 'Apwouve' ||
    status === 'Apwouve Debousman' ||
    status === '🎉 Kalifye pou Prè'
  ) {
    return 'bg-emerald-50 text-[#137A4B] border-emerald-200';
  }
  if (status === 'Poz Prè') {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  if (status === '⏳ Pa Pase Tès la (Bloke 15 Jou)') {
    return 'bg-orange-50 text-orange-800 border-orange-300';
  }
  if (status === 'Pa Kalifye') return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

export const WalletView: React.FC<WalletViewProps> = ({
  loanApplications,
  tournamentRegistrations,
  disciplineMessages,
  loanPayments,
  insuranceClaims,
  supportMessages,
  loyaltyProfiles,
  loyaltyOperations,
  blockedSavings,
  kanneList = [],
  digitalReceipts = [],
  debitCard = null,
  debitTransactions = [],
  blacklistEntries = [],
  blacklistAppointments = [],
  authorizedAgents = [],
  loanTopUpRequests = [],
  caissesCounters,
  officeExpenses = [],
  partnerBusinesses = [],
  adminDebitCards = [],
  tournamentCount = 0,
  tournamentCapacity = 400,
  onNavigateTab,
  onOpenAdminSection,
  onOpenService,
  onOpenInsurance,
  onOpenAgentSupport,
  onStartEvaluationTest,
}) => {
  const {
    user,
    profile,
    isAdmin,
    emailVerified,
    setAuthModalOpen,
    refreshVerificationStatus,
    signInWithGoogle,
    logout,
  } = useAuth();
  const myLoyaltyOps = user
    ? loyaltyOperations.filter((op) => op.userId === user.uid)
    : [];
  const myBlockedSavings = user
    ? blockedSavings.filter((b) => b.userId === user.uid)
    : [];
  const myKanneList = user ? kanneList.filter((k) => k.userId === user.uid) : [];
  const myReceipts = user ? digitalReceipts.filter((r) => r.userId === user.uid) : [];
  const myDebitTransactions = user
    ? debitTransactions.filter((t) => t.userId === user.uid)
    : [];
  const [ackLoadingId, setAckLoadingId] = useState<string | null>(null);
  const [copiedTicketId, setCopiedTicketId] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<DigitalReceipt | null>(null);
  const [statusCheckQuery, setStatusCheckQuery] = useState('');
  const [statusChecking, setStatusChecking] = useState(false);
  const [statusCheckResult, setStatusCheckResult] = useState<BlacklistCheckResult | null>(null);
  const [cleaningCache, setCleaningCache] = useState(false);
  const [walletCacheMsg, setWalletCacheMsg] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const autoExpiredIdsRef = useRef<Set<string>>(new Set());

  const handleCleanWalletCache = async () => {
    setCleaningCache(true);
    setWalletCacheMsg(null);
    try {
      const removed = await clearWalletCacheAndStaleSessions({ clearAgentState: false });
      setWalletCacheMsg(
        `✅ Memwa navigatè a ak sesyon ki te bloke yo netwaye (${removed} eleman). Bous ou a prè!`
      );
    } finally {
      setCleaningCache(false);
    }
  };

  useEffect(() => {
    if (!user || !emailVerified || isAdmin) return;
    for (const app of loanApplications) {
      if (app.userId !== user.uid || app.status !== 'Ankou') continue;
      if (autoExpiredIdsRef.current.has(app.id)) continue;
      const deadline = getLoanTestDeadlineInfo(app);
      if (deadline.isExpired) {
        autoExpiredIdsRef.current.add(app.id);
        void cancelExpiredLoanApplication48h(app);
      }
    }
  }, [loanApplications, user, emailVerified, isAdmin]);

  if (isAdmin) {
    return (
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
        debitCards={adminDebitCards}
        loanTopUpRequests={loanTopUpRequests}
        onOpenAdminSection={(section) => {
          if (onOpenAdminSection) {
            onOpenAdminSection(section);
          } else {
            onNavigateTab('admin');
          }
        }}
      />
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-left space-y-4 shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-extrabold text-[#0B2241]">Konekte pou Louvri Bous Dijital Ou</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Wè balans ou, swiv dosye prè ou yo, verifye vèsman ou yo, demande asirans ti machann ak
          kòd konkou Tournoi du Savoir ou an sekirite nan sistèm Fòtres la.
        </p>
        {walletCacheMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#137A4B]">
            {walletCacheMsg}
          </div>
        )}
        <div className="flex flex-wrap justify-start gap-2.5">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="h-12 px-6 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white font-bold text-sm"
          >
            Konekte ak Google / Imèl
          </button>
          <button
            type="button"
            onClick={() => onOpenAgentSupport('Lòt Kesyon pou Ajan')}
            className="h-12 px-5 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-bold text-sm flex items-center gap-2"
          >
            <Headphones className="w-4 h-4 text-[#FACC15]" />
            <span>Pale ak yon Ajan</span>
          </button>
          <button
            type="button"
            disabled={cleaningCache}
            onClick={() => void handleCleanWalletCache()}
            className="h-12 px-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] font-bold text-xs"
          >
            {cleaningCache ? 'Ap Netwaye...' : 'Netwaye Cache Bloke'}
          </button>
        </div>
      </div>
    );
  }

  if (!emailVerified) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border-2 border-amber-300 p-8 text-left space-y-4 shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-extrabold text-[#0B2241]">
          Verifye Imèl ou pou Debloke Bous la
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Ou konekte ak <strong>{user.email}</strong>, men adrès imèl sa a poko verifye. Tanpri
          klike sou lyen verifikasyon nou voye nan bwat imèl ou a, oswa konekte dirèkteman ak kont
          Google ou pou w antre nan Bous ou touswit.
        </p>
        {walletCacheMsg && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
            {walletCacheMsg}
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={verifyBusy}
            onClick={() => {
              setVerifyBusy(true);
              setWalletCacheMsg(null);
              void refreshVerificationStatus()
                .then((ok) => {
                  if (!ok) {
                    setWalletCacheMsg(
                      'Adrès imèl la poko verifye toujou. Tcheke bwat imèl ou (oswa Spam) epi eseye ankò.'
                    );
                  }
                })
                .finally(() => setVerifyBusy(false));
            }}
            className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold disabled:opacity-60"
          >
            {verifyBusy ? 'Ap Verifye...' : 'Mwen deja verifye l · Debloke Bous la'}
          </button>
          <button
            type="button"
            onClick={() => void signInWithGoogle().catch(() => {})}
            className="h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold"
          >
            Konekte ak Google pito
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold"
          >
            Chanje Kont / Rekonekte
          </button>
        </div>
      </div>
    );
  }

  const totalDisbursed = loanApplications
    .filter((a) => a.status === 'Apwouve')
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);

  const totalPaid = loanPayments
    .filter((p) => p.category === 'Peman Prè')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const totalDue = loanApplications
    .filter((a) => a.status === 'Apwouve')
    .reduce((sum, a) => sum + Number(a.totalRepayment || 0), 0);

  const walletBalance = Math.max(0, totalDue - totalPaid) || Number(profile?.walletBalance || 0);
  const testCooldown = getLoanTestCooldown(loanApplications, user.uid);

  const handleAcknowledge = async (msg: DisciplineMessage) => {
    setAckLoadingId(msg.id);
    try {
      await updateDoc(doc(db, 'disciplineMessages', msg.id), {
        acknowledged: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `disciplineMessages/${msg.id}`);
    } finally {
      setAckLoadingId(null);
    }
  };

  const unreadMessages = disciplineMessages.filter((m) => !m.acknowledged);
  const remainingSeats = Math.max(0, tournamentCapacity - tournamentCount);

  const scrollToWalletSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const serviceLaunchers: Array<{
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
    onClick: () => void;
  }> = [
    {
      id: 'srv_kalandriye',
      title: 'Kalandriye & Ralonj Prè',
      subtitle: 'Dat egzak vèsman yo, rapèl 24h & Ralonj Kapital (Top-Up 75%)',
      badge: 'Top-Up 75% 🚀',
      icon: CalendarCheck2,
      accentClass: 'bg-emerald-50 text-[#137A4B]',
      onClick: () => scrollToWalletSection('wallet-kalandriye'),
    },
    {
      id: 'srv_pre',
      title: 'Prè Biznis (5,000 – 50M G)',
      subtitle: 'Chwazi montan pa w (5,000 G – 50,000,000 G) · 30% enterè fiks · Tès 20 kesyon',
      badge: '157.50 G',
      icon: FileText,
      accentClass: 'bg-[#0B2241] text-[#FACC15]',
      onClick: () => scrollToWalletSection('wallet-pre'),
    },
    {
      id: 'srv_ide',
      title: 'Ide Biznis (Nouvo Pwojè)',
      subtitle: 'Finansman nouvo pwojè · Anketè vizite lokal nan 15 jou',
      badge: '157.50 G',
      icon: Lightbulb,
      accentClass: 'bg-emerald-50 text-[#137A4B]',
      onClick: () => (onOpenService ? onOpenService('ide_biznis') : scrollToWalletSection('wallet-pre')),
    },
    {
      id: 'srv_kanne',
      title: 'Ti Kanè Sabotay (Dire Lib)',
      subtitle: 'Chwazi montan pa jou ak dire lib (30–180+ jou) senkronize ak biwo a',
      badge: 'Plan Pèsonalize ✅',
      icon: BookOpen,
      accentClass: 'bg-emerald-50 text-[#10b981]',
      onClick: () => scrollToWalletSection('wallet-kanne'),
    },
    {
      id: 'srv_kat_debi',
      title: 'Kat Debi Fòtres & Kòd QR',
      subtitle: 'Aktive ak premye depo 500.00 Goud · Retrè biwo & boutik patnè ak PIN 4 chif',
      badge: 'Depo Min 500 G 💳',
      icon: CreditCard,
      accentClass: 'bg-[#0b3c5d] text-[#f39c12]',
      onClick: () => scrollToWalletSection('wallet-kat-debi'),
    },
    {
      id: 'srv_epay',
      title: 'Epay Bloke (1 – 12 Mwa)',
      subtitle: 'Sere kòb nan biwo Delmas 24 / Solino ak 10% enterè anyèl',
      badge: '10% / Ane',
      icon: PiggyBank,
      accentClass: 'bg-amber-50 text-[#C9931B]',
      onClick: () => scrollToWalletSection('wallet-epay'),
    },
    {
      id: 'srv_fidelite',
      title: 'Fidelite 30 Pwen',
      subtitle: 'Akimile pwen sou prè, epay & demann pou Prim 5,000 Goud',
      badge: 'Prim 5,000 G',
      icon: Award,
      accentClass: 'bg-amber-50 text-[#B45309]',
      onClick: () => scrollToWalletSection('wallet-fidelite'),
    },
    {
      id: 'srv_tournoi',
      title: 'Tournoi du Savoir',
      subtitle: 'Konkou konesans 1 kont 1 pou jèn 12 – 20 an (Laptop, iPhone, TV)',
      badge: `${remainingSeats} / ${tournamentCapacity} plas`,
      icon: Trophy,
      accentClass: 'bg-[#0B2241] text-[#FACC15]',
      onClick: () => scrollToWalletSection('wallet-tournoi'),
    },
    {
      id: 'srv_asirans',
      title: 'Asirans Ti Machann',
      subtitle: 'Fon solidarite (5% + 2%) pou malè, lanmò, vòl oswa lekòl timoun',
      badge: 'Solidarite',
      icon: Shield,
      accentClass: 'bg-emerald-50 text-[#137A4B]',
      onClick: () => scrollToWalletSection('wallet-asirans'),
    },
    {
      id: 'srv_kalkil',
      title: 'Kalkilatris Prè 30%',
      subtitle: 'Simile montan prè w ak vèsman chak mwa anvan w aplike',
      badge: '1 – 12 Mwa',
      icon: Calculator,
      accentClass: 'bg-slate-100 text-[#0B2241]',
      onClick: () => onNavigateTab('kalkil'),
    },
    {
      id: 'srv_bous',
      title: 'Resi & Istorik Peman',
      subtitle: 'Wè resi dijital #RES-XXXX ou yo ak istorik vèsman prè w yo',
      badge: `${myReceipts.length} Resi`,
      icon: Receipt,
      accentClass: 'bg-slate-100 text-[#0B2241]',
      onClick: () => scrollToWalletSection('wallet-resi'),
    },
    {
      id: 'srv_gwoup',
      title: 'Gwoup Enfòmasyon',
      subtitle: 'Anons ofisyèl, piblisite ak nouvèl Fòtres Mikro Kredi',
      badge: 'Anons',
      icon: Users,
      accentClass: 'bg-emerald-50 text-[#137A4B]',
      onClick: () => onNavigateTab('gwoup'),
    },
    {
      id: 'srv_biwo',
      title: 'Biwo, Ajan & Sipò Kliyan',
      subtitle: `Delmas 24 (${MONCASH_NUMBER}) · Solino (${NATCASH_NUMBER})`,
      badge: 'Sipò 24/7',
      icon: Building2,
      accentClass: 'bg-[#0B2241] text-white',
      onClick: () => scrollToWalletSection('wallet-biwo'),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
                Bous Dijital Kliyan
              </h1>
              <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-slate-100 text-[#0B2241] border border-slate-200">
                {profile?.clientStatus || '🟢 Fidèl'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {profile?.displayName || user.displayName || user.email} · {profile?.zone || 'Delmas 24'}
            </p>
            <p className="text-[11px] font-bold text-[#137A4B] mt-0.5 font-mono-tabular">
              Kòd Kliyan (id_kliyan): {profile?.clientCode || generateClientCode(user.uid)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={cleaningCache}
            onClick={() => void handleCleanWalletCache()}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#137A4B]" />
            <span>{cleaningCache ? 'Ap Rafrechi...' : 'Rafrechi Bous'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAgentSupport('Lòt Kesyon pou Ajan')}
            className="h-10 px-4 rounded-xl bg-amber-100 hover:bg-amber-200 text-[#0B2241] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Headphones className="w-3.5 h-3.5 text-[#137A4B]" />
            <span>Pale ak yon Ajan</span>
          </button>
          <button
            type="button"
            onClick={onOpenInsurance}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Sèvis Asirans</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('demand')}
            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            + Nouvo Demand Prè
          </button>
        </div>
      </div>

      {walletCacheMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#137A4B] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{walletCacheMsg}</span>
        </div>
      )}

      {/* Lis Nwa Alert & Regilarizasyon / Randevou */}
      {(() => {
        const activeEntry = blacklistEntries.find(
          (e) => e.status === 'Aktif' && e.userId === user.uid
        );
        const isBlacklisted = profile?.clientStatus === '🔴 Lis Nwa' || Boolean(activeEntry);
        if (!isBlacklisted) return null;
        return (
          <BlacklistBlockAndAppointmentPanel
            blacklistEntryId={activeEntry?.id || ''}
            debtAmountGoud={Number(activeEntry?.debtAmountGoud || walletBalance || 0)}
            reasonSummary={
              activeEntry?.reason ||
              'Kont ou bloke sou Lis Nwa a akoz yon prè ki poko peye oswa reta grav.'
            }
            defaultFullName={profile?.displayName || user.displayName || ''}
            defaultPhone={profile?.phone || ''}
            defaultDossierOrCin={
              activeEntry?.idNumber || profile?.clientCode || generateClientCode(user.uid)
            }
            existingAppointments={blacklistAppointments}
            onRequestSignIn={() => setAuthModalOpen(true)}
          />
        );
      })()}

      {/* Approved Cash Pickup Appointment Banner (Auto-synced from Administration) */}
      {loanApplications
        .filter((app) => resolveLoanWorkflowStage(app) === 'pre_apwouve_pou_retire')
        .map((app) => (
          <div
            key={`top-pickup-${app.id}`}
            className="rounded-3xl bg-emerald-50 border-2 border-emerald-400 p-5 shadow-xs space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#137A4B] text-[#FACC15] flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
                    Randevou Ofisyèl Pou Vin Pran Kòb Prè w la
                  </p>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                    🏦 Administrasyon Valide Prè {formatGoud(app.amount)} Goud la — Vin nan Biwo
                    Fòtres!
                  </h2>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-mono font-bold text-[#137A4B]">
                {app.id}
              </span>
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
              <div className="rounded-2xl bg-white border border-emerald-200 p-3">
                <span className="text-[11px] text-slate-500 block">Biwo Fòtres</span>
                <strong className="text-[#0B2241] text-sm">
                  {app.disbursementBranch || 'Biwo Delmas 24'}
                </strong>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-200 p-3">
                <span className="text-[11px] text-slate-500 block">Dat Pou Vini</span>
                <strong className="text-[#137A4B] text-sm">
                  {app.disbursementDate || 'Kontakte Biwo a'}
                </strong>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-200 p-3">
                <span className="text-[11px] text-slate-500 block">Lè Egzak</span>
                <strong className="text-[#0B2241] text-sm">
                  {app.disbursementTime || '9:00 AM - 4:00 PM'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] font-semibold text-emerald-900">
              Tanpri pote orijinal pyès idantite w ({app.idType}) nan dat ak lè ki fikse anlè a pou
              w ka resevwa lajan an nan biwo Fòtres Mikro Kredi a.
            </p>
          </div>
        ))}

      {/* Discipline Alerts */}
      {unreadMessages.map((msg) => (
        <div
          key={msg.id}
          className="rounded-3xl bg-red-50 border-2 border-red-300 p-5 space-y-3 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-red-700">
                Avètisman Disiplin Fòtres · Biwo Fòtres Mikro Kredi
              </p>
              <p className="text-sm text-red-950 font-medium leading-relaxed whitespace-pre-line">
                {msg.message}
              </p>
            </div>
          </div>
          <div className="flex justify-start">
            <button
              type="button"
              disabled={ackLoadingId === msg.id}
              onClick={() => void handleAcknowledge(msg)}
              className="h-10 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {ackLoadingId === msg.id ? 'Ap konfime...' : 'Mwen Li epi Aksepte Avètisman sa a'}
              </span>
            </button>
          </div>
        </div>
      ))}

      {/* 3 KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[#0B2241] text-white rounded-3xl p-5 shadow-sm space-y-1">
          <p className="text-xs font-semibold text-slate-300">Balans Bous Dijital (Pou Remèt)</p>
          <p className="text-2xl font-extrabold text-[#FACC15] tabular-nums">
            {formatGoud(walletBalance)} Goud
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
          <p className="text-xs font-semibold text-slate-500">Total Prè Debloke</p>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
            {formatGoud(Math.max(totalDisbursed, Number(profile?.totalLoanDisbursed || 0)))} Goud
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-1">
          <p className="text-xs font-semibold text-slate-500">Total Vèsman Fèt</p>
          <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums">
            {formatGoud(Math.max(totalPaid, Number(profile?.totalPaymentsMade || 0)))} Goud
          </p>
        </div>
      </div>

      {/* Verifye Estati Lis Nwa & Regilarizasyon */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#0B2241]" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                🔍 Verifye Estati Lis Nwa &amp; Regilarizasyon
              </h2>
              <p className="text-xs text-slate-500">
                Antre nimewo CIN/NIF ou oswa telefòn ou pou w tcheke si w elijib oswa pran randevou biwo.
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-xs font-extrabold border ${
              profile?.clientStatus === '🔴 Lis Nwa'
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-emerald-50 text-[#137A4B] border-emerald-200'
            }`}
          >
            Estati Kont Ou: {profile?.clientStatus || '🟢 A Jou'}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = statusCheckQuery.trim();
            if (!q) return;
            setStatusChecking(true);
            void checkBlacklistStatusForClient({
              profile,
              activeBlacklistEntries: blacklistEntries,
              idNumber: q,
              phone: q,
              isVerified: Boolean(user?.emailVerified),
            })
              .then((res) => setStatusCheckResult(res))
              .finally(() => setStatusChecking(false));
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={statusCheckQuery}
            onChange={(e) => setStatusCheckQuery(e.target.value)}
            placeholder="Antre CIN/NIF oswa nimewo telefòn (+509 ...) pou verifye estati w..."
            className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-[#0B2241] focus:outline-none"
          />
          <button
            type="submit"
            disabled={statusChecking}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {statusChecking ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Tcheke Estati Mwen</span>
          </button>
        </form>

        {statusCheckResult && !statusCheckResult.isBlacklisted && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#137A4B] shrink-0" />
            <span>
              ✅ Kont ou pa sou Lis Nwa a — ou elijib pou fè nouvo demand prè sou Fòtres Mikro Kredi!
            </span>
          </div>
        )}

        {statusCheckResult && statusCheckResult.isBlacklisted && (
          <BlacklistBlockAndAppointmentPanel
            blacklistEntryId={statusCheckResult.entryId}
            debtAmountGoud={statusCheckResult.debtAmountGoud}
            reasonSummary={statusCheckResult.reasonSummary}
            defaultFullName={profile?.displayName || user.displayName || ''}
            defaultPhone={profile?.phone || statusCheckQuery}
            defaultDossierOrCin={statusCheckQuery || profile?.clientCode || ''}
            existingAppointments={blacklistAppointments}
            onRequestSignIn={() => setAuthModalOpen(true)}
          />
        )}
      </section>

      {/* Tout Sèvis Nou Yo — Klase Menm Jan ak Paj Akèy la */}
      <section aria-label="Tout Sèvis Nan Bous Kliyan an" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#C9931B]">
              Sèvis Separe Apa · Menm Lòd ak Paj Akèy la
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Tout Sèvis Nou Yo — Peze Chak Bouton Pou Wè l
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Chak pwogram klase nan menm lòd ak paj akèy la. Chwazi sèvis ou bezwen an anba a.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('sevis')}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Louvri Espas Tout Sèvis Yo</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {serviceLaunchers.map((srv) => {
            const Icon = srv.icon;
            return (
              <button
                key={srv.id}
                type="button"
                onClick={srv.onClick}
                className="group bg-white hover:bg-slate-50/90 rounded-2xl border border-slate-200 hover:border-[#0B2241] p-4 text-left shadow-xs hover:shadow-md transition-all flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${srv.accentClass}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-[#0B2241] leading-snug">
                        {srv.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#0B2241] text-[11px] font-bold tabular-nums whitespace-nowrap">
                        {srv.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{srv.subtitle}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2241] group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. Prè Biznis & Ide Biznis (Kalandriye & Ralonj Top-Up + Dosye Prè + Istorik Peman + Resi Dijital) */}
      <div id="wallet-pre" className="scroll-mt-24 space-y-6">
        <ClientLoanCalendarAndTopUpSection
          loanApplications={loanApplications}
          loanPayments={loanPayments}
          topUpRequests={loanTopUpRequests}
          blacklistEntries={blacklistEntries}
          profile={profile}
        />

        {/* Loan Applications */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-[#0B2241]" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                1. Dosye Prè Biznis &amp; Ide Biznis Mwen Yo
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onStartEvaluationTest && (
                <button
                  type="button"
                  onClick={() => onStartEvaluationTest(null)}
                  className="h-9 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold whitespace-nowrap"
                >
                  📝 Espas Tès Evalyasyon
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('demand')}
                className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold whitespace-nowrap"
              >
                + Fè Demand Prè (157.50 G)
              </button>
            </div>
          </div>

          {testCooldown.isBlocked && (
            <div className="p-4 rounded-2xl bg-orange-50 border-2 border-orange-300 text-xs sm:text-sm text-orange-950 flex items-start gap-2.5">
              <Clock className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-extrabold">
                  ⏳ Ou pa t pase dènye tès evalyasyon an. Tanpri tann {testCooldown.remainingDays} jou
                  ankò (apre delè 15 jou a) pou w ka re-enskri epi fè yon lòt demann.
                </p>
                {testCooldown.unlockDateLabel && (
                  <p className="text-xs text-orange-800">
                    Dat ouvèti pou pwochen demand la: <strong>{testCooldown.unlockDateLabel}</strong>
                  </p>
                )}
              </div>
            </div>
          )}

          {loanApplications.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-left">
              Ou poko soumèt okenn demand prè oswa pwojè Ide Biznis.
            </p>
          ) : (
            <div className="space-y-3">
              {loanApplications.map((app) => {
                const evalUnlock = getLoanEvaluationUnlockInfo(app);
                const deadline = getLoanTestDeadlineInfo(app);
                const stage = resolveLoanWorkflowStage(app);
                const step1Passed =
                  stage === 'sipevizyon_ankete_teren' ||
                  stage === 'verifikasyon_administrasyon' ||
                  stage === 'pre_apwouve_pou_retire';
                const step2Validated =
                  stage === 'verifikasyon_administrasyon' || stage === 'pre_apwouve_pou_retire';
                const step3Approved = stage === 'pre_apwouve_pou_retire';

                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {app.type === 'business_idea' && (
                          <img
                            src={BUSINESS_IDEA_LOGO}
                            alt="Logo Ide Biznis"
                            loading="lazy"
                            decoding="async"
                            className="h-7 w-10 rounded-lg border border-slate-200 bg-white p-0.5 object-contain shrink-0"
                          />
                        )}
                        <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#0B2241] text-white">
                          {app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'}
                        </span>
                        <span className="text-xs font-bold text-slate-500 font-mono-tabular">
                          {app.id}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {typeof app.testScore === 'number' && (() => {
                          const totalQ = app.testTotalQuestions || 20;
                          const pct = Math.round((app.testScore / totalQ) * 100);
                          return (
                            <span
                              className={`px-2 py-0.5 rounded-lg border text-[11px] font-extrabold ${
                                app.testCheated
                                  ? 'bg-red-100 text-red-700 border-red-300'
                                  : pct >= 90
                                    ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                                    : 'bg-orange-50 text-orange-800 border-orange-200'
                              }`}
                            >
                              {app.testCheated
                                ? `🚫 Trichri Detekte (${app.testScore}/${totalQ} · ${pct}%)`
                                : `📝 Nòt Tès: ${app.testScore}/${totalQ} - ${pct}%`}
                            </span>
                          );
                        })()}
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${statusStyle(
                            app.status
                          )}`}
                        >
                          {app.status}
                        </span>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-4 gap-2 text-xs pt-1">
                      <div>
                        <span className="text-slate-500">Aktivite:</span>{' '}
                        <strong className="text-[#0B2241]">{app.businessType}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Montan:</span>{' '}
                        <strong className="text-[#0B2241] tabular-nums">
                          {formatGoud(app.amount)} G
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Plan:</span>{' '}
                        <strong className="text-[#0B2241] tabular-nums">
                          {app.months} Mwa ({formatGoud(app.monthlyPayment)} G/m)
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Zòn:</span>{' '}
                        <strong className="text-[#0B2241]">{app.zone}</strong>
                      </div>
                    </div>

                    {(() => {
                      const matchingOp = loyaltyOperations.find((op) => op.sourceRefId === app.id);
                      const isPaymentValidated =
                        matchingOp?.status === '✅ Kòb Konfime' ||
                        Boolean(
                          app.adminApprovedBy ||
                            app.disbursementDate ||
                            app.status === '🎉 Kalifye pou Prè' ||
                            app.status === 'Apwouve'
                        );
                      if (isPaymentValidated) {
                        return (
                          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              ✅ <strong>Pèman Valide pa Administrasyon</strong> · Kòd Prè :{' '}
                              <strong className="font-mono-tabular text-[#0B2241]">
                                {app.loanReferenceCode || app.clientCode || app.id}
                              </strong>
                            </span>
                            {app.evaluationAppointmentDate && (
                              <span className="font-semibold text-[#137A4B]">
                                📅 Randevou Biwo: {app.evaluationAppointmentDate}
                              </span>
                            )}
                          </div>
                        );
                      }
                      return (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                          ⏳ <strong>Pèman 157.50G Ap Tann Validasyon Administrasyon</strong> (ID Tx:{' '}
                          <span className="font-mono-tabular font-bold">{app.transactionCode || 'N/A'}</span>
                          ) — Kòd Prè w la ak Dat Randevou biwo a ap parèt touswit apre validasyon an.
                        </div>
                      );
                    })()}

                    {/* 3-Etap Suivi Kliyan an */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div
                        className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                          step1Passed
                            ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                            : stage === 'tann_tes_evalyasyon'
                              ? 'bg-amber-50 border-amber-300 text-amber-950'
                              : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        {step1Passed ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 shrink-0" />
                        )}
                        <div>
                          <p className="font-extrabold">1) Tès Evalyasyon (48h)</p>
                          <p>
                            {step1Passed
                              ? `Pase (${app.testScore ?? 18}/${app.testTotalQuestions || 20} - ${Math.round(((app.testScore ?? 18) / (app.testTotalQuestions || 20)) * 100)}%)`
                              : stage === 'tann_tes_evalyasyon'
                                ? deadline.isExpired
                                  ? 'Delè 48h ekspire'
                                  : `Rete ${deadline.remainingHours}h ${deadline.remainingMinutes}m`
                                : stage === 'anile_48h_ekspire'
                                  ? 'Anile (>48h san tès)'
                                  : 'Echwe / Bloke 15 jou'}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                          step2Validated
                            ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                            : stage === 'sipevizyon_ankete_teren'
                              ? 'bg-sky-50 border-sky-300 text-sky-950'
                              : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {step2Validated ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <MapPin className="w-4 h-4 shrink-0" />
                        )}
                        <div>
                          <p className="font-extrabold">2) Sipèvizyon Anketè Teren</p>
                          <p>
                            {step2Validated
                              ? `Valide (${app.fieldAgentCode || 'Anketè Fòtres'})`
                              : stage === 'sipevizyon_ankete_teren'
                                ? 'Ankou — Ap tann vizit teren'
                                : 'Etap 2'}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                          step3Approved
                            ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                            : stage === 'verifikasyon_administrasyon'
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                              : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {step3Approved ? (
                          <CalendarCheck2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <Building2 className="w-4 h-4 shrink-0" />
                        )}
                        <div>
                          <p className="font-extrabold">3) Verifikasyon Administrasyon</p>
                          <p>
                            {step3Approved
                              ? `${app.disbursementDate || 'Apwouve'} · ${app.disbursementTime || 'Biwo'}`
                              : stage === 'verifikasyon_administrasyon'
                                ? 'Ankou — Ap fikse dat/lè retrè'
                                : 'Etap 3'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {app.status === 'Ankou' && (
                      <div
                        className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                          evalUnlock.isUnlocked && !deadline.isExpired
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-amber-50 border-amber-200 text-amber-950'
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="font-extrabold text-[#0B2241]">
                            📝 Etap 1 Obligatwa : Tès Evalyasyon Kredi (Ou gen 48 èdtan pou w pase l)
                          </p>
                          <p className="text-[11px] leading-relaxed">
                            {deadline.isExpired ? (
                              <strong className="text-red-700">
                                ⏳ Delè 48 èdtan an ekspire — Sistèm nan ap mete estati a ajou...
                              </strong>
                            ) : (
                              <>
                                Tan ki rete:{' '}
                                <strong className="text-[#137A4B] tabular-nums">
                                  {deadline.remainingHours} èdtan {deadline.remainingMinutes} minit
                                </strong>{' '}
                                (Delè limit: {deadline.deadlineLabel}). 20 kesyon pratik aleyatwa
                                (san gwo kalkil) · 2 minit pa kesyon (40 minit total) · Nòt minimòm:
                                18/20 (90%). Si 48h yo pase san w pa fè l, demann lan ap anile
                                otomatikman.
                              </>
                            )}
                          </p>
                        </div>
                        {evalUnlock.isUnlocked && !deadline.isExpired && onStartEvaluationTest && (
                          <button
                            type="button"
                            onClick={() => onStartEvaluationTest(app)}
                            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold whitespace-nowrap shrink-0 shadow-xs"
                          >
                            📝 Peze isit la pou w pase Tès Evalyasyon an kounye a
                          </button>
                        )}
                      </div>
                    )}

                    {stage === 'sipevizyon_ankete_teren' && (
                      <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-1">
                        <p className="font-extrabold text-[#0B2241]">
                          🎉 Felisitasyon ! Ou pase Tès Evalyasyon an avèk siksè.
                        </p>
                        <p className="leading-relaxed">
                          Kounye a, dosye w la nan etap :{' '}
                          <strong>Sipèvizyon Anketè Teren</strong>. Apre vizit ak analiz anketè
                          teren an, dosye a ap pase nan <strong>Verifikasyon Administrasyon</strong>{' '}
                          an pou yo di w kilè pou w vin pran kòb la nan biwo a.
                        </p>
                      </div>
                    )}

                    {stage === 'verifikasyon_administrasyon' && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 space-y-1">
                        <p className="font-extrabold text-[#0B2241]">
                          ✅ Sipèvizyon Anketè Teren Valide! Dosye w la nan Verifikasyon Administrasyon.
                        </p>
                        <p className="leading-relaxed">
                          Anketè teren an konfime vizit la ({app.fieldAgentCode || 'Anketè Fòtres'}). Administrasyon Fòtres ap prepare dat ak lè egzak pou w vin pran kòb la nan biwo a — l ap parèt la a touswit.
                        </p>
                      </div>
                    )}

                    {stage === 'pre_apwouve_pou_retire' && (
                      <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-xs text-emerald-950 space-y-1.5">
                        <div className="flex items-center gap-2 font-extrabold text-sm text-[#137A4B]">
                          <CalendarCheck2 className="w-5 h-5 shrink-0" />
                          <span>
                            🏦 Felisitasyon ! Administrasyon Valide Prè w la — Vin Pran Kòb la nan Biwo a
                          </span>
                        </div>
                        <div className="grid sm:grid-cols-3 gap-2 pt-1 tabular-nums">
                          <div className="bg-white rounded-xl border border-emerald-200 p-2.5">
                            <span className="text-[11px] text-slate-500 block">Biwo Retrè</span>
                            <strong className="text-[#0B2241]">
                              {app.disbursementBranch || 'Biwo Delmas 24'}
                            </strong>
                          </div>
                          <div className="bg-white rounded-xl border border-emerald-200 p-2.5">
                            <span className="text-[11px] text-slate-500 block">Dat Pou Vini</span>
                            <strong className="text-[#137A4B]">
                              {app.disbursementDate || 'Kontakte Biwo a'}
                            </strong>
                          </div>
                          <div className="bg-white rounded-xl border border-emerald-200 p-2.5">
                            <span className="text-[11px] text-slate-500 block">Lè Egzak</span>
                            <strong className="text-[#0B2241]">
                              {app.disbursementTime || '9:00 AM - 4:00 PM'}
                            </strong>
                          </div>
                        </div>
                        <p className="text-[11px] text-emerald-800">
                          Tanpri pote orijinal pyès idantite w ({app.idType}) lè w ap vin pran kòb
                          la nan biwo Fòtres Mikro Kredi a.
                        </p>
                      </div>
                    )}

                    {stage === 'anile_48h_ekspire' && (
                      <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800">
                        <strong>🚫 Demann Anile Otomatikman :</strong> Delè 48 èdtan pou pase Tès
                        Evalyasyon Kredi a te fini san tès la pa t fèt. Ou ka soumèt yon nouvo
                        demann nenpòt ki lè si w pare pou pase tès la.
                      </div>
                    )}

                    {app.adminNote && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                        <strong>Nòt Administrasyon:</strong> {app.adminNote}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Payment Ledger */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-[#137A4B]" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              Istorik Peman Prè Mwen Yo
            </h2>
          </div>

          {loanPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-left">
              Poko gen peman prè anrejistre sou kont ou.
            </p>
          ) : (
            <div className="space-y-2.5">
              {loanPayments.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-4 h-4 text-[#137A4B] shrink-0" />
                    <div>
                      <p className="font-bold text-[#0B2241]">
                        {p.category} · {p.method}
                      </p>
                      <p className="text-slate-500">
                        {p.dateKey} ({p.periodSlot}) {p.note ? `· ${p.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-extrabold text-[#137A4B] tabular-nums">
                    {formatGoud(p.amount)} Goud
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 🧾 Resi Dijital Ofisyèl Mwen Yo (#RES-XXXX) */}
        <section
          id="wallet-resi"
          className="scroll-mt-24 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-[#0B2241]" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              🧾 Resi Dijital Ofisyèl Mwen Yo ({myReceipts.length})
            </h2>
          </div>

          {myReceipts.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Chak operasyon ou fè nan biwo a oswa sou sit la ap jenere yon resi dijital #RES-XXXX
              ou ka louvri ak voye sou WhatsApp.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {myReceipts.map((rec) => (
                <div
                  key={rec.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-[#0b3c5d]">
                      {rec.receiptNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-[#10b981] font-extrabold tabular-nums">
                      {formatGoudDecimal(rec.amount)} G
                    </span>
                  </div>
                  <p className="font-bold text-[#0B2241]">{rec.operationType}</p>
                  <p className="text-slate-500">
                    {rec.branch} · {rec.dateLabel} ({rec.timeLabel})
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedReceipt(rec)}
                      className="flex-1 h-8 rounded-lg bg-[#0B2241] text-[#FACC15] font-bold text-[11px]"
                    >
                      Wè Resi a
                    </button>
                    <a
                      href={buildWhatsAppReceiptUrl(rec.clientPhone, rec)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 rounded-lg bg-[#10b981] text-white font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 3. Ti Kanè Sabotay (Dire Lib) */}
      <div id="wallet-kanne" className="scroll-mt-24">
        <KanneSabotaySection
          kanneList={myKanneList}
          kanneReceipts={digitalReceipts}
          defaultOpen={false}
        />
      </div>

      {/* 4. Kat Debi Fòtres & Kòd QR */}
      <div id="wallet-kat-debi" className="scroll-mt-24 space-y-6">
        <VirtualDebitCardSection
          kanneList={myKanneList}
          debitCard={debitCard}
          debitTransactions={myDebitTransactions}
        />
      </div>

      {/* 5. Epay Bloke (1 – 12 Mwa) */}
      <div id="wallet-epay" className="scroll-mt-24">
        <BlockedSavingsSection
          myReservations={myBlockedSavings}
          authorizedAgents={authorizedAgents}
        />
      </div>

      {/* 6. Fidelite 30 Pwen */}
      <div id="wallet-fidelite" className="scroll-mt-24">
        <LoyaltySection loyaltyProfiles={loyaltyProfiles} myOperations={myLoyaltyOps} />
      </div>

      {/* 7. Tournoi du Savoir */}
      <section
        id="wallet-tournoi"
        className="scroll-mt-24 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={TOURNAMENT_LOGO}
              alt="Logo Ofisyèl Tournoi du Savoir"
              loading="lazy"
              decoding="async"
              className="h-11 w-11 rounded-xl border border-slate-200 bg-white p-0.5 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Kòd Konkou Tournoi du Savoir Mwen Yo ({tournamentRegistrations.length})
              </h2>
              <p className="text-xs text-slate-500">
                Konkou jèn 12 – 20 an · {remainingSeats} / {tournamentCapacity} plas disponib
              </p>
            </div>
          </div>
          {onOpenService && (
            <button
              type="button"
              onClick={() => onOpenService('tournoi')}
              className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold whitespace-nowrap"
            >
              + Enskri nan Tournoi du Savoir
            </button>
          )}
        </div>

        {tournamentRegistrations.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            Ou poko gen enskripsyon pou Tournoi du Savoir sou kont sa a. Peze bouton anlè a pou
            enskri jèn 12–20 an.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3.5">
            {tournamentRegistrations.map((reg) => {
              const dtInfo = formatTimestampHaiti(reg.createdAt);
              const badgeLabel =
                reg.status === 'Ankou'
                  ? 'Anba Verifikasyon'
                  : reg.status === 'Apwouve'
                    ? 'Valide · Kòd Pare'
                    : 'Pa Kalifye';
              return (
                <div
                  key={reg.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-500">
                        {reg.age} an · {reg.grade}
                      </p>
                      <p className="text-base font-extrabold text-[#0B2241] break-words">
                        {reg.firstName} {reg.lastName}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 ${statusStyle(
                        reg.status
                      )}`}
                    >
                      {badgeLabel}
                    </span>
                  </div>

                  {dtInfo && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                        <CalendarCheck2 className="w-3.5 h-3.5 text-[#137A4B]" />
                        <span>{dtInfo.dateLabel}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-[#C9931B]" />
                        <span>{dtInfo.timeLabel}</span>
                      </span>
                    </div>
                  )}

                  {reg.status === 'Apwouve' && reg.ticketCode ? (
                    <div className="p-3.5 rounded-2xl bg-[#0B2241] text-white space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-slate-300 font-semibold">
                            Kòd Tournoi du Savoir Ofisyèl Ou (Pou Patisipe nan Konkou a)
                          </p>
                          <p className="text-xl font-extrabold font-mono-tabular text-[#FACC15]">
                            {reg.ticketCode}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(reg.ticketCode);
                            setCopiedTicketId(reg.id);
                            window.setTimeout(() => setCopiedTicketId(null), 2000);
                          }}
                          className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                        >
                          {copiedTicketId === reg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#FACC15]" />
                              <span>Kopye</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Kopye</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        {reg.verifyingAgentName ? 'Valide pa Biwo Fòtres · ' : ''}
                        Vini ak kòd sa a jou konkou a!
                      </p>
                    </div>
                  ) : reg.status === 'Pa Kalifye' ? (
                    <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                      Enskripsyon sa a pa t valide pa administrasyon an. Kontakte biwo Fòtres la si w
                      bezwen plis enfòmasyon.
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                      ⏳ Enskripsyon an ap verifye pa yon ajan.{' '}
                      <strong>Kòd Tournoi du Savoir</strong> ou a ap parèt dirèkteman la a dèske l
                      valide.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 8. Asirans Ti Machann */}
      <section
        id="wallet-asirans"
        className="scroll-mt-24 bg-white rounded-3xl border-2 border-emerald-200/80 p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={INSURANCE_LOGO}
              alt="Logo Fòtres Asirans ak Projè Ti Machann"
              loading="lazy"
              decoding="async"
              className="h-12 w-auto rounded-xl border border-slate-200 bg-white p-1 object-contain shrink-0"
            />
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Sèvis Asirans ak Pwoteksyon Ti Machann
              </h2>
              <p className="text-xs text-slate-500">
                5% nan enskripsyon (157.50 G) + 2% sou vèsman · Fon Solidarite (pa yon kanè epay)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenInsurance}
            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            + Fè yon Demand Asirans
          </button>
        </div>

        {insuranceClaims.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
            Si w gen yon enprevi (lanmò nan fanmi, vòl nan biznis, peye lekòl timoun, oswa ti
            pwoblèm ki mande yon ti poz sou prè w la), ou ka soumèt yon demand asirans san w pa
            oblije ekri anpil. Anketè teren an ap sipèvize verite ka a sou teren an.
          </div>
        ) : (
          <div className="space-y-3">
            {insuranceClaims.map((claim) => (
              <div
                key={claim.id}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15]">
                      {claim.hardshipType}
                    </span>
                    <span className="text-xs font-mono-tabular text-slate-500 font-bold">
                      {claim.id}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${statusStyle(
                      claim.status
                    )}`}
                  >
                    {claim.status}
                  </span>
                </div>

                <div className="grid sm:grid-cols-3 gap-2 text-xs text-slate-700">
                  <div className="flex items-center gap-1.5">
                    <CalendarCheck2 className="w-3.5 h-3.5 text-[#137A4B] shrink-0" />
                    <span>
                      Dat/Ane: <strong>{claim.incidentDate}</strong> ({claim.dateVerificationStatus})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Anketè Teren:</span>{' '}
                    <strong className="text-[#0B2241]">
                      {claim.fieldInvestigationStatus}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Swivi Biwo:</span>{' '}
                    <strong className="text-[#0B2241]">
                      {claim.treatingAgentName ? 'Ajan Biwo Fòtres' : 'Tann atribiyon ajan'}
                    </strong>
                  </div>
                </div>

                {claim.status === 'Apwouve Debousman' && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                    <p className="font-extrabold flex items-center gap-1.5 text-[#137A4B]">
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span>
                        Asirans Apwouve! Pase nan {claim.pickupBranch || 'Biwo Fòtres'} pou vin pran{' '}
                        {formatGoud(claim.approvedAmount)} Goud ou.
                      </span>
                    </p>
                    {claim.insuranceCode && (
                      <p>
                        Kòd Asirans Ofisyèl Ou:{' '}
                        <strong className="font-mono-tabular bg-white px-2 py-0.5 rounded border border-emerald-300">
                          {claim.insuranceCode}
                        </strong>
                      </p>
                    )}
                  </div>
                )}

                {claim.status === 'Poz Prè' && (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2">
                    <PauseCircle className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">
                        Ti Poz Prè Apwouve: {claim.pauseDays} Jou Poz sou Ranbousman Ou
                      </p>
                      {claim.insuranceCode && (
                        <p className="mt-0.5">
                          Kòd Asirans Referans:{' '}
                          <strong className="font-mono-tabular">{claim.insuranceCode}</strong>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {claim.adminNote && (
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                    <strong>Nòt Ajan Fòtres:</strong> {claim.adminNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 12. Biwo, Ajan & Mesaj Dirèk */}
      <section
        id="wallet-biwo"
        className="scroll-mt-24 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#137A4B]" />
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              Mesaj Mwen Voye bay Ajan Fòtres ({supportMessages.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenAgentSupport('Lòt Kesyon pou Ajan')}
            className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Ekri yon Ajan</span>
          </button>
        </div>

        {supportMessages.length === 0 ? (
          <p className="text-xs text-slate-500">
            Ou poko voye okenn mesaj bay ajan yo. Peze &quot;Ekri yon Ajan&quot; si w bezwen èd oswa
            enfòmasyon.
          </p>
        ) : (
          <div className="space-y-2.5">
            {supportMessages.map((m) => {
              const dt = formatTimestampHaiti(m.createdAt);
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0B2241]">{m.topic}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg font-bold ${
                        m.status === 'Reponn'
                          ? 'bg-emerald-100 text-[#137A4B]'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="text-slate-700">{m.message}</p>
                  {dt && (
                    <p className="text-[10px] text-slate-400">
                      {dt.dateLabel} · {dt.timeLabel}
                    </p>
                  )}
                  {m.adminReply && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-0.5">
                      <p className="font-extrabold text-[#137A4B]">
                        Repons Ekip Fòtres:
                      </p>
                      <p>{m.adminReply}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <DigitalReceiptModal
        receipt={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
