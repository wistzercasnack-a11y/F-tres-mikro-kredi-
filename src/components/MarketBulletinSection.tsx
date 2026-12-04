import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  DollarSign,
  Lightbulb,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import type { MarketBulletin } from '../types/fotres';

interface MarketBulletinSectionProps {
  bulletin: MarketBulletin;
  onOpenAcademy?: () => void;
  onNavigateDemand?: () => void;
}

function formatRate(val: number): string {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '0.00';
  return num.toFixed(2);
}

export const MarketBulletinSection: React.FC<MarketBulletinSectionProps> = ({
  bulletin,
  onOpenAcademy,
  onNavigateDemand,
}) => {
  const refRate = Number(bulletin.usdReferenceRate) || 131.75;

  return (
    <section
      id="tablo-mache-jounalye"
      aria-label="Enfòmasyon Mache ak Konsèy pou Ti Machann"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
    >
      {/* Clean Header + Unboxed Update Metadata */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
              Tablo Mache Jounalye · {bulletin.updatedAtLabel} · {bulletin.updatedByName}
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] leading-tight">
              Enfòmasyon Mache &amp; Konsèy pou Ti Machann
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Swiv to dola jounen an, machandiz ki pi byen vann, ak konsèy pratik pou w pa pèdi sou
              kapital ou.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenAcademy && (
            <button
              type="button"
              onClick={onOpenAcademy}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] text-xs font-extrabold whitespace-nowrap"
            >
              Akademi Jesyon Lajan
            </button>
          )}
          {onNavigateDemand && (
            <button
              type="button"
              onClick={onNavigateDemand}
              className="h-9 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Fè Demand Prè</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Rates + Top Selling Trends */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* 1. To Dola & Pri Referans Jounen an */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-[#137A4B] shrink-0" />
              <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                To Dola &amp; Pri Referans Jounen an
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-500">1 USD → HTG</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600 uppercase">
                  <th className="py-2.5 px-3">Operasyon</th>
                  <th className="py-2.5 px-3 text-right">To (Goud / 1 USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-700">To Achte Dola</td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-[#0B2241]">
                    {formatRate(bulletin.usdBuyRate)} G
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-700">To Vann Dola</td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-[#0B2241]">
                    {formatRate(bulletin.usdSellRate)} G
                  </td>
                </tr>
                <tr className="bg-emerald-50/60">
                  <td className="py-2.5 px-3 font-extrabold text-[#137A4B]">
                    To Referans Komès Fòtres
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-[#137A4B]">
                    {formatRate(refRate)} G
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Quick reference conversions for small vendors */}
          <div className="grid grid-cols-3 gap-2 text-left text-[11px] tabular-nums">
            <div className="rounded-xl bg-white border border-slate-200 py-2 px-1.5">
              <p className="text-slate-500 font-semibold">$10 USD</p>
              <p className="font-extrabold text-[#0B2241]">
                {Math.round(refRate * 10).toLocaleString('en-US')} G
              </p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 py-2 px-1.5">
              <p className="text-slate-500 font-semibold">$50 USD</p>
              <p className="font-extrabold text-[#0B2241]">
                {Math.round(refRate * 50).toLocaleString('en-US')} G
              </p>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 py-2 px-1.5">
              <p className="text-slate-500 font-semibold">$100 USD</p>
              <p className="font-extrabold text-[#0B2241]">
                {Math.round(refRate * 100).toLocaleString('en-US')} G
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">{bulletin.rateNote}</p>
        </div>

        {/* 2. Tandans Mache & Machandiz ki pi byen vann */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#137A4B] shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                  Tandans Mache &amp; Machandiz ki pi byen vann
                </h3>
              </div>
              <span className="text-xs font-bold text-[#137A4B]">{bulletin.seasonLabel}</span>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {bulletin.marketTrendsSummary}
            </p>

            <div className="grid sm:grid-cols-2 gap-2 pt-1">
              {bulletin.topSellingGoods.map((item, idx) => (
                <div
                  key={`${item}-${idx}`}
                  className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 text-xs font-semibold text-[#0B2241]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Konsèy Komèsyal Jounen an (« Konsèy Bòs la ») */}
          <div className="rounded-2xl bg-[#0B2241] text-white p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-[#FACC15]">
              <Lightbulb className="w-4 h-4 shrink-0" />
              <p className="text-xs font-extrabold uppercase tracking-wider">
                {bulletin.bossTipTitle}
              </p>
            </div>
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              {bulletin.bossTipBody}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
