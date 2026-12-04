import React from 'react';
import { AlertTriangle, PhoneCall } from 'lucide-react';

interface Payment202GuideBoxProps {
  selectedMethod?: 'MonCash' | 'Natcash';
  amountLabel?: string;
}

export const Payment202GuideBox: React.FC<Payment202GuideBoxProps> = ({
  selectedMethod,
  amountLabel = '157.50 Goud',
}) => {
  const showMonCash = !selectedMethod || selectedMethod === 'MonCash';
  const showNatcash = !selectedMethod || selectedMethod === 'Natcash';

  return (
    <div className="rounded-2xl border-2 border-[#137A4B]/35 bg-emerald-50/75 p-4 text-left space-y-2.5">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-[#137A4B] text-[#FACC15] flex items-center justify-center shrink-0">
          <PhoneCall className="w-4 h-4" />
        </div>
        <div className="min-w-0 text-left">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#137A4B]">
            Gid Pèman Dirèk *202# (Fasil &amp; Sekirize)
          </p>
          <p className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
            Kijan pou w voye {amountLabel} avèk *202# sou telefòn ou :
          </p>
        </div>
      </div>

      <ol className="space-y-1 text-xs text-slate-800 list-decimal pl-5 text-left leading-relaxed">
        <li>
          Konpoze <strong className="font-mono text-[#0B2241]">*202#</strong> sou telefòn ou (oswa
          louvri aplikasyon {showMonCash && showNatcash ? 'MonCash / Natcash' : selectedMethod} ou).
        </li>
        <li>Chwazi opsyon <strong>« Voye Lajan / Transfè »</strong>.</li>
        <li>
          Antre nimewo ofisyèl biwo Fòtres Mikro Kredi a :{' '}
          {showMonCash && (
            <strong className="font-mono text-[#137A4B]">MonCash 44484688</strong>
          )}
          {showMonCash && showNatcash && ' oswa '}
          {showNatcash && (
            <strong className="font-mono text-[#137A4B]">Natcash 40342846</strong>
          )}
          .
        </li>
        <li>
          Tape montan egzak la (<strong>{amountLabel}</strong>) epi konfime ak kòd PIN sekrè w la.
        </li>
        <li>
          Fè yon kapti ekran (screenshot) SMS konfimasyon an ak <strong>Nimewo ID Tranzaksyon</strong>{' '}
          an.
        </li>
        <li>
          Retounen nan fòmilè sa a, tape ID Tranzaksyon an epi voye foto resi a pou l verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a.
        </li>
      </ol>

      <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-left">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <p className="text-[11px] sm:text-xs font-extrabold text-amber-950 leading-snug text-left">
          ⚠️ SEKIRITE : Okenn ajan pa pran lajan kach nan men w pou pèman sou sit la. Toujou itilize
          nimewo ofisyèl biwo a sèlman.
        </p>
      </div>
    </div>
  );
};
