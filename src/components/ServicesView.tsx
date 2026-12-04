import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  GraduationCap,
  Headphones,
  LayoutGrid,
  Lightbulb,
  Mail,
  Phone,
  PiggyBank,
  Shield,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BlockedSavingsSection } from './BlockedSavingsSection';
import { KanneSabotaySection } from './KanneSabotaySection';
import { LoyaltySection } from './LoyaltySection';
import { MarketBulletinSection } from './MarketBulletinSection';
import { MoneyAcademySection } from './MoneyAcademySection';
import { SolFotresSection } from './SolFotresSection';
import { VirtualDebitCardSection } from './VirtualDebitCardSection';
import {
  BUSINESS_IDEA_LOGO,
  DEFAULT_MARKET_BULLETIN,
  formatGoud,
  getLoanEvaluationUnlockInfo,
  INSURANCE_LOGO,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  SUPPORT_GMAIL,
  TOURNAMENT_IMAGE,
  TOURNAMENT_LOGO,
  type AppTab,
  type AuthorizedAgent,
  type BlacklistEntry,
  type BlockedSavingsReservation,
  type DebitCardRecord,
  type DebitCardTransaction,
  type DigitalReceipt,
  type GroupPost,
  type KanneSabotay,
  type LoanApplication,
  type LoyaltyOperation,
  type LoyaltyProfile,
  type MarketBulletin,
  type ServiceKey,
  type SolMembership,
  type SolSeatLock,
} from '../types/fotres';

