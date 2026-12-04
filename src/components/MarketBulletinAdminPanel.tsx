import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, RotateCcw, Save, TrendingUp } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_MARKET_BULLETIN,
  getHaitiTimeInfo,
  type MarketBulletin,
} from '../types/fotres';

interface MarketBulletinAdminPanelProps {
  bulletin: MarketBulletin;
  publisherName: string;
  onShowToast?: (message: string) => void;
}

export const MarketBulletinAdminPanel: React.FC<MarketBulletinAdminPanelProps> = ({
  bulletin,
  publisherName,
  onShowToast,
}) => {
  const [usdBuyRate, setUsdBuyRate] = useState<string>(String(bulletin.usdBuyRate));
  const [usdSellRate, setUsdSellRate] = useState<string>(String(bulletin.usdSellRate));
  const [usdReferenceRate, setUsdReferenceRate] = useState<string>(
    String(bulletin.usdReferenceRate)
  );
  const [rateNote, setRateNote] = useState<string>(bulletin.rateNote);
  const [seasonLabel, setSeasonLabel] = useState<string>(bulletin.seasonLabel);
  const [topSellingGoodsText, setTopSellingGoodsText] = useState<string>(
    bulletin.topSellingGoods.join('\n')
  );
  const [marketTrendsSummary, setMarketTrendsSummary] = useState<string>(
    bulletin.marketTrendsSummary
  );
  const [bossTipTitle, setBossTipTitle] = useState<string>(bulletin.bossTipTitle);
  const [bossTipBody, setBossTipBody] = useState<string>(bulletin.bossTipBody);
  const [saving, setSaving] = useState(false);
  const [localStatus, setLocalStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setUsdBuyRate(String(bulletin.usdBuyRate));
    setUsdSellRate(String(bulletin.usdSellRate));
    setUsdReferenceRate(String(bulletin.usdReferenceRate));
    setRateNote(bulletin.rateNote);
    setSeasonLabel(bulletin.seasonLabel);
    setTopSellingGoodsText(bulletin.topSellingGoods.join('\n'));
    setMarketTrendsSummary(bulletin.marketTrendsSummary);
    setBossTipTitle(bulletin.bossTipTitle);
    setBossTipBody(bulletin.bossTipBody);
  }, [bulletin]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalStatus(null);

    const buy = Number(usdBuyRate);
    const sell = Number(usdSellRate);
    const ref = Number(usdReferenceRate);

    if (!Number.isFinite(buy) || buy <= 0 || buy > 5000) {
      setLocalStatus({ type: 'err', text: 'To Achte Dola a dwe yon chif ki valab (> 0).' });
      return;
    }
    if (!Number.isFinite(sell) || sell <= 0 || sell > 5000) {
      setLocalStatus({ type: 'err', text: 'To Vann Dola a dwe yon chif ki valab (> 0).' });
      return;
    }
    if (!Number.isFinite(ref) || ref <= 0 || ref > 5000) {
      setLocalStatus({ type: 'err', text: 'To Referans lan dwe yon chif ki valab (> 0).' });
      return;
    }

    const parsedGoods = topSellingGoodsText
      .split(/\r?\n|,/)
      .map((item) => item.trim().slice(0, 120))
      .filter((item) => item.length > 0)
      .slice(0, 8);

    if (parsedGoods.length === 0) {
      setLocalStatus({
        type: 'err',
        text: 'Antre omwen 1 machandiz ki pi byen vann (1 atik pa liy, max 8).',
      });
      return;
    }

    const cleanRateNote = rateNote.trim().slice(0, 400);
    const cleanSeason = seasonLabel.trim().slice(0, 120);
    const cleanSummary = marketTrendsSummary.trim().slice(0, 600);
    const cleanTipTitle = bossTipTitle.trim().slice(0, 160);
    const cleanTipBody = bossTipBody.trim().slice(0, 800);

    if (
      cleanRateNote.length < 2 ||
      cleanSeason.length < 2 ||
      cleanSummary.length < 2 ||
      cleanTipTitle.length < 2 ||
      cleanTipBody.length < 2
    ) {
      setLocalStatus({
        type: 'err',
        text: 'Tanpri ranpli tout chan yo (nòt dola, sezon, rezime mache ak Konsèy Bòs la).',
      });
      return;
    }

    setSaving(true);
    try {
      const haiti = getHaitiTimeInfo();
      const updatedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 80);
      const payload: MarketBulletin = {
        usdBuyRate: Math.round(buy * 100) / 100,
        usdSellRate: Math.round(sell * 100) / 100,
        usdReferenceRate: Math.round(ref * 100) / 100,
        rateNote: cleanRateNote,
        seasonLabel: cleanSeason,
        topSellingGoods: parsedGoods,
        marketTrendsSummary: cleanSummary,
        bossTipTitle: cleanTipTitle,
        bossTipBody: cleanTipBody,
        updatedByName: (publisherName || 'Administrasyon Fòtres').trim().slice(0, 100),
        updatedAtLabel,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'publicMeta', 'marketBulletin'), payload);
      const okMsg = '✅ Tablo Mache Jounalye a pibliye an dirèk pou tout kliyan yo!';
      setLocalStatus({ type: 'ok', text: okMsg });
      if (onShowToast) onShowToast(okMsg);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'publicMeta/marketBulletin');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setUsdBuyRate(String(DEFAULT_MARKET_BULLETIN.usdBuyRate));
    setUsdSellRate(String(DEFAULT_MARKET_BULLETIN.usdSellRate));
    setUsdReferenceRate(String(DEFAULT_MARKET_BULLETIN.usdReferenceRate));
    setRateNote(DEFAULT_MARKET_BULLETIN.rateNote);
    setSeasonLabel(DEFAULT_MARKET_BULLETIN.seasonLabel);
    setTopSellingGoodsText(DEFAULT_MARKET_BULLETIN.topSellingGoods.join('\n'));
    setMarketTrendsSummary(DEFAULT_MARKET_BULLETIN.marketTrendsSummary);
    setBossTipTitle(DEFAULT_MARKET_BULLETIN.bossTipTitle);
    setBossTipBody(DEFAULT_MARKET_BULLETIN.bossTipBody);
    setLocalStatus({
      type: 'ok',
      text: 'Valè debaz yo chaje nan fòmilè a — peze « Pibliye Mizajou Mache a » pou sove yo.',
    });
  };

  return (
    <section
      aria-label="Kontwòl Tablo Mache Jounalye"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 no-print"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B]">
              Pati Administrasyon · Dènye mizajou: {bulletin.updatedAtLabel}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              Tablo Mache Jounalye (To Dola, Tandans &amp; Konsèy Bòs la)
            </h2>
            <p className="text-xs text-slate-600">
              Chanje to dola jounen an, lis machandiz k ap vann pi byen yo ak Konsèy Bòs la. Tout
              vizitè sou sit la ap wè mizajou a menm kote a.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetDefaults}
          className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B2241] inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Remèt Egzanp Debaz</span>
        </button>
      </div>

      <form onSubmit={(e) => void handlePublish(e)} className="space-y-4">
        {/* Rates Row */}
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="mkt-buy" className="block text-xs font-bold text-[#0B2241]">
              To Achte (1 USD → Goud)
            </label>
            <input
              id="mkt-buy"
              type="number"
              step="0.05"
              min="1"
              max="5000"
              value={usdBuyRate}
              onChange={(e) => setUsdBuyRate(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0B2241] tabular-nums focus:outline-none focus:border-[#0B2241]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="mkt-sell" className="block text-xs font-bold text-[#0B2241]">
              To Vann (1 USD → Goud)
            </label>
            <input
              id="mkt-sell"
              type="number"
              step="0.05"
              min="1"
              max="5000"
              value={usdSellRate}
              onChange={(e) => setUsdSellRate(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#0B2241] tabular-nums focus:outline-none focus:border-[#0B2241]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="mkt-ref" className="block text-xs font-bold text-[#137A4B]">
              To Referans Fòtres (1 USD → Goud)
            </label>
            <input
              id="mkt-ref"
              type="number"
              step="0.05"
              min="1"
              max="5000"
              value={usdReferenceRate}
              onChange={(e) => setUsdReferenceRate(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-emerald-300 bg-emerald-50/40 text-sm font-extrabold text-[#137A4B] tabular-nums focus:outline-none focus:border-[#137A4B]"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="mkt-season" className="block text-xs font-bold text-[#0B2241]">
              Sezon / Tandans Aktyèl (egz: Rantre Lekòl, Fèt Fen Ane)
            </label>
            <input
              id="mkt-season"
              type="text"
              maxLength={120}
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="mkt-rate-note" className="block text-xs font-bold text-[#0B2241]">
              Nòt Eksplikatif sou To Dola a
            </label>
            <input
              id="mkt-rate-note"
              type="text"
              maxLength={400}
              value={rateNote}
              onChange={(e) => setRateNote(e.target.value)}
              required
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="mkt-goods" className="block text-xs font-bold text-[#0B2241]">
              Machandiz ki pi byen vann (1 pa liy, maksimòm 8 atik)
            </label>
            <textarea
              id="mkt-goods"
              rows={5}
              value={topSellingGoodsText}
              onChange={(e) => setTopSellingGoodsText(e.target.value)}
              required
              className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
            />
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="mkt-trends" className="block text-xs font-bold text-[#0B2241]">
                Rezime Tandans Mache a (Kote pou envesti prè a)
              </label>
              <textarea
                id="mkt-trends"
                rows={2}
                maxLength={600}
                value={marketTrendsSummary}
                onChange={(e) => setMarketTrendsSummary(e.target.value)}
                required
                className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mkt-tip-title" className="block text-xs font-bold text-[#0B2241]">
                Tit « Konsèy Bòs la »
              </label>
              <input
                id="mkt-tip-title"
                type="text"
                maxLength={160}
                value={bossTipTitle}
                onChange={(e) => setBossTipTitle(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="mkt-tip-body" className="block text-xs font-bold text-[#0B2241]">
            Konsèy Komèsyal Jounen an (« Konsèy Bòs la »)
          </label>
          <textarea
            id="mkt-tip-body"
            rows={3}
            maxLength={800}
            value={bossTipBody}
            onChange={(e) => setBossTipBody(e.target.value)}
            required
            className="w-full p-3 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
          />
        </div>

        {localStatus && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2 border ${
              localStatus.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{localStatus.text}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Ap Pibliye...' : 'Pibliye Mizajou Mache a Kounye a'}</span>
          </button>
        </div>
      </form>
    </section>
  );
};
