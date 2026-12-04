import React from 'react';
import { ArrowRight, Gift, Sparkles, TreePine } from 'lucide-react';

interface ChristmasBannerProps {
  onStartChristmasSavings: () => void;
}

interface SnowFlakeSpec {
  id: number;
  left: string;
  symbol: '❄' | '✦' | '•';
  sizeClass: string;
  colorClass: string;
  duration: string;
  delay: string;
}

const SNOW_FLAKES: SnowFlakeSpec[] = [
  { id: 1, left: '8%', symbol: '❄', sizeClass: 'text-xs', colorClass: 'text-white/80', duration: '9.5s', delay: '0s' },
  { id: 2, left: '26%', symbol: '✦', sizeClass: 'text-[11px]', colorClass: 'text-[#D4AF37]', duration: '11s', delay: '-3.1s' },
  { id: 3, left: '48%', symbol: '❄', sizeClass: 'text-xs', colorClass: 'text-white/75', duration: '10.2s', delay: '-5.2s' },
  { id: 4, left: '70%', symbol: '✦', sizeClass: 'text-xs', colorClass: 'text-[#D4AF37]', duration: '9.2s', delay: '-2.9s' },
  { id: 5, left: '90%', symbol: '❄', sizeClass: 'text-xs', colorClass: 'text-white/75', duration: '10.6s', delay: '-6.5s' },
];

const DecoratedChristmasTree: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <svg
    viewBox="0 0 80 100"
    aria-hidden="true"
    className={size === 'sm' ? 'w-14 h-18 shrink-0' : 'w-20 h-24 shrink-0'}
  >
    {/* Tree trunk */}
    <rect x="34" y="80" width="12" height="14" rx="2" fill="#78350F" />
    {/* Tree layers */}
    <polygon points="40,10 18,40 62,40" fill="#15803D" stroke="#065F46" strokeWidth="1.5" />
    <polygon points="40,26 12,60 68,60" fill="#166534" stroke="#065F46" strokeWidth="1.5" />
    <polygon points="40,44 6,82 74,82" fill="#14532D" stroke="#065F46" strokeWidth="1.5" />
    {/* Top star */}
    <polygon
      points="40,2 42.5,8.5 49,8.5 44,12.5 46,19 40,15 34,19 36,12.5 31,8.5 37.5,8.5"
      fill="#FACC15"
    />
    {/* Blinking lights: Red, Green, Gold */}
    <circle cx="40" cy="27" r="3.2" fill="#EF4444" className="fotres-light-red" />
    <circle cx="29" cy="36" r="3" fill="#FACC15" className="fotres-light-gold" />
    <circle cx="51" cy="36" r="3" fill="#4ADE80" className="fotres-light-green" />
    <circle cx="24" cy="54" r="3.3" fill="#4ADE80" className="fotres-light-green" />
    <circle cx="41" cy="49" r="3.3" fill="#FACC15" className="fotres-light-gold" />
    <circle cx="56" cy="54" r="3.3" fill="#EF4444" className="fotres-light-red" />
    <circle cx="18" cy="74" r="3.5" fill="#FACC15" className="fotres-light-gold" />
    <circle cx="33" cy="70" r="3.5" fill="#EF4444" className="fotres-light-red" />
    <circle cx="48" cy="72" r="3.5" fill="#4ADE80" className="fotres-light-green" />
    <circle cx="62" cy="75" r="3.5" fill="#FACC15" className="fotres-light-gold" />
    {/* Gift box at base */}
    <rect x="14" y="84" width="14" height="11" rx="1.5" fill="#DC2626" />
    <rect x="19.5" y="84" width="3" height="11" fill="#FACC15" />
    <rect x="52" y="84" width="14" height="11" rx="1.5" fill="#D4AF37" />
    <rect x="57.5" y="84" width="3" height="11" fill="#DC2626" />
  </svg>
);

