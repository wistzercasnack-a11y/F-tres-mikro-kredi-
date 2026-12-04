import React, { Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  Film,
  GraduationCap,
  Headphones,
  MapPin,
  PiggyBank,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { ChristmasBanner } from './ChristmasBanner';
import { FaqSection } from './FaqSection';
import { FotresVerticalVideoSection } from './FotresVerticalVideoSection';
import { JenYoAnvanSection } from './JenYoAnvanSection';
import { MarketBulletinSection } from './MarketBulletinSection';
import { TestimonialsSection } from './TestimonialsSection';

const MoneyAcademySection = lazyWithRetry(
  () =>
    import('./MoneyAcademySection').then((m) => ({
      default: m.MoneyAcademySection,
    })),
  'MoneyAcademySection'
);
import {
  DEFAULT_MARKET_BULLETIN,
  DEFAULT_TESTIMONIALS_CONFIG,
  EMPTY_CAISSES_COUNTERS,
  EMPTY_GAME_STATS,
  EMPTY_JACKPOT_STATE,
  FINANCIAL_EDUCATION_VIDEO_URL,
  formatGoud,
  formatGoudDecimal,
  OFFICIAL_POSTERS,
  SHOWCASE_BUSINESSES,
  ZONES,
  type AppTab,
  type CaissesCounters,
  type GameGiftClaim,
  type GameStats,
  type JackpotState,
  type JackpotWinnerRecord,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoyaltyOperation,
  type MarketBulletin,
  type RegisteredGamePlay,
  type ServiceKey,
  type ShowcaseSlide,
  type TestimonialsConfig,
} from '../types/fotres';

interface HomeViewProps {
  selectedZone: string;
  onSelectZone: (zone: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenService: (service: ServiceKey) => void;
  onOpenAgentSupport: (topic?: string) => void;
  onOpenAssistant: (prompt?: string) => void;
  onPrefillLoan: (amount: number, months: number) => void;
  tournamentCount: number;
  tournamentCapacity: number;
  jenYoAnvanCount?: number;
  ownJenYoAnvanEntry?: JenYoAnvanEntry | null;
  kanneList?: KanneSabotay[];
  christmasBannerEnabled?: boolean;
  marketBulletin?: MarketBulletin;
  testimonialsConfig?: TestimonialsConfig;
  caissesCounters?: CaissesCounters;
  gameStats?: GameStats;
  jackpotState?: JackpotState;
  jackpotWinners?: JackpotWinnerRecord[];
  loanApplications?: LoanApplication[];
  loyaltyOperations?: LoyaltyOperation[];
  loanPayments?: LoanPayment[];
  playedRecords?: RegisteredGamePlay[];
  giftClaims?: GameGiftClaim[];
}

export const HomeView: React.FC<HomeViewProps> = ({
  selectedZone,
  onSelectZone,
  onNavigateTab,
  onOpenService,
  onOpenAgentSupport,
  onOpenAssistant,
  onPrefillLoan,
  tournamentCount,
  tournamentCapacity,
  jenYoAnvanCount = 0,
  ownJenYoAnvanEntry = null,
  kanneList = [],
  christmasBannerEnabled = true,
  marketBulletin = DEFAULT_MARKET_BULLETIN,
  testimonialsConfig = DEFAULT_TESTIMONIALS_CONFIG,
  caissesCounters: _caissesCounters = EMPTY_CAISSES_COUNTERS,
  gameStats: _gameStats = EMPTY_GAME_STATS,
  jackpotState = EMPTY_JACKPOT_STATE,
  jackpotWinners = [],
  loanApplications: _loanApplications = [],
  loyaltyOperations: _loyaltyOperations = [],
  loanPayments: _loanPayments = [],
  playedRecords: _playedRecords = [],
  giftClaims: _giftClaims = [],
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [activePoster, setActivePoster] = useState<ShowcaseSlide | null>(null);
  const [activeHomeModal, setActiveHomeModal] = useState<'espas_jwet' | 'akademi' | null>(null);
  const [jackpotCardOpen, setJackpotCardOpen] = useState(false);

  const carouselSlides = SHOWCASE_BUSINESSES;
  const activeSlide = carouselSlides[slideIndex] || carouselSlides[0];
  const solinoBranchSlides = SHOWCASE_BUSINESSES.filter((item) => item.id.startsWith('solino_'));

  useEffect(() => {
    if (carouselSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        setSlideIndex((prev) => (prev + 1) % carouselSlides.length);
      }
    }, 5500);
    return () => window.clearInterval(timer);
  }, [carouselSlides.length]);

  const handleShare = async () => {
    const shareData = {
      title: 'Fòtres Mikro Kredi S.A.',
      text: 'Dekouvri Fòtres Mikro Kredi S.A. — Prè biznis 30% fiks an Ayiti (Delmas 24 & Solino), Ide Biznis, Epay Bloke, ak Tournoi du Savoir 500 Goud.',
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
        setShareToast('Lyen Fòtres Mikro Kredi a kopye!');
        window.setTimeout(() => setShareToast(null), 3200);
      }
    } catch {
      // Cancelled share or clipboard fallback
    }
  };

  const remainingSeats = Math.max(0, tournamentCapacity - tournamentCount);

  const compactCoreServices: Array<{
    id: string;
    title: string;
    desc: string;
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
    actionLabel: string;
    onClick: () => void;
  }> = [
    {
      id: 'core_pre',
      title: 'Demand Prè Rapid (30%)',
      desc: '5,000 – 50M G ak to 30% fiks. Enskripsyon 157.50 G + Tès 20 kesyon.',
      badge: '157.50 G',
      icon: FileText,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onNavigateTab('demand'),
    },
    {
      id: 'core_sol',
      title: 'Sòl Fòtres',
      desc: 'Gratis pou antre (100G a 1,000G/jou). 15 plas, touche chak 8 jou.',
      badge: 'Gratis Antre',
      icon: Users,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onOpenService('sol_fotres'),
    },
    {
      id: 'core_epay',
      title: 'Epay Bloke 6 Mwa',
      desc: 'Sere kòb ou nan biwo a (1–12 mwa) ak 10% enterè anyèl garanti.',
      badge: '10% / Ane',
      icon: PiggyBank,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onOpenService('epay_bloke'),
    },
    {
      id: 'core_asirans',
      title: 'Sèvis Asirans',
      desc: 'Pwoteksyon solidarite pou ti machann lè gen malè, vòl oswa lekòl.',
      badge: 'Solidarite',
      icon: Shield,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onOpenService('asirans'),
    },
    {
      id: 'core_kat',
      title: 'Kat Debi Fòtres',
      desc: 'Kat & Kòd QR aktive ak depo 500 G, retrè biwo & boutik patnè.',
      badge: 'Depo 500 G',
      icon: CreditCard,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onOpenService('kat_debi'),
    },
    {
      id: 'core_konvetise',
      title: 'Konvètisè Rapid',
      desc: 'Kalkile vèsman 30% fiks an Goud ak Dola Ayisyen (1 dola = 5 G).',
      badge: 'To 30% Fiks',
      icon: Calculator,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onNavigateTab('kalkil'),
    },
    {
      id: 'core_suivi',
      title: 'Suivi Etap Kliyan',
      desc: 'Gade estati demand prè w, tès 20 kesyon, resi ak balans bous ou.',
      badge: 'Kont Pèsonèl',
      icon: Wallet,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onNavigateTab('bous'),
    },
    {
      id: 'core_espas_jwet',
      title: 'Sistèm Jackpot Fòtres',
      desc: '3 Nivo (MAX 10,000 G, SILVER 5,000 G, BRONZE 2,000 G) pou kliyan ki aktif yo.',
      badge: '3 Nivo',
      icon: Trophy,
      actionLabel: 'Ouvri / Wè Fonksyònman',
      onClick: () => setActiveHomeModal('espas_jwet'),
    },
    {
      id: 'core_akademi',
      title: 'Akademi Jesyon Lajan & Kredi',
      desc: 'Modil 1 a 4, Similatè 3 Bwat, Quiz Bezwen vs Anvi & Kalkilatris.',
      badge: '4 Modil',
      icon: GraduationCap,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => setActiveHomeModal('akademi'),
    },
    {
      id: 'core_tournoi',
      title: 'Tournoi du Savoir',
      desc: 'Konkou konesans 1 kont 1 pou jèn 12–20 an (Laptop, iPhone, Smart TV).',
      badge: `${remainingSeats}/${tournamentCapacity} plas`,
      icon: Trophy,
      actionLabel: 'Ouvri / Wè Detay',
      onClick: () => onOpenService('tournoi'),
    },
  ];

  return (
    <div className="space-y-8 text-left">
      {/* December Christmas Decorations (controlled by Direction Administration) */}
      {christmasBannerEnabled && (
        <ChristmasBanner
          onStartChristmasSavings={() => onOpenService('kanne_sabotay')}
        />
      )}

      {/* Compact Dark-Green / White / Gold Grid of All 10 Core Fòtres Services */}
      <section aria-label="Tout Sèvis Fòtres Mikro Kredi" className="space-y-4 text-left">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-left">
          <div className="text-left">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#137A4B]">
              Sèvis Ofisyèl Fòtres Mikro Kredi · Aksè Rapid
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Tout Sèvis Nou Yo (Chwazi Sèvis Ou Bezwen an)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('sevis')}
            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white border border-[#D4AF37]/80 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Wè Tout 12 Sèvis Yo</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {compactCoreServices.map((srv) => {
            const Icon = srv.icon;
            return (
              <div
                key={srv.id}
                className="bg-white rounded-2xl border-2 border-[#137A4B]/25 hover:border-[#137A4B] p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3 text-left"
              >
                <div className="space-y-2 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[#137A4B] text-[#FACC15] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 border border-[#D4AF37]/70 text-[#0B2241] text-[11px] font-extrabold tabular-nums whitespace-nowrap">
                      {srv.badge}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241] leading-snug text-left">
                    {srv.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed text-left">
                    {srv.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={srv.onClick}
                  className="w-full h-9 px-3 rounded-xl bg-[#137A4B] hover:bg-[#065F46] text-white text-xs font-extrabold flex items-center justify-between gap-1.5 transition-colors cursor-pointer"
                >
                  <span>{srv.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Collapsible-by-Default Sistèm Jackpot Fòtres (3 Nivo) Card */}
        <div className="rounded-2xl border-2 border-[#D4AF37]/70 bg-white p-4 sm:p-5 shadow-xs space-y-4 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
            <div className="flex items-start sm:items-center gap-3 text-left">
              <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 text-left">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-[#0B2241]">
                    Sistèm Jackpot Fòtres (3 Nivo)
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-[#137A4B]/30 text-[#137A4B] text-[11px] font-extrabold tabular-nums">
                    Kagnot Aktyèl Jackpot la : {formatGoudDecimal(jackpotState.cyclePoolGoud)} Goud
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  JACKPOT MAX (10,000 G), JACKPOT SILVER (5,000 G) ak JACKPOT BRONZE (2,000 G) pou kliyan aktif nou yo.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setJackpotCardOpen((prev) => !prev)}
              className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              {jackpotCardOpen ? (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>Fèmen</span>
                </>
              ) : (
                <>
                  <span>Ouvri / Wè Fonksyònman</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>

          {jackpotCardOpen && (
            <div className="space-y-4 pt-2 border-t border-slate-100 text-left">
              <div className="grid sm:grid-cols-3 gap-3 text-left">
                <div className="p-4 rounded-2xl bg-[#0B2241] text-white border border-[#FACC15]/50 space-y-1 text-left">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                    Nivo 1 · Gran Pri
                  </p>
                  <p className="text-base font-extrabold">JACKPOT MAX</p>
                  <p className="text-xl font-extrabold text-[#FACC15] tabular-nums">
                    {formatGoud(10000)} Goud
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#137A4B] text-white border border-emerald-300/40 space-y-1 text-left">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                    Nivo 2 · Dezyèm Pri
                  </p>
                  <p className="text-base font-extrabold">JACKPOT SILVER</p>
                  <p className="text-xl font-extrabold text-white tabular-nums">
                    {formatGoud(5000)} Goud
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50 text-[#0B2241] border border-[#D4AF37]/70 space-y-1 text-left">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B45309]">
                    Nivo 3 · Twazyèm Pri
                  </p>
                  <p className="text-base font-extrabold">JACKPOT BRONZE</p>
                  <p className="text-xl font-extrabold text-[#0B2241] tabular-nums">
                    {formatGoud(2000)} Goud
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed text-left">
                Tout kliyan ki aktive sèvis Fòtres Mikro Kredi yo (enskritsyon prè, Sòl Fòtres, oswa peman regilye) patisipe otomatikman nan tiraj 3 Nivo Jackpot Fòtres la. Kagnot la ap monte an dirèk sou sit la epi lè tiraj la fèt, 3 ganyan yo parèt touswit pou Administrasyon an peye yo.
              </div>

              {jackpotWinners.length > 0 && (
                <div className="space-y-2 text-left">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
                    Dènye Ganyan Jackpot Fòtres Yo ({jackpotWinners.length})
                  </p>
                  <div className="grid sm:grid-cols-3 gap-2.5 text-left">
                    {jackpotWinners.slice(0, 6).map((w) => (
                      <div
                        key={w.id}
                        className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-[#0B2241]">
                            JACKPOT {w.tier}
                          </span>
                          <span className="font-extrabold text-[#137A4B] tabular-nums">
                            {formatGoud(w.prizeGoud)} G
                          </span>
                        </div>
                        <p className="font-bold text-slate-800">{w.clientCode || w.fullName}</p>
                        <p className="text-[11px] text-slate-500">
                          {w.payoutStatus} · {w.drawnAtLabel}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* JÈN YO ANVAN Special Youth Program */}
      <JenYoAnvanSection
        registeredCount={jenYoAnvanCount}
        ownEntry={ownJenYoAnvanEntry}
        kanneList={kanneList}
        onOpenKanneService={() => onOpenService('kanne_sabotay')}
      />

      {/* Hero Section & Brand Carousel Positioned BELOW All Fòtres Services */}
      <section className="grid lg:grid-cols-12 gap-7 items-center text-left">
        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="space-y-3 text-left">
            <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed text-left">
              <strong className="text-[#0B2241]">Enstitisyon Mikwokredi Ofisyèl</strong> · Delmas 24,
              Delmas 30 &amp; Solino ·{' '}
              <span className="text-[#137A4B] font-bold">To 30% Fiks</span>
            </p>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2241] leading-tight tracking-tight text-left">
              Prè Rapid Pou Biznis Ou Nan Delmas, Solino, Pétion-Ville Ak Tout Zòn Yo
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl text-left">
              Prè Biznis Fleksib nou an soti{' '}
              <strong className="text-[#0B2241]">5,000 Goud rive 50,000,000 Goud</strong> (1,000 rive
              10,000,000 Dola Ayisyen) avèk yon to enterè{' '}
              <strong className="text-[#0B2241]">30% fiks</strong> ki divize pa kantite mwa ou
              chwazi a. Frè enskripsyon an se{' '}
              <strong className="text-[#0B2241]">157.50 Goud</strong> (150 G + 5% Asirans Ti
              Machann) pa *202# MonCash / Natcash, oswa kach nan biwo Solino / Delmas 24.
            </p>
          </div>

          {/* Zone Selector Buttons Grid */}
          <div className="space-y-2 text-left">
            <p className="text-xs sm:text-sm text-slate-600 font-medium text-left">
              Zòn aktif (<strong className="text-[#0B2241]">{selectedZone}</strong>):
            </p>
            <div className="flex flex-wrap gap-2">
              {ZONES.map((zone) => {
                const active = selectedZone === zone;
                return (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => onSelectZone(zone)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm transition-all border ${
                      active
                        ? 'bg-[#0B2241] text-white border-[#0B2241] font-bold shadow-xs'
                        : 'bg-white text-[#0B2241] border-slate-200 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {zone}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab('demand')}
              className="w-full h-12 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <span>Fè Demand Prè (157.50 G)</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('kalkil')}
                className="flex-1 min-w-[140px] h-11 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0B2241] font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Calculator className="w-4 h-4 shrink-0" />
                <span>Kalkile Prè Ou</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAgentSupport('Lòt Kesyon pou Ajan')}
                className="flex-1 min-w-[155px] h-11 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs"
              >
                <Headphones className="w-4 h-4 text-[#FACC15] shrink-0" />
                <span>Pale ak yon Ajan</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="h-11 px-4 rounded-xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>Asistan Fòtres</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label="Pataje Fòtres Mikro Kredi"
                className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#0B2241] font-bold text-sm flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Pataje</span>
              </button>
            </div>

            {shareToast && (
              <p className="text-xs font-semibold text-[#137A4B] flex items-center gap-1.5 text-left">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{shareToast}</span>
              </p>
            )}
          </div>
        </div>

        {/* Multi-Slide Interactive Carousel */}
        <div className="lg:col-span-5">
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-lg">
            <button
              type="button"
              onClick={() => setActivePoster(activeSlide)}
              aria-label={`Gade afich la: ${activeSlide.title}`}
              className="aspect-[4/3] w-full relative overflow-hidden bg-white block cursor-pointer text-left"
            >
              <img
                src={activeSlide.image}
                alt={activeSlide.title}
                decoding="async"
                referrerPolicy="no-referrer"
                className={`w-full h-full transition-opacity duration-500 ${
                  activeSlide.aspectRatio === '3:4'
                    ? 'object-contain bg-white'
                    : 'object-cover'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent pointer-events-none" />

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#0B2241]/90 text-[#FACC15] text-xs font-bold backdrop-blur-xs">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{activeSlide.location}</span>
                </span>
                <span className="px-3 py-1 rounded-xl bg-black/65 text-white text-xs font-bold tabular-nums backdrop-blur-xs">
                  {slideIndex + 1} / {carouselSlides.length}
                </span>
              </div>

              <div className="absolute bottom-3 left-3 right-3 space-y-1 text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  {activeSlide.category}
                </p>
                <h2 className="text-base sm:text-lg font-bold text-white leading-snug drop-shadow-xs">
                  {activeSlide.title}
                </h2>
                <p className="text-xs text-slate-200 leading-relaxed">{activeSlide.description}</p>
                <p className="text-xs font-bold text-[#FACC15] pt-0.5">{activeSlide.typicalLoan}</p>
              </div>
            </button>

            <div className="bg-[#081931] px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setSlideIndex((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length)
                }
                aria-label="Imaj anvan"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {carouselSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Glise ${idx + 1}: ${s.title}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIndex ? 'w-5 bg-[#FACC15]' : 'w-2 bg-white/30 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % carouselSlides.length)}
                aria-label="Pwochen imaj"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Videyo Prezantasyon Vètikal 9:16 */}
      <FotresVerticalVideoSection
        onNavigateTab={onNavigateTab}
        onOpenService={onOpenService}
      />

      {/* Tablo Mache Jounalye (To Dola, Tandans & Konsèy Bòs la) */}
      <MarketBulletinSection
        bulletin={marketBulletin}
        onOpenAcademy={() => setActiveHomeModal('akademi')}
        onNavigateDemand={() => onNavigateTab('demand')}
      />

      {/* Afich Ofisyèl Fòtres Mikro Kredi (11 Afich Sèvis & Kominote) */}
      <section aria-label="Afich Ofisyèl Fòtres Mikro Kredi" className="space-y-4 cv-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#C9931B]">
              Kanpay &amp; Sèvis Ofisyèl Fòtres Mikro Kredi
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Afich Ofisyèl Fòtres Mikro Kredi Yo ({OFFICIAL_POSTERS.length} Afich)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Peze nenpòt afich pou gade l an gwo fòma
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {OFFICIAL_POSTERS.map((poster) => (
            <article
              key={poster.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
            >
              <button
                type="button"
                onClick={() => setActivePoster(poster)}
                aria-label={`Gade afich la: ${poster.title}`}
                className="w-full aspect-[3/4] bg-slate-50 overflow-hidden flex items-center justify-center cursor-pointer"
              >
                <img
                  src={poster.image}
                  alt={poster.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-white"
                />
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5 border-t border-slate-100">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-[#137A4B] uppercase tracking-wider">{poster.category}</span>
                    <span className="text-slate-500">{poster.location}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241] leading-snug">
                    {poster.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{poster.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#0B2241] tabular-nums break-words">
                    {poster.typicalLoan}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePoster(poster)}
                    className="text-xs font-bold text-[#137A4B] hover:text-[#0B2241] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Gade Afich</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Vidéo Edikasyon Finansyè Poukòl (Bezwen vs Anvi) */}
      <section
        aria-label="Videyo Edikasyon Finansyè Fòtres Mikro Kredi"
        className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 cv-auto"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#137A4B]">
                🎬 Ribrik Edikasyon Finansyè · Videyo Dedye
              </p>
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#0B2241]">
                Diferans Ant Yon Bezwen Ak Yon Anvi : Kisa m Dwe Bay Priyorite ?
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Gade ti videyo edikasyonèl sa a pou kont li pou w aprann kijan pou w byen jere kòb ak biznis ou.
              </p>
            </div>
          </div>

          <a
            href={`${FINANCIAL_EDUCATION_VIDEO_URL}?download=1`}
            download="Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4"
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <Download className="w-4 h-4 text-[#FACC15]" />
            <span>Telechaje Videyo a</span>
          </a>
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 flex justify-center">
            <div className="w-full max-w-[340px] rounded-2xl overflow-hidden border-2 border-[#0B2241] bg-[#F0F4FA] shadow-md">
              <video
                src={FINANCIAL_EDUCATION_VIDEO_URL}
                controls
                playsInline
                preload="none"
                onError={(e) => {
                  const el = e.currentTarget;
                  if (!el.src.includes('Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4')) {
                    el.src = '/assets/aistudio/Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4';
                  }
                }}
                className="w-full aspect-[4/5] block bg-[#F0F4FA]"
              />
            </div>
          </div>

          <div className="md:col-span-7 space-y-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
                3 Kesyon Pou w Poze Tèt Ou Anvan w Achte Yon Bagay
              </p>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span><strong>1.</strong> Èske mwen bezwen l vre (manje, kay, lasante, stok biznis) ?</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span><strong>2.</strong> Èske mwen ka peye l san pwoblèm ni dèt sipriz ?</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span><strong>3.</strong> Èske li ka tann pou m bay sa ki esansyèl la priyorite an premye ?</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-bold text-emerald-950">
                Edikasyon finansyè se plis kontwòl, mwens strès !
              </p>
              <button
                type="button"
                onClick={() => onOpenService('kanne_sabotay')}
                className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Kòmanse Ti Kanè Sabotay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Biwo Ofisyèl Fòtres Mikro Kredi nan Solino */}
      <section className="space-y-4 cv-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#137A4B]">
              Fòtres Mikro Kredi · Sikisal Solino
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Biwo &amp; Gichè Fòtres Mikro Kredi Solino ({solinoBranchSlides.length} Foto)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Zòn seleksyone: <strong className="text-[#0B2241]">{selectedZone}</strong>
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {solinoBranchSlides.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
            >
              <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="text-[#137A4B] uppercase tracking-wider">{item.category}</span>
                    <span className="text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C9931B]" />
                      {item.location}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0B2241] leading-snug">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#0B2241] tabular-nums">
                    {item.typicalLoan.split('·')[0].trim()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onPrefillLoan(25000, 5);
                      onNavigateTab('demand');
                    }}
                    className="text-xs font-bold text-[#137A4B] hover:text-[#0B2241] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Fè Demand Prè</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Sa Ti Machann Nou Yo Di (Prèv Sosyal & Temwayaj Kliyan) */}
      <TestimonialsSection config={testimonialsConfig} />

      {/* Kesyon yo Poze Souvan (FAQ) */}
      <FaqSection />

      {/* Fullscreen Poster Viewer Modal */}
      {activePoster && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActivePoster(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#137A4B] uppercase break-words">
                  {activePoster.category}
                </p>
                <h3 className="text-sm font-extrabold text-[#0B2241] break-words">
                  {activePoster.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePoster(null)}
                aria-label="Fèmen afich la"
                className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto bg-slate-100 flex items-center justify-center p-2">
              <img
                src={activePoster.image}
                alt={activePoster.title}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[66vh] object-contain rounded-xl"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-white border-t border-slate-100 text-left">
              <p className="text-xs text-slate-600 flex-1 min-w-[180px] text-left">
                {activePoster.description}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActivePoster(null);
                  onNavigateTab('demand');
                }}
                className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
              >
                <span>Fè Demand Prè</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Modal for Espas Jwèt Fòtres & Akademi Jesyon Lajan (Closed by Default) */}
      {activeHomeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-start justify-center p-2 sm:p-5 overflow-y-auto text-left"
          role="dialog"
          aria-modal="true"
          aria-label={
            activeHomeModal === 'espas_jwet'
              ? 'Espas Jwèt Fòtres'
              : 'Akademi Jesyon Lajan ak Kredi'
          }
          onClick={() => setActiveHomeModal(null)}
        >
          <div
            className="relative w-full max-w-5xl bg-slate-50 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-20 bg-[#0B2241] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0 text-left">
                <button
                  type="button"
                  onClick={() => setActiveHomeModal(null)}
                  className="h-9 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Fèmen / Retounen</span>
                </button>
                <div className="min-w-0 text-left">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15] break-words">
                    Fòtres Mikro Kredi S.A.
                  </p>
                  <h3 className="text-sm sm:text-base font-extrabold leading-snug break-words">
                    {activeHomeModal === 'espas_jwet'
                      ? 'Sistèm Jackpot Fòtres (3 Nivo)'
                      : 'Akademi Jesyon Lajan & Kredi (4 Modil)'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveHomeModal(null)}
                aria-label="Fèmen / Retounen"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-6 max-h-[82vh] overflow-y-auto text-left">
              {activeHomeModal === 'espas_jwet' ? (
                <div className="space-y-5 text-left">
                  <div className="rounded-2xl bg-[#0B2241] text-white p-5 space-y-2 text-left">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
                      Kagnot Aktyèl Jackpot la (Sik #{jackpotState.cycleNumber})
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#FACC15] tabular-nums">
                      {formatGoudDecimal(jackpotState.cyclePoolGoud)} Goud
                    </p>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      Chak operasyon pèman kliyan yo valide ap ogmante Kagnot Jackpot la otomatikman. Lè sik la ranpli, 3 ganyan diferan tire otomatikman san okenn patipri.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4 text-left">
                    <div className="p-5 rounded-2xl bg-white border-2 border-[#D4AF37] space-y-1.5 text-left">
                      <p className="text-xs font-extrabold uppercase text-[#B45309]">1ye Gran Pri</p>
                      <h4 className="text-lg font-extrabold text-[#0B2241]">JACKPOT MAX</h4>
                      <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums">
                        {formatGoud(10000)} Goud
                      </p>
                      <p className="text-xs text-slate-600">
                        Pou ganyan nimewo 1 nan sik Jackpot Fòtres la.
                      </p>
                    </div>
                    <div className="p-5 rounded-2xl bg-white border-2 border-[#137A4B] space-y-1.5 text-left">
                      <p className="text-xs font-extrabold uppercase text-[#137A4B]">2yèm Pri</p>
                      <h4 className="text-lg font-extrabold text-[#0B2241]">JACKPOT SILVER</h4>
                      <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums">
                        {formatGoud(5000)} Goud
                      </p>
                      <p className="text-xs text-slate-600">
                        Pou ganyan nimewo 2 nan sik Jackpot Fòtres la.
                      </p>
                    </div>
                    <div className="p-5 rounded-2xl bg-white border-2 border-slate-300 space-y-1.5 text-left">
                      <p className="text-xs font-extrabold uppercase text-slate-600">3yèm Pri</p>
                      <h4 className="text-lg font-extrabold text-[#0B2241]">JACKPOT BRONZE</h4>
                      <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums">
                        {formatGoud(2000)} Goud
                      </p>
                      <p className="text-xs text-slate-600">
                        Pou ganyan nimewo 3 nan sik Jackpot Fòtres la.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 text-left">
                    <h4 className="text-sm font-extrabold text-[#0B2241]">
                      Lis Ganyan Jackpot Fòtres Yo ({jackpotWinners.length})
                    </h4>
                    {jackpotWinners.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Tiraj sik #{jackpotState.cycleNumber} la ankou. Kòmanse oswa kontinye peye alè nan Fòtres Mikro Kredi pou w fè pati pwochen 3 ganyan yo!
                      </p>
                    ) : (
                      <div className="grid sm:grid-cols-3 gap-3 text-left">
                        {jackpotWinners.map((w) => (
                          <div
                            key={w.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 text-left"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-[#0B2241]">
                                JACKPOT {w.tier}
                              </span>
                              <span className="font-extrabold text-[#137A4B] tabular-nums">
                                {formatGoud(w.prizeGoud)} G
                              </span>
                            </div>
                            <p className="font-bold text-slate-800">{w.clientCode || w.fullName}</p>
                            <p className="text-[11px] text-slate-500">
                              {w.payoutStatus} · {w.drawnAtLabel}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="p-6 text-xs font-semibold text-slate-500 text-left">
                      Chajman Akademi Jesyon Lajan...
                    </div>
                  }
                >
                  <MoneyAcademySection
                    onOpenAsirans={() => {
                      setActiveHomeModal(null);
                      onOpenService('asirans');
                    }}
                    onNavigateDemand={() => {
                      setActiveHomeModal(null);
                      onNavigateTab('demand');
                    }}
                  />
                </Suspense>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

