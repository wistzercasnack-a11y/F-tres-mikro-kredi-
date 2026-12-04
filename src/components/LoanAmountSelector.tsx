import React from 'react';
import {
  calculateLoan,
  formatGoud,
  formatGoudDecimal,
  LOAN_MAX_AMOUNT,
  LOAN_MIN_AMOUNT,
  LOAN_QUICK_PRESETS,
} from '../types/fotres';

interface LoanAmountSelectorProps {
  rawInput: string;
  onChangeRawInput: (next: string) => void;
  months: number;
  label?: string;
}

const SLIDER_STEPS = 1000;

function amountToSliderPosition(amount: number): number {
  const clamped = Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, amount));
  const minLog = Math.log(LOAN_MIN_AMOUNT);
  const maxLog = Math.log(LOAN_MAX_AMOUNT);
  const ratio = (Math.log(clamped) - minLog) / (maxLog - minLog);
  return Math.round(ratio * SLIDER_STEPS);
}

function sliderPositionToAmount(pos: number): number {
  const ratio = Math.max(0, Math.min(1, pos / SLIDER_STEPS));
  if (ratio <= 0) return LOAN_MIN_AMOUNT;
  if (ratio >= 1) return LOAN_MAX_AMOUNT;
  const minLog = Math.log(LOAN_MIN_AMOUNT);
  const maxLog = Math.log(LOAN_MAX_AMOUNT);
  const raw = Math.exp(minLog + ratio * (maxLog - minLog));

  let step = 500;
  if (raw >= 10000000) step = 500000;
  else if (raw >= 2000000) step = 100000;
  else if (raw >= 500000) step = 25000;
  else if (raw >= 100000) step = 5000;
  else if (raw >= 25000) step = 1000;

  const rounded = Math.round(raw / step) * step;
  return Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, rounded));
}

