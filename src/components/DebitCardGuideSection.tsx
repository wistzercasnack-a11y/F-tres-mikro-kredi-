import React from 'react';
import { CheckCircle2, CreditCard, QrCode, ShieldCheck, Store, Wallet } from 'lucide-react';

interface DebitCardGuideSectionProps {
  onOpenWallet?: () => void;
  onOpenKanne?: () => void;
}

export const DebitCardGuideSection: React.FC<DebitCardGuideSectionProps> = ({
  onOpenWallet,
  onOpenKanne,
}) => {
  const steps = [
    {
      step: 'Etap 1',
      title: 'Kijan pou w Jwenn & Aktive Kat Ou',
      icon: CreditCard,
      accent: 'bg-[#0b3c5d] text-[#f39c12]',
      body: 'Pou w ouvri epi aktive Kat Debi Fòtres ou, fòk ou fè yon premye depo minimòm 500.00 Goud (100 Dola Ayisyen) sou kont ou nan biwo a (Delmas 24 oswa Solino). 500.00 Goud sa a rete disponib nèt sou balans kat ou pou retrè oswa acha ou yo.',
    },
    {
      step: 'Etap 2',
      title: 'Retrè Kach Rapid nan Biwo a',
      icon: QrCode,
      accent: 'bg-emerald-50 text-[#10b981]',
      body: 'Lè w vin retire kòb nan biwo a, ou jis montre kat ou (sou telefòn ou oswa kat plastifye a); ajan an eskane Kòd QR la, ou tape Kòd PIN 4 chif ou a, epi w touche kòb la touswit.',
    },
    {
      step: 'Etap 3',
      title: 'Peye nan Boutik Patnè San Lajan Kach',
      icon: Store,
      accent: 'bg-amber-50 text-[#f39c12]',
      body: 'Ou ka sèvi ak Kat Debi Fòtres la pou w achte nan boutik ak makèt patnè nan zòn nan : mèt boutik la eskane Kòd QR la, ou mete Kòd PIN ou, epi kòb la dedwi dirèkteman nan balans kanè w la.',
    },
    {
      step: 'Etap 4',
      title: 'Sekirite 100% & Alèt WhatsApp',
      icon: ShieldCheck,
      accent: 'bg-[#0b3c5d] text-white',
      body: 'Ou depanse sèlman kòb ki sou kanè w la (pa gen dèt sipriz), pesonn pa ka sèvi ak kat ou san Kòd PIN 4 chif ou a, epi ou resevwa yon Alèt Resi WhatsApp touswit apre chak operasyon.',
    },
  ];

  return (
    <section
      aria-label="Kijan Kat Debi Fòtres la ap Fonksyone"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#10b981]">
              💳 Gid Eksplikasyon Ofisyèl pou Kliyan
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d]">
              KIJAN KAT DEBI FÒTRES LA AP FONKSYONE ?
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Kat Debi Dijital la konekte dirèkteman sou balans Ti Kanè Epay / Sabotay ou a nan 4 etap senp.
            </p>
          </div>
        </div>

        {(onOpenWallet || onOpenKanne) && (
          <div className="flex flex-wrap gap-2 shrink-0">
            {onOpenKanne && (
              <button
                type="button"
                onClick={onOpenKanne}
                className="h-9 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#10b981] text-xs font-extrabold whitespace-nowrap"
              >
                📒 Louvri Ti Kanè Mwen
              </button>
            )}
            {onOpenWallet && (
              <button
                type="button"
                onClick={onOpenWallet}
                className="h-9 px-3.5 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Wè Kat Debi Mwen</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3.5">
        {steps.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.step}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 hover:border-[#0b3c5d]/30 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#f39c12]">
                    {item.step}
                  </p>
                  <h3 className="text-sm font-extrabold text-[#0b3c5d] leading-snug">
                    {item.title}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{item.body}</p>
            </article>
          );
        })}
      </div>

      <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
        <span className="inline-flex items-center gap-2 font-bold">
          <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
          <span>
            Biwo Delmas 24 (Rue Sylvio Cator) &amp; Biwo Solino · Zewo Dèt Sipriz · Sekirite PIN 4 chif
          </span>
        </span>
      </div>
    </section>
  );
};
