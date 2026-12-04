import React from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { OFFICIAL_LOGO } from '../types/fotres';

interface PWABannerProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isIOS: boolean;
  onInstall: () => Promise<boolean>;
}

export const PWABanner: React.FC<PWABannerProps> = ({
  open,
  onClose,
  isInstallable,
  isIOS,
  onInstall,
}) => {
  if (!open) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await onInstall();
      if (ok) onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={OFFICIAL_LOGO}
              alt="Fòtres Mikro Kredi"
              className="w-12 h-12 rounded-2xl object-contain border border-slate-200 bg-white p-1 shrink-0"
            />
            <div>
              <h3 className="text-base font-bold text-[#0B2241] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#137A4B] shrink-0" />
                <span>Enstale Aplikasyon Fòtres Mikro Kredi</span>
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Peze bouton anba a pou w enstale aplikasyon ofisyèl Fòtres Mikro Kredi a dirèkteman sou telefòn ou.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <p className="font-bold text-[#0B2241]">Enstriksyon pou iPhone / iPad (Safari):</p>
            <p>1. Peze bouton <strong>Share</strong> (kare ak flèch anlè) nan ba Safari a.</p>
            <p>2. Desann epi chwazi <strong>Add to Home Screen</strong> (Ajoute sou Ekran Akèy).</p>
          </div>
        ) : !isInstallable ? (
          <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <p className="font-bold text-[#0B2241]">Enstale sou Android / Chrome:</p>
            <p>Ouvri meni navigatè a (⋮) anlè adwat epi chwazi <strong>Install app</strong> oswa <strong>Add to Home screen</strong>.</p>
          </div>
        ) : null}

        <div className="mt-5 flex items-center gap-2.5">
          {isInstallable ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="flex-1 h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Enstale Aplikasyon Fòtres</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <span>Konprann</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-12 px-5 rounded-2xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50"
          >
            Pita
          </button>
        </div>
      </div>
    </div>
  );
};
