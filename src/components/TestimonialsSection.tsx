import React from 'react';
import { MapPin, MessageSquareQuote, Star } from 'lucide-react';
import type { TestimonialsConfig } from '../types/fotres';

interface TestimonialsSectionProps {
  config: TestimonialsConfig;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ config }) => {
  if (!config.enabled || !config.items || config.items.length === 0) {
    return null;
  }

  return (
    <section
      id="temwayaj-kliyan"
      aria-label="Sa Ti Machann Nou Yo Di"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 text-left"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <MessageSquareQuote className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B] text-left">
              Prèv Sosyal &amp; Eksperyans Reyèl · Delmas &amp; Solino
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] leading-tight text-left">
              Sa Ti Machann Nou Yo Di
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 text-left">
              Dekouvri fason ti machann ak antreprenè yo ap fè biznis yo grandi avèk sèvis Fòtres
              Mikro Kredi yo.
            </p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 text-left">
        {config.items.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 flex flex-col justify-between space-y-4 text-left"
          >
            <div className="space-y-3 text-left">
              <div className="flex items-center gap-0.5 text-[#C9931B]" aria-label="Evalyasyon 5 sou 5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star key={idx} className="w-4 h-4 fill-[#FACC15] text-[#C9931B]" />
                ))}
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed text-left">
                « {item.quote} »
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200/80 flex items-center gap-3 text-left">
              {item.photoPreview ? (
                <img
                  src={item.photoPreview}
                  alt={item.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0 bg-white"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-full bg-[#0B2241] text-[#FACC15] font-extrabold text-xs flex items-center justify-center shrink-0"
                >
                  {getInitials(item.name)}
                </div>
              )}

              <div className="min-w-0 text-left">
                <p className="text-xs sm:text-sm font-extrabold text-[#0B2241] leading-snug text-left">
                  {item.name}
                </p>
                <p className="text-[11px] font-bold text-[#137A4B] leading-snug text-left">
                  {item.businessType}
                </p>
                <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 text-left">
                  <MapPin className="w-3 h-3 text-[#C9931B] shrink-0" />
                  <span>{item.zone}</span>
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