interface ServicesViewProps {
  activeService: ServiceKey;
  onSelectService: (service: ServiceKey) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenBusinessIdea: () => void;
  onOpenTournament: () => void;
  onOpenInsurance: () => void;
  onOpenAssistant: (prompt?: string) => void;
  onOpenAgentSupport: (topic?: string) => void;
  onStartEvaluationTest?: (app?: LoanApplication | null) => void;
  tournamentCount: number;
  tournamentCapacity: number;
  groupPosts: GroupPost[];
  loanApplications?: LoanApplication[];
  loyaltyProfiles: LoyaltyProfile[];
  loyaltyOperations: LoyaltyOperation[];
  blockedSavings: BlockedSavingsReservation[];
  kanneList?: KanneSabotay[];
  digitalReceipts?: DigitalReceipt[];
  debitCard?: DebitCardRecord | null;
  debitTransactions?: DebitCardTransaction[];
  marketBulletin?: MarketBulletin;
  solMemberships?: SolMembership[];
  solSeatLocks?: SolSeatLock[];
  activeBlacklistEntries?: BlacklistEntry[];
  authorizedAgents?: AuthorizedAgent[];
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  activeService,
  onSelectService,
  onNavigateTab,
  onOpenBusinessIdea,
  onOpenTournament,
  onOpenInsurance,
  onOpenAssistant,
  onOpenAgentSupport,
  onStartEvaluationTest,
  tournamentCount,
  tournamentCapacity,
  groupPosts,
  loanApplications = [],
  loyaltyProfiles,
  loyaltyOperations,
  blockedSavings,
  kanneList = [],
  digitalReceipts = [],
  debitCard = null,
  debitTransactions = [],
  marketBulletin = DEFAULT_MARKET_BULLETIN,
  solMemberships = [],
  solSeatLocks = [],
  activeBlacklistEntries = [],
  authorizedAgents = [],
}) => {
  const { user } = useAuth();
  const myLoyaltyOps = user ? loyaltyOperations.filter((op) => op.userId === user.uid) : [];
  const myBlockedSavings = user ? blockedSavings.filter((b) => b.userId === user.uid) : [];
  const myKanneList = user ? kanneList.filter((k) => k.userId === user.uid) : [];
  const myKanneReceipts = user ? digitalReceipts.filter((r) => r.userId === user.uid) : [];
  const myDebitTransactions = user
    ? debitTransactions.filter((t) => t.userId === user.uid)
    : [];
  const myPendingApp = user
    ? loanApplications.find((a) => a.userId === user.uid && a.status === 'Ankou') || null
    : null;
  const myEvalUnlock = myPendingApp ? getLoanEvaluationUnlockInfo(myPendingApp) : null;

  const remainingSeats = Math.max(0, tournamentCapacity - tournamentCount);
  const pctFull = Math.min(100, Math.round((tournamentCount / tournamentCapacity) * 100));

  const serviceButtons: Array<{
    key: ServiceKey;
    label: string;
    sublabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'pre_biznis',
      label: 'Prè Biznis Fleksib',
      sublabel: '5,000 G – 50M G · 30%',
      icon: Calculator,
    },
    {
      key: 'sol_fotres',
      label: 'Sòl Fòtres',
      sublabel: 'Gratis Antre · 15 Plas',
      icon: Users,
    },
    {
      key: 'ide_biznis',
      label: 'Ide Biznis',
      sublabel: 'Finansman Nouvo',
      icon: Lightbulb,
    },
    {
      key: 'kanne_sabotay',
      label: 'Ti Kanè Sabotay',
      sublabel: 'Dire Lib (30–180+ Jou)',
      icon: BookOpen,
    },
    {
      key: 'kat_debi',
      label: 'Kat Debi & QR',
      sublabel: 'PIN 4 Chif · Boutik/Biwo',
      icon: CreditCard,
    },
    {
      key: 'epay_bloke',
      label: 'Epay Bloke',
      sublabel: '1 – 12 Mwa · 10%/Ane',
      icon: PiggyBank,
    },
    {
      key: 'fidelite',
      label: 'Fidelite 30 Pwen',
      sublabel: 'Prim 5,000 Goud',
      icon: Award,
    },
    {
      key: 'tournoi',
      label: 'Tournoi du Savoir',
      sublabel: `500 G · ${remainingSeats} plas`,
      icon: Trophy,
    },
    {
      key: 'asirans',
      label: 'Asirans Ti Machann',
      sublabel: 'Fon Solidarite',
      icon: Shield,
    },
    {
      key: 'akademi',
      label: 'Akademi Lajan',
      sublabel: '4 Modil · Kalkilatris',
      icon: GraduationCap,
    },
    {
      key: 'tablo_mache',
      label: 'Tablo Mache',
      sublabel: 'To Dola · Konsèy Bòs',
      icon: TrendingUp,
    },
    {
      key: 'biwo_sipo',
      label: 'Biwo, Ajan & Kontak',
      sublabel: 'Delmas 24 & Solino',
      icon: Building2,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Separated Service Buttons */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#137A4B]">
                Espas Tout Sèvis Fòtres Mikro Kredi S.A.
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
                Peze Chak Bouton Pou Wè Sèvis Ou Vle a Apa
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Chak sèvis separe apa. Chwazi bouton sèvis la anba a pou w wè tout enfòmasyon ak
                aksyon pa l sèlman.
              </p>
            </div>
          </div>
        </div>

        {/* Dedicated Clickable Button for Every Service */}
        <div
          role="tablist"
          aria-label="Bouton Tout Sèvis Fòtres Yo"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5"
        >
          {serviceButtons.map((item) => {
            const Icon = item.icon;
            const active = activeService === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectService(item.key)}
                className={`p-2.5 sm:p-3.5 rounded-2xl border text-left transition-all flex items-start gap-2 sm:gap-3 ${
                  active
                    ? 'bg-[#0B2241] text-white border-[#0B2241] shadow-md'
                    : 'bg-slate-50 hover:bg-white text-[#0B2241] border-slate-200 hover:border-[#0B2241]/40'
                }`}
              >
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/15 text-[#FACC15]' : 'bg-white text-[#0B2241] border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] sm:text-sm font-extrabold leading-snug break-words">
                    {item.label}
                  </p>
                  <p
                    className={`text-[10.5px] sm:text-[11px] mt-0.5 leading-tight break-words tabular-nums ${
                      active ? 'text-[#FACC15] font-bold' : 'text-slate-500 font-medium'
                    }`}
                  >
                    {item.sublabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Isolated Active Service View */}
      {activeService === 'pre_biznis' && (
        <section
          aria-label="Plan Prè Biznis 30% Fiks"
          className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
                  Sèvis 01 · Finansman Biznis
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
                  Plan Prè Biznis 30% Fiks
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('demand')}
              className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Fè Demand Prè (157.50 G)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            Chwazi montan ou vle prete a libman : soti{' '}
            <strong>5,000 Goud rive 50,000,000 Goud</strong> (1,000 – 10,000,000 Dola Ayisyen) ak to
            enterè <strong>30% fiks</strong>, plis 2% kontribisyon asirans solidarite pou Kès
            Asirans Ti Machann.
          </p>

          <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <p className="font-extrabold text-[#0B2241] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                <span>Frè Enskripsyon &amp; Asirans 5%</span>
              </p>
              <p className="text-xs text-slate-600">
                150 Goud + 7.50 Goud = <strong>157.50 Goud</strong> via MonCash (+509 4448-4688)
                oswa Natcash (+509 4034-2846), oubyen kach nan Biwo Solino / Delmas 24.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <p className="font-extrabold text-[#0B2241] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                <span>Tès Evalyasyon Pratik (20 Kesyon · 2 Minit · 18/20 - 90%)</span>
              </p>
              <p className="text-xs text-slate-600">
                Touswit apre w soumèt demann 157.50 Goud la, ou gen <strong>48 èdtan</strong> pou w
                pase tès otomatik 20 kesyon an (2 minit pa kesyon / 40 minit total, nòt minimòm
                18/20 - 90%). Si w pase, dosye w la ale dirèkteman nan Sipèvizyon Anketè Teren an; si w
                echwe, demand lan anile epi kont lan bloke 15 jou.
              </p>
            </div>
          </div>

          {onStartEvaluationTest && (
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                myPendingApp && myEvalUnlock?.isUnlocked
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-blue-50 border-blue-200 text-blue-950'
              }`}
            >
              <div className="space-y-0.5">
                <p className="font-extrabold text-[#0B2241]">
                  {myPendingApp
                    ? `📝 Tès Evalyasyon Kredi Pare pou Dosye ${myPendingApp.id}`
                    : '📝 Espas Tès Evalyasyon Kredi (Antre pou w Pratik oswa Passe Tès Ou)'}
                </p>
                <p className="text-[11px]">
                  {myPendingApp
                    ? 'Peze bouton an pou w reponn 20 kesyon o aza (2 minit pa kesyon, 40 minit total, nòt 18/20 - 90%).'
                    : 'Ou ka antre nan espas tès la kounye a nan mòd pratik pou w wè kesyon yo, oswa fè demand prè w anvan pou w pase tès ofisyèl la.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartEvaluationTest(myPendingApp)}
                className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold whitespace-nowrap shrink-0"
              >
                {myPendingApp ? '📝 Pase Tès Evalyasyon an' : '📝 Antre nan Espas Tès la'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab('demand')}
              className="flex-1 min-w-[200px] h-12 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white font-extrabold text-sm flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Ranpli Fòmilè Demand Prè a</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('kalkil')}
              className="flex-1 min-w-[180px] h-12 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B2241] font-extrabold text-sm flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Calculator className="w-4 h-4" />
              <span>Ouvri Kalkilatris 30% la</span>
            </button>
          </div>
        </section>
      )}

      {activeService === 'ide_biznis' && (
        <section
          aria-label="Ide Biznis (Finansman Nouvo)"
          className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs"
        >
          <div className="grid md:grid-cols-12 items-center">
            <div className="md:col-span-5 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-100 p-6 flex items-center justify-center">
              <img
                src={BUSINESS_IDEA_LOGO}
                alt="Logo Ofisyèl Ide Biznis Fòtres Mikro Kredi"
                loading="lazy"
                decoding="async"
                className="max-h-52 w-full object-contain"
              />
            </div>
            <div className="md:col-span-7 p-6 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
                  Sèvis 02 · Finansman Nouvo Pwojè
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] mt-0.5">
                  Ide Biznis (Finansman Nouvo)
                </h2>
                <p className="text-xs font-bold text-[#137A4B] mt-1">
                  Ide w gen valè, nou ede w fè li reyalite !
                </p>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ou gen yon bon ide komès oswa atizana nan tèt ou men ou bezwen kapital pou w
                demarre? Soumèt pwojè w la dirèkteman sou sit la oswa nan biwo nou yo Delmas 24 /
                Solino.
              </p>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                  <span>Anketè teren vizite lokal la nan 15 jou</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
                  <span>Frè etid dosye 157.50 Goud (150 G + 5% Asirans Ti Machann)</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={onOpenBusinessIdea}
                className="w-full h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Lightbulb className="w-4 h-4" />
                <span>Soumèt Pwojè Ide Biznis Mwen</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {activeService === 'sol_fotres' && (
        <SolFotresSection
          mode="client"
          solMemberships={solMemberships}
          solSeatLocks={solSeatLocks}
          activeBlacklistEntries={activeBlacklistEntries}
          loanApplications={loanApplications}
          authorizedAgents={authorizedAgents}
        />
      )}

      {activeService === 'kanne_sabotay' && (
        <KanneSabotaySection kanneList={myKanneList} kanneReceipts={myKanneReceipts} />
      )}

      {activeService === 'kat_debi' && (
        <VirtualDebitCardSection
          kanneList={myKanneList}
          debitCard={debitCard}
          debitTransactions={myDebitTransactions}
        />
      )}

      {activeService === 'epay_bloke' && (
        <BlockedSavingsSection
          myReservations={myBlockedSavings}
          authorizedAgents={authorizedAgents}
        />
      )}

      {activeService === 'fidelite' && (
        <LoyaltySection loyaltyProfiles={loyaltyProfiles} myOperations={myLoyaltyOps} />
      )}

      {activeService === 'tournoi' && (
        <section
          aria-label="Tournoi du Savoir Fòtres"
          className="bg-gradient-to-br from-[#0B2241] to-[#13325b] text-white rounded-3xl border border-slate-800 overflow-hidden shadow-md"
        >
          <div className="grid md:grid-cols-12">
            <div className="md:col-span-5 relative min-h-[220px]">
              <img
                src={TOURNAMENT_IMAGE}
                alt="Tournoi du Savoir Fòtres"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B2241] via-transparent to-transparent" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#FACC15] text-[#0B2241] text-[11px] font-extrabold">
                  03. Konkou 500 Goud
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold tabular-nums">
                  {remainingSeats} / {tournamentCapacity} plas disponib
                </span>
              </div>
            </div>

            <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <div className="flex items-center gap-3">
                  <img
                    src={TOURNAMENT_LOGO}
                    alt="Logo Ofisyèl Tournoi du Savoir"
                    loading="lazy"
                    decoding="async"
                    className="h-13 w-13 rounded-2xl bg-white p-1 object-contain border border-white/20 shrink-0"
                  />
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold leading-snug">
                      Tournoi du Savoir Fòtres
                    </h2>
                    <p className="text-xs text-[#FACC15] font-bold">
                      Plas yo limite a {tournamentCapacity} plas · Jèn 12 – 20 an
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-200 leading-relaxed">
                  Konkou konesans 1 kont 1 pou jèn <strong>12 – 20 an</strong>. 4 gwo pri : 1ye
                  Laptop tou nèf, 2yèm iPhone 16 tou nèf, 3yèm Smart TV, ak 4yèm{' '}
                  {formatGoud(5000)} Goud kado ! Lè w fini konpetisyon an nèt ou jwenn +1 Pwen
                  Fidelite tou.
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-300">
                      {tournamentCount === 0
                        ? `0 / ${tournamentCapacity} · Poko gen okenn moun ki enskri`
                        : `Kapasite Limit: ${tournamentCount} / ${tournamentCapacity} enskri`}
                    </span>
                    <span className="text-[#FACC15] tabular-nums">{pctFull}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#FACC15] rounded-full transition-all"
                      style={{ width: `${pctFull}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={remainingSeats <= 0}
                onClick={onOpenTournament}
                className="w-full h-12 rounded-2xl bg-[#FACC15] hover:bg-[#eab308] disabled:bg-slate-600 text-[#0B2241] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                <span>
                  {remainingSeats > 0
                    ? 'Enskri nan Tournoi (500 Goud)'
                    : 'Konkou a Konplè (0 Plas)'}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {activeService === 'asirans' && (
        <section
          aria-label="Sèvis Asirans ak Pwoteksyon Ti Machann"
          className="bg-white rounded-3xl border-2 border-emerald-200 p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="bg-white rounded-2xl border border-slate-200 p-2 shadow-xs shrink-0">
                <img
                  src={INSURANCE_LOGO}
                  alt="Logo Fòtres Asirans ak Projè Ti Machann"
                  loading="lazy"
                  decoding="async"
                  className="h-13 w-auto object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
                  Sèvis 04 · Fon Solidarite Ti Machann
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
                  Sèvis Asirans ak Pwoteksyon Ti Machann
                </h2>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            Pwoteksyon kont enprevi (lanmò nan fanmi, vòl nan biznis, maladi grav, oswa lekòl
            timoun). Sa pa yon kanè epay — se yon fon solidarite pou sipòte manm Fòtres yo lè yon
            gwo enprevi frape.
          </p>

          <ul className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700">
            <li className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
              <span>5% nan enskripsyon (157.50 G) + 2% sou chak vèsman</span>
            </li>
            <li className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0" />
              <span>Sipèvizyon anketè teren + poz prè oswa èd nan biwo</span>
            </li>
          </ul>

          <button
            type="button"
            onClick={onOpenInsurance}
            className="w-full h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Shield className="w-4 h-4" />
            <span>Louvri Espas Asirans &amp; Pwoteksyon</span>
          </button>
        </section>
      )}

      {activeService === 'akademi' && (
        <MoneyAcademySection
          onOpenAsirans={() => onSelectService('asirans')}
          onNavigateDemand={() => onNavigateTab('demand')}
        />
      )}

      {activeService === 'tablo_mache' && (
        <MarketBulletinSection
          bulletin={marketBulletin}
          onOpenAcademy={() => onSelectService('akademi')}
          onNavigateDemand={() => onNavigateTab('demand')}
        />
      )}

      {activeService === 'biwo_sipo' && (
        <section aria-label="Biwo Sikisal, Ajan ak Asistan Fòtres" className="grid lg:grid-cols-12 gap-5 text-left">
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#0B2241]/5 text-[#0B2241] flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0B2241]">Biwo Sikisal Nou Yo</h2>
                <p className="text-xs text-slate-500">Ranbousman prè &amp; akèy kliyan</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="text-xs font-extrabold text-[#0B2241]">Sikisal #1 — Delmas 24</p>
                <p className="text-xs text-slate-600">Ri Sen Lwi #14, toupre kafou Delmas 24</p>
                <p className="text-xs font-bold text-[#137A4B] flex items-center gap-1.5 pt-1 tabular-nums">
                  <Phone className="w-3.5 h-3.5" />
                  <span>MonCash &amp; Biwo: {MONCASH_NUMBER}</span>
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="text-xs font-extrabold text-[#0B2241]">Sikisal #2 — Solino</p>
                <p className="text-xs text-slate-600">Kafou prensipal toupre mache a, Solino</p>
                <p className="text-xs font-bold text-[#137A4B] flex items-center gap-1.5 pt-1 tabular-nums">
                  <Phone className="w-3.5 h-3.5" />
                  <span>Natcash &amp; Biwo: {NATCASH_NUMBER}</span>
                </p>
              </div>

              <a
                href={`mailto:${SUPPORT_GMAIL}?subject=${encodeURIComponent('Mesaj Kliyan - Fòtres Mikro Kredi')}`}
                className="block p-3.5 rounded-2xl bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200 space-y-0.5 transition-colors"
              >
                <p className="text-[11px] font-extrabold text-[#0B2241] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-red-600" />
                  <span>Imèl Ofisyèl Kliyan (Gmail)</span>
                </p>
                <p className="text-xs font-bold text-[#0B2241] break-all">{SUPPORT_GMAIL}</p>
              </a>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#C9931B]" />
              <span>Lendi – Samdi: 8:00 AM – 4:00 PM · Asistan Fòtres disponib 24/7</span>
            </div>
          </div>

          <div className="lg:col-span-3 bg-gradient-to-b from-[#0B2241] to-[#132f57] text-white rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 text-[#FACC15] flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold leading-snug">Pale ak yon Ajan &amp; Asistan Fòtres</h2>
              <p className="text-xs text-slate-200 leading-relaxed">
                Kontakte yon ajan Fòtres dirèkteman (Telefòn, WhatsApp, Gmail oswa Mesaj sou sit la)
                oubyen voye yon foto epi poze Asistan Fòtres la nenpòt kesyon 24/7.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onOpenAgentSupport('Lòt Kesyon pou Ajan')}
                className="w-full h-11 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 text-[#FACC15]" />
                <span>Pale ak yon Ajan Dirèk</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="w-full h-10 rounded-xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] font-extrabold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Pale ak Asistan Fòtres</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#137A4B] flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[#0B2241]">Gwoup Enfòmasyon</h2>
                    <p className="text-[11px] text-slate-500">Anons ofisyèl &amp; Piblisite</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('gwoup')}
                  className="text-xs font-bold text-[#137A4B] hover:underline whitespace-nowrap"
                >
                  Wè tout
                </button>
              </div>

              <div className="space-y-2.5">
                {groupPosts.length === 0 ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <p className="font-bold text-[#0B2241]">Byenveni nan Gwoup Fòtres Mikro Kredi</p>
                    <p className="mt-1">
                      Tout anons ofisyèl sou prè 30% fiks ak Tournoi du Savoir ap parèt isit la an
                      tan reyèl.
                    </p>
                  </div>
                ) : (
                  groupPosts.slice(0, 2).map((post) => (
                    <div
                      key={post.id}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                        <span className={post.isSponsored ? 'text-[#C9931B]' : 'text-[#137A4B]'}>
                          {post.category}
                        </span>
                        <span className="text-slate-400">{post.duration}</span>
                      </div>
                      <p className="text-xs font-bold text-[#0B2241] break-words">{post.title}</p>
                      <p className="text-xs text-slate-600 leading-relaxed break-words">{post.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('gwoup')}
              className="w-full h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0B2241] font-bold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>Louvri Gwoup Enfòmasyon an</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