export const LoanAmountSelector: React.FC<LoanAmountSelectorProps> = ({
  rawInput,
  onChangeRawInput,
  months,
  label = 'Chwazi Montan Ou Vle Prete a (5,000 Goud rive 50,000,000 Goud)',
}) => {
  const parsed = Number(rawInput);
  const validNumeric = Number.isFinite(parsed) && rawInput.trim() !== '' ? parsed : 0;
  const effectiveForPreview =
    validNumeric >= LOAN_MIN_AMOUNT && validNumeric <= LOAN_MAX_AMOUNT
      ? Math.round(validNumeric)
      : validNumeric > LOAN_MAX_AMOUNT
        ? LOAN_MAX_AMOUNT
        : validNumeric > 0
          ? Math.round(validNumeric)
          : 0;

  const sliderVal = amountToSliderPosition(
    validNumeric >= LOAN_MIN_AMOUNT ? Math.min(LOAN_MAX_AMOUNT, validNumeric) : LOAN_MIN_AMOUNT
  );
  const sliderPct = Math.round((sliderVal / SLIDER_STEPS) * 100);

  const previewCalc = calculateLoan(Math.max(1000, effectiveForPreview || LOAN_MIN_AMOUNT), months);
  const displayAmount = effectiveForPreview;
  const displayDollars = Math.round((displayAmount / 5) * 100) / 100;
  const displayInterest = Math.round(displayAmount * 0.3);
  const displayTotal = displayAmount + displayInterest;

  const isBelowMin = rawInput.trim() !== '' && validNumeric < LOAN_MIN_AMOUNT;
  const isAboveMax = validNumeric > LOAN_MAX_AMOUNT;

  return (
    <div className="space-y-4">
      {/* Numeric Free-Input Box */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs sm:text-sm font-extrabold text-[#0B2241]">
            {label} <span className="text-red-500">*</span>
          </label>
          <span className="rounded-lg bg-[#0B2241] px-2.5 py-0.5 text-[11px] font-bold text-[#FACC15] tabular-nums">
            Max: 50,000,000 Goud
          </span>
        </div>

        <div className="relative">
          <input
            type="number"
            inputMode="numeric"
            min={LOAN_MIN_AMOUNT}
            max={LOAN_MAX_AMOUNT}
            step={500}
            value={rawInput}
            onChange={(e) => onChangeRawInput(e.target.value)}
            onBlur={() => {
              const num = Number(rawInput);
              if (!rawInput.trim() || !Number.isFinite(num) || num < LOAN_MIN_AMOUNT) {
                onChangeRawInput(String(LOAN_MIN_AMOUNT));
              } else if (num > LOAN_MAX_AMOUNT) {
                onChangeRawInput(String(LOAN_MAX_AMOUNT));
              } else {
                onChangeRawInput(String(Math.round(num)));
              }
            }}
            placeholder="Tape montan an Goud (egz: 25000, 100000, 5000000...)"
            className="w-full h-13 pl-4 pr-36 rounded-2xl border-2 border-[#0b3c5d]/25 bg-white text-lg sm:text-xl font-extrabold text-[#0B2241] tabular-nums focus:outline-none focus:border-[#0b3c5d]"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-right pointer-events-none">
            <span className="text-xs font-extrabold text-[#137A4B] block">Goud (HTG)</span>
            <span className="text-[11px] font-bold text-slate-500 tabular-nums">
              {formatGoudDecimal(displayDollars)} Dola Ayisyen
            </span>
          </div>
        </div>

        {(isBelowMin || isAboveMax) && (
          <p className="text-xs font-bold text-[#dc2626]">
            {isAboveMax
              ? 'Plafon maksimòm prè a se 50,000,000 Goud (50 milyon Goud).'
              : 'Montan minimòm pou kòmanse yon demand prè se 5,000 Goud.'}
          </p>
        )}
      </div>

      {/* Fluid Synchronized Range Slider */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600">
          <span>Glise ba a ak dwèt ou pou w chwazi rapid :</span>
          <span className="font-extrabold text-[#0b3c5d] tabular-nums">
            {formatGoud(displayAmount)} Goud
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={sliderVal}
          onChange={(e) => {
            const nextAmt = sliderPositionToAmount(Number(e.target.value));
            onChangeRawInput(String(nextAmt));
          }}
          aria-label="Ba glisan montan prè an Goud"
          style={{
            background: `linear-gradient(to right, #10b981 0%, #f39c12 ${sliderPct}%, #cbd5e1 ${sliderPct}%, #cbd5e1 100%)`,
          }}
          className="w-full h-3 rounded-full appearance-none cursor-pointer accent-[#0b3c5d]"
        />
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 tabular-nums">
          <span>5,000 G</span>
          <span>50,000 G</span>
          <span>500,000 G</span>
          <span>5M G</span>
          <span>50,000,000 G</span>
        </div>
      </div>

      {/* Quick Shortcut Buttons */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Rakousi Rapid (Peze yon montan) :
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {LOAN_QUICK_PRESETS.map((preset) => {
            const active = Math.round(validNumeric) === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeRawInput(String(preset))}
                className={`h-10 px-2 rounded-xl border text-xs font-extrabold tabular-nums transition-all ${
                  active
                    ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d] shadow-xs'
                    : 'bg-white hover:bg-slate-50 text-[#0B2241] border-slate-200'
                }`}
              >
                {formatGoud(preset)} G
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Instant 30% Calculation Card */}
      <div className="rounded-2xl bg-[#0B2241] text-white p-4 space-y-2.5 border border-[#f39c12]/30">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm border-b border-white/10 pb-2">
          <span className="text-slate-300 font-semibold">Montan ou chwazi prete a :</span>
          <span className="font-extrabold text-white tabular-nums text-right">
            {formatGoud(displayAmount)} Goud{' '}
            <span className="text-xs font-bold text-[#FACC15]">
              ({formatGoudDecimal(displayDollars)} Dola Ayisyen)
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm border-b border-white/10 pb-2">
          <span className="text-slate-300 font-semibold">Enterè Fòtres (30%) :</span>
          <span className="font-extrabold text-[#FACC15] tabular-nums">
            + {formatGoud(displayInterest)} Goud
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-base">
          <span className="text-emerald-200 font-bold">Total nèt pou ranbouse :</span>
          <span className="font-extrabold text-[#10b981] tabular-nums">
            {formatGoud(displayTotal)} Goud
          </span>
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 tabular-nums border-t border-white/10">
          <span>
            Vèsman ({previewCalc.months} mwa):{' '}
            <strong className="text-white">{formatGoud(previewCalc.monthlyPayment)} G / mwa</strong>
          </span>
          <span>
            2% Kès Asirans Ti Machann:{' '}
            <strong className="text-amber-300">+{formatGoud(previewCalc.insurance2Pct)} G</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
