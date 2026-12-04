import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarCheck2,
  Info,
  PiggyBank,
  SlidersHorizontal,
} from 'lucide-react';
import {
  calculateCustomSavingsPlan,
  calculateLoan,
  formatGoud,
  formatGoudDecimal,
  KANNE_QUICK_DAILY_AMOUNTS,
  KANNE_QUICK_DURATIONS_DAYS,
  LOAN_MAX_AMOUNT,
  LOAN_MIN_AMOUNT,
  REPAYMENT_INSURANCE_RATE,
} from '../types/fotres';
import { LoanAmountSelector } from './LoanAmountSelector';

interface CalculatorViewProps {
  initialAmount: number;
  initialMonths: number;
  onApplyWithCalculation: (amount: number, months: number) => void;
  onOpenBlockedSavings: () => void;
}

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  initialAmount,
  initialMonths,
  onApplyWithCalculation,
  onOpenBlockedSavings,
}) => {
  const [rawAmount, setRawAmount] = useState<string>(
    String(
      initialAmount >= LOAN_MIN_AMOUNT && initialAmount <= LOAN_MAX_AMOUNT ? initialAmount : 25000
    )
  );
  const [months, setMonths] = useState<number>(initialMonths || 5);

  // Personalized Savings Plan Calculator State (Durée libre & Versement journalier libre)
  const [dailyAmountInput, setDailyAmountInput] = useState<string>('100');
  const [daysInput, setDaysInput] = useState<string>('120');

  useEffect(() => {
    if (initialAmount >= LOAN_MIN_AMOUNT && initialAmount <= LOAN_MAX_AMOUNT) {
      setRawAmount(String(Math.round(initialAmount)));
    }
  }, [initialAmount]);

  useEffect(() => {
    if (initialMonths >= 1 && initialMonths <= 12) {
      setMonths(initialMonths);
    }
  }, [initialMonths]);

  const parsedNum = Number(rawAmount);
  const clampedAmount = Number.isFinite(parsedNum)
    ? Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Math.round(parsedNum)))
    : LOAN_MIN_AMOUNT;

  const calc = calculateLoan(clampedAmount, months);
  const standard5Mo = calculateLoan(clampedAmount, 5);
  const monthlyInsurance = Math.round(calc.monthlyPayment * REPAYMENT_INSURANCE_RATE);
  const monthlyWithInsurance = calc.monthlyPayment + monthlyInsurance;

  const customPlan = calculateCustomSavingsPlan(
    Math.max(1, Number(dailyAmountInput) || 0),
    Math.max(1, Number(daysInput) || 1)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Kalkilatris Prè Biznis Fleksib — 5,000 Goud rive 50,000,000 Goud
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Chwazi libman montan ou vle prete a (soti {formatGoud(LOAN_MIN_AMOUNT)} G rive{' '}
              {formatGoud(LOAN_MAX_AMOUNT)} Goud) ak 30% enterè fiks. Chwazi dire a (1–12 mwa) pou w
              wè vèsman chak mwa w an tan reyèl.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 py-2 text-xs font-extrabold text-[#0B2241] shrink-0 tabular-nums">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#f39c12]" />
          <span>Plafon: 50,000,000 G</span>
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
          <LoanAmountSelector
            rawInput={rawAmount}
            onChangeRawInput={setRawAmount}
            months={months}
            label="Chwazi Montan Ou Vle Prete a (5,000 G – 50,000,000 G)"
          />

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#0B2241]">
                Chwazi Dire Ranbousman an (1 rive 12 Mwa)
              </span>
              <span className="text-xs font-bold text-[#137A4B] tabular-nums">
                To Pa Mwa: {calc.monthlyRate.toFixed(2)}%/m
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {MONTH_OPTIONS.map((m) => {
                const active = months === m;
                const ratePerMonth = (30 / m).toFixed(2);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonths(m)}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-[#0B2241] text-white border-[#0B2241] shadow-sm'
                        : 'bg-slate-50 hover:bg-slate-100 text-[#0B2241] border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-extrabold tabular-nums">{m} Mwa</p>
                    <p
                      className={`text-[11px] font-semibold tabular-nums mt-0.5 ${
                        active ? 'text-[#FACC15]' : 'text-slate-500'
                      }`}
                    >
                      {ratePerMonth}%/m
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-start gap-2.5 text-xs text-emerald-950">
              <Info className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
              <p>
                Plan estanda Biwo Delmas 24 &amp; Solino se <strong>5 Mwa</strong> (6.00% pa mwa ={' '}
                <strong className="tabular-nums">
                  {formatGoud(standard5Mo.monthlyPayment)} Goud/mwa
                </strong>{' '}
                sou {formatGoud(calc.amount)} G), ak Tès Evalyasyon 20 kesyon an (18/20 - 90% pou pase).
              </p>
            </div>
          </div>
        </div>

        {/* Right Navy Summary Card */}
        <div className="lg:col-span-5 bg-[#0B2241] text-white rounded-3xl p-6 sm:p-7 shadow-xl space-y-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#FACC15]">
              Fòtres Mikro Kredi S.A.
            </p>
            <h2 className="text-xl font-extrabold mt-1">
              Rezime Prè {formatGoud(calc.amount)} Goud la
            </h2>
          </div>

          <div className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-2 py-2.5 border-b border-white/10">
              <span className="text-slate-300">Montan ou chwazi prete a :</span>
              <span className="font-bold tabular-nums text-right">
                {formatGoud(calc.amount)} Goud{' '}
                <span className="block text-[11px] text-[#FACC15]">
                  ({formatGoudDecimal(calc.haitianDollars)} Dola Ayisyen)
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 border-b border-white/10">
              <span className="text-slate-300">Enterè Fòtres (30%) :</span>
              <span className="font-bold text-[#FACC15] tabular-nums">
                + {formatGoud(calc.interestTotal)} Goud
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 border-b border-white/10">
              <span className="text-slate-300">2% Kès Asirans Ti Machann :</span>
              <span className="font-bold text-emerald-300 tabular-nums">
                + {formatGoud(calc.insurance2Pct)} Goud
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5 border-b border-white/10">
              <span className="text-slate-300">Total nèt pou ranbouse :</span>
              <span className="text-lg font-extrabold text-[#10b981] tabular-nums">
                {formatGoud(calc.totalRepayment)} Goud
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 border border-white/15 space-y-1.5">
            <p className="text-xs font-semibold text-slate-300">
              Vèsman Chak Mwa ({months} Mwa)
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#FACC15] tabular-nums">
              {formatGoud(calc.monthlyPayment)} Goud
              <span className="text-sm font-semibold text-slate-200"> / mwa</span>
            </p>
            <p className="text-xs text-emerald-300 font-bold tabular-nums">
              + {formatGoud(monthlyInsurance)} G (2% Asirans) = {formatGoud(monthlyWithInsurance)} Goud
              nan biwo a
            </p>
          </div>

          <button
            type="button"
            onClick={() => onApplyWithCalculation(calc.amount, calc.months)}
            className="w-full min-h-12 py-2.5 px-4 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg leading-snug text-left"
          >
            <span>
              Fè Demand Prè {formatGoud(calc.amount)} Goud Kounye a
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            Frè analiz &amp; enskripsyon se <strong>157.50 Goud</strong> (150 G + 5% oswa 7.50 G
            pou kès asirans la). Tout ranbousman chak mwa fèt nan Biwo Delmas 24 oswa Solino.
          </p>
        </div>
      </div>

      {/* PLAN D'ÉPARGNE PERSONNALISÉ (DURÉE LIBRE & VERSEMENT JOURNALIER LIBRE) */}
      <section
        aria-label="Kalkilatris Plan Epay Pèsonalize"
        className="bg-white rounded-3xl border-2 border-[#10b981]/30 p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#10b981] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#10b981]">
                Plan Epay Pèsonalize · Dire Lib &amp; Vèsman pa Jou Lib
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
                📒 Kalkilatris Plan Epay Pèsonalize (Ti Kanè Sabotay)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Chwazi libman montan ou vle peye chak jou ak kantite jou ou vle kite kòb la — kalkilatris la ap ba w total la ak dat egzak kòb la ap libere a an tan reyèl.
              </p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            {/* Daily Amount */}
            <div className="space-y-2">
              <label
                htmlFor="calc-custom-daily"
                className="block text-xs sm:text-sm font-extrabold text-[#0b3c5d]"
              >
                1. Montan Ou Vle Peye Chak Jou (Goud / jou) :
              </label>
              <div className="flex flex-wrap gap-2">
                {KANNE_QUICK_DAILY_AMOUNTS.map((amt) => {
                  const active = Number(dailyAmountInput) === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDailyAmountInput(String(amt))}
                      className={`h-9 px-3.5 rounded-xl border text-xs font-extrabold tabular-nums transition-all ${
                        active
                          ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {amt} G
                    </button>
                  );
                })}
                <div className="flex-1 min-w-[160px]">
                  <input
                    id="calc-custom-daily"
                    type="number"
                    min={1}
                    max={1000000}
                    step="any"
                    value={dailyAmountInput}
                    onChange={(e) => setDailyAmountInput(e.target.value)}
                    placeholder="Oswa tape nenpòt montan..."
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs sm:text-sm font-extrabold text-[#0b3c5d] tabular-nums focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Duration Days */}
            <div className="space-y-2">
              <label
                htmlFor="calc-custom-days"
                className="block text-xs sm:text-sm font-extrabold text-[#0b3c5d]"
              >
                2. Kantite Jou Ou Vle Kite Kòb la (Dire Lib) :
              </label>
              <div className="flex flex-wrap gap-2">
                {KANNE_QUICK_DURATIONS_DAYS.map((d) => {
                  const active = Number(daysInput) === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDaysInput(String(d))}
                      className={`h-9 px-3.5 rounded-xl border text-xs font-extrabold tabular-nums transition-all ${
                        active
                          ? 'bg-[#10b981] text-white border-[#10b981] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {d} jou
                    </button>
                  );
                })}
                <div className="flex-1 min-w-[160px]">
                  <input
                    id="calc-custom-days"
                    type="number"
                    min={1}
                    max={3650}
                    value={daysInput}
                    onChange={(e) => setDaysInput(e.target.value)}
                    placeholder="Oswa tape nenpòt kantite jou..."
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 text-xs sm:text-sm font-extrabold text-[#0b3c5d] tabular-nums focus:border-[#0b3c5d] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Real-time Result Box */}
          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0b3c5d] to-[#0B2241] p-5 text-white space-y-3 shadow-md">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
              Rezilta Plan Pèsonalize An Tan Reyèl
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10 tabular-nums">
                <span className="text-slate-300">Fòmil Plan an :</span>
                <strong className="text-white">
                  {formatGoudDecimal(customPlan.dailyAmount)} G × {customPlan.days} jou
                </strong>
              </div>
              <div className="pt-1">
                <span className="text-slate-300 block text-[11px]">
                  Total kòb kliyan an ap rasanble :
                </span>
                <strong className="text-2xl font-extrabold text-[#10b981] tabular-nums">
                  {formatGoudDecimal(customPlan.totalAmount)} Goud
                </strong>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 p-3 flex items-center gap-2.5">
                <CalendarCheck2 className="w-5 h-5 text-[#f39c12] shrink-0" />
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 block">
                    Dat egzak kòb la ap libere :
                  </span>
                  <strong className="text-sm font-extrabold text-[#f39c12] tabular-nums">
                    {customPlan.releaseDateLabel}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#137A4B] flex items-center justify-center shrink-0">
            <PiggyBank className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-[#0B2241]">
              Ou vle kalkile &amp; sere kòb nan Epay Bloke (10% Enterè)?
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Sèvis Epay Bloke a (1 – 12 mwa) gen pwòp espas pa l apa nan meni Sèvis la.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenBlockedSavings}
          className="h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <span>Ouvri Epay Bloke Apa</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

