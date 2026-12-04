import React, { useState } from 'react';
import { Download, FileText, Lock, Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LegalInfoModal, type LegalDocType } from './LegalInfoModal';
import { MONCASH_NUMBER, NATCASH_NUMBER, SUPPORT_GMAIL, type AppTab } from '../types/fotres';

interface FooterProps {
  onSelectTab: (tab: AppTab) => void;
  onOpenInstall?: () => void;
  isInstalled?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectTab,
  onOpenInstall,
  isInstalled = false,
}) => {
  const { user, setAuthModalOpen } = useAuth();
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(null);

  const whatsappDigits = MONCASH_NUMBER.replace(/\D/g, '');
  const directPhoneDigits = NATCASH_NUMBER.replace(/\D/g, '');

  return (
    <footer className="bg-white border-t border-slate-200/80 mt-12 pb-24 md:pb-10 pt-8 px-4 no-print">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <h3 className="text-base font-extrabold text-[#0B2241]">Fòtres Mikro Kredi S.A.</h3>
            <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#137A4B] shrink-0" />
              <span>
                <strong>Adrès :</strong> Delmas 24 &amp; Solino, Pòtoprens, Ayiti · Lendi – Samdi
                (Fèmen Dimanch)
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 tabular-nums">
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent('Bonjou Fòtres Mikro Kredi, mwen ta renmen plis enfòmasyon.')}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Ekri Fòtres sou WhatsApp (509) 4448-4688"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[#137A4B] hover:bg-[#137A4B] hover:text-white font-bold transition-colors"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.07c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5-4.37-5.15-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38h.59c.19 0 .44-.07.69.53.26.62.88 2.14.95 2.3.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.39-.45.53-.15.15-.31.31-.13.62.18.3.78 1.29 1.68 2.09 1.16 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.16 1.41z" />
                </svg>
                <span>(509) 4448-4688</span>
              </a>

              <a
                href={`tel:+${directPhoneDigits}`}
                aria-label="Rele Fòtres (509) 4034-2846"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-[#0B2241] hover:bg-[#0B2241] hover:text-white font-bold transition-colors"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>(509) 4034-2846</span>
              </a>

              <a
                href={`mailto:${SUPPORT_GMAIL}?subject=${encodeURIComponent('Mesaj Kliyan - Fòtres Mikro Kredi')}`}
                className="inline-flex items-center gap-1.5 font-bold text-[#0B2241] hover:text-[#137A4B] hover:underline"
              >
                <Mail className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>{SUPPORT_GMAIL}</span>
              </a>
            </div>
          </div>

          {!isInstalled && onOpenInstall && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="h-10 px-4 rounded-xl border border-[#137A4B]/30 bg-emerald-50 hover:bg-[#137A4B] text-[#137A4B] hover:text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors self-start shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Telechaje Aplikasyon Fòtres</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium text-slate-600">
          <button type="button" onClick={() => onSelectTab('akey')} className="hover:text-[#0B2241] whitespace-nowrap">
            Akèy
          </button>
          <button type="button" onClick={() => onSelectTab('sevis')} className="hover:text-[#0B2241] whitespace-nowrap">
            Tout Sèvis Yo
          </button>
          <button type="button" onClick={() => onSelectTab('gwoup')} className="hover:text-[#0B2241] whitespace-nowrap">
            Gwoup
          </button>
          <button type="button" onClick={() => onSelectTab('kalkil')} className="hover:text-[#0B2241] whitespace-nowrap">
            Kalkilatris 30%
          </button>
          <button type="button" onClick={() => onSelectTab('demand')} className="hover:text-[#0B2241] whitespace-nowrap">
            Demand Prè
          </button>
          <button type="button" onClick={() => onSelectTab('bous')} className="hover:text-[#0B2241] whitespace-nowrap">
            Bous
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="hover:text-[#0B2241] whitespace-nowrap"
            >
              Koneksyon Kont
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 text-left">
          <div className="flex flex-wrap items-center gap-3 text-left">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white border border-[#D4AF37]/80 font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#FACC15] shrink-0" />
              <span>Kondisyon Jeneral Itilizasyon</span>
            </button>
            <span className="font-bold text-[#0B2241] text-left">
              © 2026 Fòtres Mikro Kredi — Tout dwa rezève.
            </span>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="inline-flex items-center gap-1.5 font-bold text-[#0B2241] hover:text-[#137A4B] hover:underline cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Politik Konfidansyalite ak Pwoteksyon Done Kliyan</span>
            </button>
          </div>
          <p className="text-slate-500 text-left">
            Fòtres Mikro Kredi S.A. · Delmas 24 &amp; Solino · (509) 4448-4688 / (509) 4034-2846
          </p>
        </div>
      </div>

      <LegalInfoModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </footer>
  );
};
