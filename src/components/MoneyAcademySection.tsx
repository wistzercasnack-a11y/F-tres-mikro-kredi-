import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Coins,
  GraduationCap,
  Layers,
  PiggyBank,
  RotateCcw,
  Shield,
  Sparkles,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatGoud } from '../types/fotres';

interface MoneyAcademySectionProps {
  onOpenAsirans: () => void;
  onNavigateDemand?: () => void;
  defaultModule?: AcademyModuleId;
}

export type AcademyModuleId = 'lwa_pre' | 'twa_bwat' | 'bezwen_anvi' | 'enprevi_kapasite';

interface QuizQuestion {
  id: string;
  item: string;
  context: string;
  correct: 'bezwen' | 'anvi';
  explanation: string;
}

const NEED_VS_WANT_QUIZ: QuizQuestion[] = [
  {
    id: 'q1',
    item: 'Achte 2 sak diri ak 2 galon lwil pou renouvle stok boutik la',
    context: 'Kliyan yo ap mande manje debaz chak maten nan mache a.',
    correct: 'bezwen',
    explanation:
      'Se yon BEZWEN esansyèl pou biznis la: stok sa a ap woule rapid epi l ap pote kòb pou peye prè a ak fè benefis.',
  },
  {
    id: 'q2',
    item: 'Chanje telefòn ki toujou mache byen an pou achte dènye modèl ki koute 25,000 G',
    context: 'Zanmi nan katye a gen nouvo telefòn epi w anvi gen youn tou.',
    correct: 'anvi',
    explanation:
      'Se yon ANVI (pa bezwen): telefòn ou an ap fonksyone deja. Sèvi ak kòb prè oswa kapital pou telefòn mòd ap toufe biznis ou.',
  },
  {
    id: 'q3',
    item: 'Peye medikaman ak konsiltasyon lè pitit ou fè lafyèv toudenkou',
    context: 'Lasante nan fanmi an mande swen touswit.',
    correct: 'bezwen',
    explanation:
      'Lasante se yon BEZWEN fondamantal. Pou sa pa kraze kapital biznis ou, ou dwe gen rezèv nan Bwat 3 (Salè Pèsonèl) ak pwoteksyon Asirans Ti Machann.',
  },
  {
    id: 'q4',
    item: 'Pran 4,000 Goud nan kòb komès la pou achte rad ak soulye alamòd pou fèt',
    context: 'Ou gen yon vèsman prè pou w peye nan 4 jou.',
    correct: 'anvi',
    explanation:
      'Se yon ANVI ki danjere: rad fèt ka tann jiskaske benefis ou pèmèt ou peye l nan Bwat 3, san w pa janm touche kapital ni kòb ranbousman an.',
  },
  {
    id: 'q5',
    item: 'Peye ekolaj ak achte kaye pou rantre lekòl timoun yo',
    context: 'Dat lekòl la fikse epi tout paran ap prepare pitit yo.',
    correct: 'bezwen',
    explanation:
      'Lekòl timoun se yon BEZWEN reyèl. Planifye l davans ak epay oswa salè pèsonèl ou pou l pa janm pran w pa sipriz.',
  },
  {
    id: 'q6',
    item: 'Depanse nan bwason ak fèt san planifye paske w fè yon bon jounen lavant',
    context: 'Ou fèk fè yon gwo kòb jodi a nan mache a.',
    correct: 'anvi',
    explanation:
      'Se yon ANVI: lajan k ap antre a se pa tout ki benefis. Kapital founisè a ak kòb prè a ladan l toujou — mete l nan Bwat 1 dabò.',
  },
];