export const ChristmasBanner: React.FC<ChristmasBannerProps> = ({
  onStartChristmasSavings,
}) => {
  return (
    <section
      aria-label="Dekorasyon Nwèl Desanm Fòtres Mikro Kredi"
      className="relative overflow-hidden rounded-3xl border-2 border-[#D4AF37]/80 bg-gradient-to-br from-[#B91C1C] via-[#8E151B] to-[#065F46] text-white shadow-lg text-left"
    >

      {/* Lightweight falling snow & gold star flakes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        {SNOW_FLAKES.map((flake) => (
          <span
            key={flake.id}
            style={
              {
                left: flake.left,
                top: '-12px',
                '--flake-duration': flake.duration,
                '--flake-delay': flake.delay,
              } as React.CSSProperties
            }
            className={`fotres-snow-flake absolute ${flake.sizeClass} ${flake.colorClass}`}
          >
            {flake.symbol}
          </span>
        ))}
      </div>

      {/* Main Content */}
      <div className="relative z-10 p-5 sm:p-6 grid lg:grid-cols-12 gap-5 items-center">
        {/* Left: Tonton Nwèl Illustration + Multiple Decorated Christmas Trees */}
        <div className="lg:col-span-4 flex items-end gap-3 justify-start">
          <div className="w-28 h-32 sm:w-32 sm:h-36 rounded-2xl overflow-hidden border-2 border-[#FACC15] shadow-md bg-white shrink-0">
            <img
              src="/src/assets/images/santa_claus_christmas_1796025841148.webp"
              alt="Tonton Nwèl ak bab blan ak kado Nwèl"
              loading="lazy"
              decoding="async"
              width={128}
              height={144}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex items-end gap-1 shrink-0">
            <DecoratedChristmasTree size="md" />
            <DecoratedChristmasTree size="sm" />
          </div>
        </div>

        {/* Middle: Left-Aligned Festive Greeting */}
        <div className="lg:col-span-5 space-y-2.5 text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#065F46]/90 border border-[#D4AF37]/70 text-[11px] sm:text-xs font-extrabold tracking-wide text-[#FDE68A]">
            <TreePine className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>MWA DESANM · SEZON NWÈL &amp; JOUDLAN</span>
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
          </div>

          <h2 className="text-lg sm:text-2xl font-black leading-snug tracking-tight text-white drop-shadow-xs text-left">
            🎄 Jwaye Nwèl ak Bòn Ane nan Fòtres Mikro Kredi
          </h2>

          <p className="text-xs sm:text-sm sm:leading-relaxed text-amber-50/95 font-medium text-left">
            Tonton Nwèl ak sapin abdenwèl nou yo la pou selebre ak tout ti machann yo ! Sere kòb
            ou nan Ti Kanè Sabotay, antre nan Sòl Fòtres gratis, epi prepare gwo lavant fen ane w
            nan tout sekirite.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] font-bold text-[#FDE68A] text-left">
            <span className="inline-flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Kado Nwèl &amp; Sòl Fòtres</span>
            </span>
            <span aria-hidden="true" className="text-[#D4AF37]/70">•</span>
            <span>💳 Kat Debi 500 Goud</span>
            <span aria-hidden="true" className="text-[#D4AF37]/70">•</span>
            <span>⭐ Sekirite 100% Biwo</span>
          </div>
        </div>

        {/* Right: Action CTA + Tree Accent */}
        <div className="lg:col-span-3 flex flex-col items-start lg:items-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onStartChristmasSavings}
            className="w-full sm:w-auto h-12 px-5 rounded-2xl bg-[#D4AF37] hover:bg-[#eab308] active:scale-[0.99] text-[#0B2241] font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md border border-amber-200/70 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>📒 Kòmanse Epay Nwèl Mwen</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
          <span className="text-[11px] font-bold text-amber-100/90 text-left">
            🎄 Desanm · Fòtres Mikro Kredi
          </span>
        </div>
      </div>
    </section>
  );
};