export const MoneyAcademySection: React.FC<MoneyAcademySectionProps> = ({
  onOpenAsirans,
  onNavigateDemand,
  defaultModule = 'lwa_pre',
}) => {
  const [activeModule, setActiveModule] = useState<AcademyModuleId>(defaultModule);

  // Module 2: Interactive 3-Box Weekly Profit Splitter
  const [weeklyProfitInput, setWeeklyProfitInput] = useState<string>('5000');
  const [hasActiveLoanMode, setHasActiveLoanMode] = useState<boolean>(true);

  // Module 3: Need vs Want Quiz
  const [quizAnswers, setQuizAnswers] = useState<Record<string, 'bezwen' | 'anvi'>>({});

  // Module 4: Repayment Capacity Mini Calculator
  const [dailyProfitInput, setDailyProfitInput] = useState<string>('1200');
  const [workDaysPerWeek, setWorkDaysPerWeek] = useState<number>(6);
  const [desiredMonths, setDesiredMonths] = useState<number>(4);

  const moduleTabs: Array<{
    id: AcademyModuleId;
    step: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'lwa_pre', step: 'Modil 1', label: 'Kilè pou w Pran Prè', icon: BookOpen },
    { id: 'twa_bwat', step: 'Modil 2', label: 'Sistèm 3 Bwat yo', icon: Layers },
    { id: 'bezwen_anvi', step: 'Modil 3', label: 'Bezwen vs Anvi', icon: Coins },
    { id: 'enprevi_kapasite', step: 'Modil 4', label: 'Enprevi & Kapasite', icon: Shield },
  ];

  // Module 2 calculations
  const parsedWeeklyProfit = Math.max(0, Number(weeklyProfitInput) || 0);
  const boxSplit = useMemo(() => {
    const reservePct = hasActiveLoanMode ? 0.5 : 0.35; // Bwat 1: Kapital & Ranbousman Prè
    const reinvestPct = hasActiveLoanMode ? 0.25 : 0.35; // Bwat 2: Re-envestisman
    const salaryPct = 0.25; // Bwat 3: Salè Pèsonèl
    return {
      reservePct: Math.round(reservePct * 100),
      reinvestPct: Math.round(reinvestPct * 100),
      salaryPct: Math.round(salaryPct * 100),
      box1: Math.round(parsedWeeklyProfit * reservePct),
      box2: Math.round(parsedWeeklyProfit * reinvestPct),
      box3: Math.round(parsedWeeklyProfit * salaryPct),
    };
  }, [parsedWeeklyProfit, hasActiveLoanMode]);

  // Module 3 quiz metrics
  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = NEED_VS_WANT_QUIZ.filter((q) => quizAnswers[q.id] === q.correct).length;

  // Module 4 capacity calculation (35% safe repayment rule at Fòtres 30% fixed rate)
  const capacityCalc = useMemo(() => {
    const dailyProfit = Math.max(0, Number(dailyProfitInput) || 0);
    const monthlyNetProfit = Math.round(dailyProfit * workDaysPerWeek * 4.33);
    const safeMonthlyPayment = Math.round(monthlyNetProfit * 0.35);
    const rawMaxPrincipal = (safeMonthlyPayment * desiredMonths) / 1.3;
    const maxSafeLoan = Math.min(
      50000000,
      Math.max(0, Math.floor(rawMaxPrincipal / 500) * 500)
    );
    const estimatedTotalRepay = Math.round(maxSafeLoan * 1.3);
    const estimatedMonthlyPayment =
      desiredMonths > 0 ? Math.round(estimatedTotalRepay / desiredMonths) : 0;

    return {
      dailyProfit,
      monthlyNetProfit,
      safeMonthlyPayment,
      maxSafeLoan,
      estimatedTotalRepay,
      estimatedMonthlyPayment,
      canQualifyMinimum: maxSafeLoan >= 5000,
    };
  }, [dailyProfitInput, workDaysPerWeek, desiredMonths]);

  return (
    <section
      id="akademi-jesyon-lajan"
      aria-label="Akademi Jesyon Lajan ak Kredi"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-6"
    >
      {/* Clean Header with Unboxed Metadata */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
              Fòmasyon Pratik Kliyan · Fòtres Mikro Kredi · San Chaj Entènèt
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] leading-tight">
              Akademi Jesyon Lajan &amp; Kredi
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Aprann kijan pou w separe kòb biznis ou, evite dèt ki toufe komès la, epi prepare tèt
              ou anvan ak apre w fin pran yon prè.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAsirans}
          className="h-10 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#137A4B] text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto transition-colors"
        >
          <Shield className="w-4 h-4 shrink-0" />
          <span>Dekouvri Sèvis Asirans lan</span>
        </button>
      </div>

      {/* Interactive Module Switcher */}
      <div
        role="tablist"
        aria-label="Modil Akademi Jesyon Lajan"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {moduleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveModule(tab.id)}
              className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 ${
                isActive
                  ? 'bg-[#0B2241] text-white border-[#0B2241] shadow-sm'
                  : 'bg-slate-50 hover:bg-white text-[#0B2241] border-slate-200 hover:border-[#0B2241]/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-white/15 text-[#FACC15]'
                    : 'bg-white text-[#0B2241] border border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isActive ? 'text-[#FACC15]' : 'text-[#137A4B]'
                  }`}
                >
                  {tab.step}
                </p>
                <p className="text-xs font-extrabold leading-tight break-words">{tab.label}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* MODIL 1: Kilè ak Kijan pou w pran yon Prè */}
      {activeModule === 'lwa_pre' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#0B2241] text-white p-5 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
              Règ Nimewo 1 pou Siksè nan Mikwokredi
            </p>
            <h3 className="text-lg sm:text-xl font-extrabold leading-snug">
              Yon prè fèt sèlman pou fè biznis ou grandi — pa pou regle pwoblèm pèsonèl ni depans
              initil.
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Lè w pran lajan nan men Fòtres pou w achte machandiz ki gen kliyan oswa ogmante
              kapital komès ou, prè a travay pou ou epi li peye tèt li. Men si w pran prè pou
              manje, fèt, rad, oswa lòt depans ki pa rapòte kòb, w ap oblije tire nan pòch ou pou
              ranbouse l.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#137A4B]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <h4 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Kilè se Bon Moman pou w Pran Prè ?
                </h4>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>
                    <strong>Komès ou deja gen kliyan :</strong> Machandiz ou yo ap vann chak semèn
                    men ou manke kapital pou w mete plis stok.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>
                    <strong>Ou konn kalkile benefis ou :</strong> Ou konnen konbyen w ap achte,
                    konbyen w ap vann, ak konbyen ki rete kòm benefis nèt.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>
                    <strong>Vèsman an pa depase fòs ou :</strong> Benefis chak mwa w la ka peye
                    vèsman Fòtres la fasil san bloke manje fanmi an.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>
                    <strong>Ou gen yon plan klè :</strong> Ou konn egzakteman ki atik w ap achte
                    ak kòb la dèske w soti nan biwo a.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-red-200 bg-red-50/50 p-5 space-y-3">
              <div className="flex items-center gap-2 text-red-700">
                <XCircle className="w-5 h-5 shrink-0" />
                <h4 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Kilè pou w Evite Pran Dèt ?
                </h4>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Pou regle pwoblèm pèsonèl oswa fèt :</strong> Pa janm prete pou achte
                    telefòn chè, rad mòd, oswa fè gwo resepsyon.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Pou bouche yon lòt dèt :</strong> Prete yon kote pou peye yon lòt dèt
                    miltipliye enterè yo epi li mennen nan reta ak Lis Nwa.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Lè w poko gen eksperyans ak pwodui a :</strong> Pa kòmanse ak yon gwo
                    montan si w poko teste si kliyan yo ap achte l nan zòn ou an.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Lè w ap melanje kòb komès ak kòb kay :</strong> Anvan w pran prè,
                    fòk ou metrize metòd 3 Bwat la.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Pwochen etap : aprann separe kòb biznis ou ak sistèm « 3 Bwat / 3 Kont » la.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('twa_bwat')}
              className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Ale nan Modil 2 · Sistèm 3 Bwat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MODIL 2: Sistèm « 3 Bwat / 3 Kont » */}
      {activeModule === 'twa_bwat' && (
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-[#0B2241]">
              Kijan pou w separe Kòb Komès la, Kòb Prè a ak Kòb Pèsonèl ou (« 3 Bwat / 3 Kont »)
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Pi gwo erè yon ti machann ka fè se mete tout lajan an nan yon sèl pòch. Sèvi ak 3
              ti bwat, 3 anvlòp, oswa 3 Kanè Sabotay separe chak jou :
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B2241]">
                  Bwat 1 · Sakre
                </span>
                <Wallet className="w-5 h-5 text-[#0B2241]" />
              </div>
              <h4 className="text-base font-extrabold text-[#0B2241]">
                Kapital &amp; Ranbousman Prè a
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">
                <strong>Lajan sa a sakre :</strong> ou pa janm touche l pou manje ni pou depans kay.
                Se lajan founisè a ak vèsman prè Fòtres la ki la pou w pa janm an reta.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Bwat 2 · Kwasans
                </span>
                <PiggyBank className="w-5 h-5 text-[#137A4B]" />
              </div>
              <h4 className="text-base font-extrabold text-[#0B2241]">Re-envestisman</h4>
              <p className="text-xs text-slate-700 leading-relaxed">
                Yon pati nan benefis la ki retounen nan biznis la pou achte plis machandiz, pou
                lè w fini peye prè a ou gen pwòp kapital pa w k ap grandi.
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#B45309]">
                  Bwat 3 · Fanmi
                </span>
                <Coins className="w-5 h-5 text-[#B45309]" />
              </div>
              <h4 className="text-base font-extrabold text-[#0B2241]">Salè Pèsonèl Ou</h4>
              <p className="text-xs text-slate-700 leading-relaxed">
                Yon ti montan fiks ou bay tèt ou chak semèn pou okipe kay la, manje ak lekòl
                timoun. Sa anpeche w « manje » kapital ou san w pa rann ou kont.
              </p>
            </div>
          </div>

          {/* Interactive 3-Box Splitter */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Zouti Pratik · Similatè 3 Bwat
                </p>
                <h4 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Teste kijan pou w separe benefis nèt ou chak semèn
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHasActiveLoanMode(true)}
                  className={`h-9 px-3 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                    hasActiveLoanMode
                      ? 'bg-[#0B2241] text-white border-[#0B2241]'
                      : 'bg-white text-[#0B2241] border-slate-200'
                  }`}
                >
                  Mwen gen Prè Aktif
                </button>
                <button
                  type="button"
                  onClick={() => setHasActiveLoanMode(false)}
                  className={`h-9 px-3 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                    !hasActiveLoanMode
                      ? 'bg-[#137A4B] text-white border-[#137A4B]'
                      : 'bg-white text-[#0B2241] border-slate-200'
                  }`}
                >
                  San Prè (Epay)
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-4 space-y-1.5">
                <label
                  htmlFor="academy-weekly-profit"
                  className="block text-xs font-bold text-[#0B2241]"
                >
                  Benefis Nèt Ou Fè nan Semèn nan (Goud) :
                </label>
                <input
                  id="academy-weekly-profit"
                  type="number"
                  min={0}
                  step={250}
                  value={weeklyProfitInput}
                  onChange={(e) => setWeeklyProfitInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0B2241] tabular-nums focus:outline-none focus:border-[#0B2241]"
                />
              </div>

              <div className="sm:col-span-8 grid grid-cols-3 gap-2.5 text-left tabular-nums">
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <p className="text-[11px] font-bold text-slate-500">
                    Bwat 1 ({boxSplit.reservePct}%)
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[#0B2241] mt-0.5">
                    {formatGoud(boxSplit.box1)} G
                  </p>
                  <p className="text-[11px] text-slate-500">Rezèv Prè &amp; Stok</p>
                </div>
                <div className="rounded-xl bg-white border border-emerald-200 p-3">
                  <p className="text-[11px] font-bold text-[#137A4B]">
                    Bwat 2 ({boxSplit.reinvestPct}%)
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[#137A4B] mt-0.5">
                    {formatGoud(boxSplit.box2)} G
                  </p>
                  <p className="text-[11px] text-slate-500">Re-envestisman</p>
                </div>
                <div className="rounded-xl bg-white border border-amber-200 p-3">
                  <p className="text-[11px] font-bold text-[#B45309]">
                    Bwat 3 ({boxSplit.salaryPct}%)
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[#B45309] mt-0.5">
                    {formatGoud(boxSplit.box3)} G
                  </p>
                  <p className="text-[11px] text-slate-500">Salè Pèsonèl</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Pwochen etap : fè egzèsis pou w distenge « Bezwen » ak « Pa Bezwen / Anvi ».
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('bezwen_anvi')}
              className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Ale nan Modil 3 · Bezwen vs Anvi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MODIL 3: Diferans ant « Bezwen » ak « Pa Bezwen / Anvi » + Egzèsis Entèaktif */}
      {activeModule === 'bezwen_anvi' && (
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-[#0B2241]">
              Diferans ant « Bezwen » (Sa ki esansyèl) ak « Pa Bezwen / Anvi »
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Anvan w depanse yon goud, mande tèt ou si se yon obligasyon pou lavi ak biznis ou
              oswa si se yon bagay ki ka tann.
            </p>
          </div>

          {/* Clear Comparison Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-3 px-4 font-extrabold text-[#137A4B] w-1/2">
                    ✅ Bezwen (Sa ki Esansyèl)
                  </th>
                  <th className="py-3 px-4 font-extrabold text-red-700 w-1/2 border-l border-slate-200">
                    ❌ Pa Bezwen / Anvi (Ki Ka Tann)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-3 px-4">Manje debaz pou fanmi an chak jou</td>
                  <td className="py-3 px-4 border-l border-slate-100">
                    Dènye telefòn chè lè sa w genyen an toujou bon
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Sante ak medikaman ijans pou kay la</td>
                  <td className="py-3 px-4 border-l border-slate-100">
                    Rad mòd, perik oswa soulye pou fè bèlè
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Lekòl timoun (ekolaj, inifòm, liv debaz)</td>
                  <td className="py-3 px-4 border-l border-slate-100">
                    Depans san planifye nan fèt, bwason oswa jwèt aza
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4">
                    Achte machandiz ak materyèl pou fè komès ou mache
                  </td>
                  <td className="py-3 px-4 border-l border-slate-100">
                    Pran kòb prè a pou prete yon lòt moun ki pap remèt ou
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Interactive Exercise */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Egzèsis Entèaktif · Teste Konesans Ou
                </p>
                <h4 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Chwazi si chak sitiyasyon sa yo se yon « Bezwen » oswa yon « Anvi »
                </h4>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-extrabold text-[#0B2241] tabular-nums">
                  Nòt : {correctCount} / {NEED_VS_WANT_QUIZ.length} ({answeredCount} reponn)
                </span>
                {answeredCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuizAnswers({})}
                    className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-[#0B2241] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rekòmanse</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {NEED_VS_WANT_QUIZ.map((q, idx) => {
                const chosen = quizAnswers[q.id];
                const isRight = chosen === q.correct;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
                          {idx + 1}. {q.item}
                        </p>
                        <p className="text-xs text-slate-500">{q.context}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: 'bezwen' }))
                          }
                          className={`h-9 px-3 rounded-xl text-xs font-extrabold border whitespace-nowrap transition-colors ${
                            chosen === 'bezwen'
                              ? q.correct === 'bezwen'
                                ? 'bg-[#137A4B] text-white border-[#137A4B]'
                                : 'bg-red-600 text-white border-red-600'
                              : 'bg-slate-50 hover:bg-emerald-50 text-[#0B2241] border-slate-200'
                          }`}
                        >
                          Bezwen Esansyèl
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: 'anvi' }))
                          }
                          className={`h-9 px-3 rounded-xl text-xs font-extrabold border whitespace-nowrap transition-colors ${
                            chosen === 'anvi'
                              ? q.correct === 'anvi'
                                ? 'bg-[#137A4B] text-white border-[#137A4B]'
                                : 'bg-red-600 text-white border-red-600'
                              : 'bg-slate-50 hover:bg-amber-50 text-[#0B2241] border-slate-200'
                          }`}
                        >
                          Pa Bezwen / Anvi
                        </button>
                      </div>
                    </div>

                    {chosen && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                          isRight
                            ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                            : 'bg-red-50 text-red-950 border border-red-200'
                        }`}
                      >
                        {isRight ? (
                          <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        )}
                        <p>
                          <strong>{isRight ? 'Bon Repons!' : 'Atansyon :'}</strong> {q.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {answeredCount === NEED_VS_WANT_QUIZ.length && (
              <div className="rounded-2xl bg-[#0B2241] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-[#FACC15] shrink-0" />
                  <p className="text-xs sm:text-sm font-bold">
                    Rezilta Final Ou :{' '}
                    <span className="text-[#FACC15] tabular-nums">
                      {correctCount} / {NEED_VS_WANT_QUIZ.length}
                    </span>{' '}
                    —{' '}
                    {correctCount >= 5
                      ? 'Bravo! Ou konn pwoteje kòb biznis ou kont depans initil.'
                      : 'Reli egzanp yo ankò pou w metrize diferans ant Bezwen ak Anvi anvan w prete.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModule('enprevi_kapasite')}
                  className="h-9 px-4 rounded-xl bg-[#FACC15] hover:bg-[#eab308] text-[#0B2241] text-xs font-extrabold whitespace-nowrap shrink-0"
                >
                  Modil 4 · Kapasite &amp; Asirans →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODIL 4: Enprevi + Lyen dirèk ak Sèvis Asirans Ti Machann + Mini Kalkilatris Kapasite Ranbousman */}
      {activeModule === 'enprevi_kapasite' && (
        <div className="space-y-5">
          {/* Direct Link to Existing Asirans Ti Machann Service (untouched) */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                Pwoteksyon Kont Enprevi · Fon Solidarite Fòtres
              </p>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                Prepare w pou move jou yo (maladi, peyi bloke, aksidan, vòl nan biznis)
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Lavi a ka pote sipriz ki ralanti komès la. Lè w manm Fòtres,{' '}
                <strong>Sèvis Asirans Ti Machann</strong> nan ede w jwenn poz sou prè oswa sipò
                solidarite pou enprevi pa fè w pèdi biznis ou.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAsirans}
              className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-xs transition-colors"
            >
              <Shield className="w-4 h-4 text-[#FACC15]" />
              <span>Dekouvri Sèvis Asirans lan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Mini Kalkilatris « Kapasite Ranbousman » */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
                  Mini Kalkilatris · Kapasite Ranbousman
                </p>
                <h4 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                  Konbyen ou ka prete san toufe komès ou ni kay ou ?
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Antre benefis nèt ou fè chak jou pou w wè montan prè ki pi rekòmande pou fòs
                  biznis ou (baze sou règ sekirite 35% nan benefis la ak to 30% fiks Fòtres).
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="capacity-daily-profit"
                  className="block text-xs font-bold text-[#0B2241]"
                >
                  Benefis Nèt Pa Jou (Goud) :
                </label>
                <input
                  id="capacity-daily-profit"
                  type="number"
                  min={0}
                  step={100}
                  value={dailyProfitInput}
                  onChange={(e) => setDailyProfitInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0B2241] tabular-nums focus:outline-none focus:border-[#0B2241]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="capacity-work-days"
                  className="block text-xs font-bold text-[#0B2241]"
                >
                  Jou Travay Pa Semèn :
                </label>
                <select
                  id="capacity-work-days"
                  value={workDaysPerWeek}
                  onChange={(e) => setWorkDaysPerWeek(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
                >
                  {[3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} jou pa semèn
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="capacity-months" className="block text-xs font-bold text-[#0B2241]">
                  Dire Prè Ou Vle (Mwa) :
                </label>
                <select
                  id="capacity-months"
                  value={desiredMonths}
                  onChange={(e) => setDesiredMonths(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((m) => (
                    <option key={m} value={m}>
                      {m} mwa (To 30% Fiks)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-[11px] font-bold text-slate-500">Benefis Estimatif Pa Mwa</p>
                <p className="text-lg font-extrabold text-[#0B2241] mt-1">
                  {formatGoud(capacityCalc.monthlyNetProfit)} G
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-[11px] font-bold text-slate-500">
                  Vèsman Sekirize Chak Mwa (35%)
                </p>
                <p className="text-lg font-extrabold text-[#137A4B] mt-1">
                  {formatGoud(capacityCalc.safeMonthlyPayment)} G / mwa
                </p>
              </div>
              <div className="rounded-2xl bg-[#0B2241] text-white p-4">
                <p className="text-[11px] font-bold text-[#FACC15]">
                  Montan Prè Rekòmande Pou Ou
                </p>
                <p className="text-lg sm:text-xl font-extrabold text-white mt-1">
                  {formatGoud(capacityCalc.maxSafeLoan)} G
                </p>
              </div>
            </div>

            <div
              className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm ${
                capacityCalc.canQualifyMinimum
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {capacityCalc.canQualifyMinimum ? (
                  <CheckCircle2 className="w-5 h-5 text-[#137A4B] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <p className="leading-relaxed">
                  {capacityCalc.canQualifyMinimum ? (
                    <>
                      Avèk yon benefis {formatGoud(capacityCalc.dailyProfit)} G pa jou, ou ka
                      prete jiska{' '}
                      <strong className="tabular-nums">
                        {formatGoud(capacityCalc.maxSafeLoan)} Goud
                      </strong>{' '}
                      sou {desiredMonths} mwa (vèsman anviwon{' '}
                      <strong className="tabular-nums">
                        {formatGoud(capacityCalc.estimatedMonthlyPayment)} G/mwa
                      </strong>
                      ) tout pandan w kenbe 65% benefis la pou kay ou ak re-envestisman.
                    </>
                  ) : (
                    <>
                      Avèk chif sa a, li pi pridan pou w kòmanse ak <strong>Ti Kanè Sabotay</strong>{' '}
                      oswa ogmante jou travay / benefis chak jou w la anvan w pran yon prè minimòm
                      5,000 Goud.
                    </>
                  )}
                </p>
              </div>

              {onNavigateDemand && capacityCalc.canQualifyMinimum && (
                <button
                  type="button"
                  onClick={onNavigateDemand}
                  className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Fè Demand Prè Kounye a</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
