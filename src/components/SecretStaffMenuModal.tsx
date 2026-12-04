import React from 'react';
import { ClipboardCheck, KeyRound, Monitor, Shield, Store, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppTab } from '../types/fotres';

interface SecretStaffMenuModalProps {
  open: boolean;
  onClose: () => void;
  hasSignedAgentContract: boolean;
  isAuthorizedStaff?: boolean;
  onSelectAdmin: () => void;
  onSelectGuichet: () => void;
  onSelectWorkflowDashboard?: () => void;
  onSelectTab: (tab: AppTab) => void;
}

export const SecretStaffMenuModal: React.FC<SecretStaffMenuModalProps> = ({
  open,
  onClose,
  hasSignedAgentContract,
  isAuthorizedStaff = false,
  onSelectAdmin,
  onSelectGuichet,
  onSelectWorkflowDashboard,
  onSelectTab,
}) => {
  const { user, isAdmin } = useAuth();

  if (!open) return null;

  const showAgentEntry = isAdmin || isAuthorizedStaff || hasSignedAgentContract;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secret-staff-menu-title"
    >
      <div className="bg-white w-full max-w-md rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-left">
        <div className="bg-[#0B2241] text-white px-5 py-4 flex items-center justify-between gap-3 text-left">
          <div className="text-left">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#FACC15]">
              Aksè Sekirize Pèsonèl &amp; Patnè
            </p>
            <h2 id="secret-staff-menu-title" className="text-base font-extrabold">
              Espas Direksyon, Ajan &amp; Kesye
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen meni pèsonèl la"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 text-left">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectAdmin();
            }}
            className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#0B2241] hover:bg-slate-50 transition-all flex items-start gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-sm font-extrabold text-[#0B2241]">
                Nivo 1 — Administrateur Suprême
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Louvri Tablo Direksyon Jeneral la dirèkteman'
                  : 'Konekte ak kont admin ofisyèl la pou w antre'}
              </p>
            </div>
          </button>

          {!user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectGuichet();
              }}
              className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#10b981] hover:bg-emerald-50/60 transition-all flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#10b981] text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-left">
                <p className="text-sm font-extrabold text-[#0B2241]">
                  Nivo 2 — Pòtay Koneksyon Anplwaye Otorize
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Konekte ak Gmail anplwaye Administrasyon an apwouve a pou jwenn aksè travay ou
                </p>
              </div>
            </button>
          )}

          {showAgentEntry && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectGuichet();
              }}
              className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#10b981] hover:bg-emerald-50/60 transition-all flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#10b981] text-white flex items-center justify-center shrink-0">
                <Monitor className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-left">
                <p className="text-sm font-extrabold text-[#0B2241]">
                  Nivo 2 — Gichè Ajan Biwo
                </p>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 shrink-0 text-[#f39c12]" />
                  <span>
                    {hasSignedAgentContract
                      ? 'Gichè Deja Debloke · Antre'
                      : 'Aksè Rezève pou Ajan Admin Otorize'}
                  </span>
                </p>
              </div>
            </button>
          )}

          {showAgentEntry && onSelectWorkflowDashboard && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectWorkflowDashboard();
              }}
              className="w-full text-left p-3.5 rounded-2xl border border-sky-200 bg-sky-50/50 hover:border-[#0B2241] hover:bg-sky-50 transition-all flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-700 text-[#FACC15] flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0 text-left">
                <p className="text-sm font-extrabold text-[#0B2241]">
                  Nivo 2B — 🗺️ Tablodbò Anketè Teren &amp; Administrasyon
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Wè kliyan ki pase tès la, valide vizit teren &amp; fikse dat retrè kòb nan biwo a
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onSelectTab('kesye');
            }}
            className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#f39c12] hover:bg-amber-50/60 transition-all flex items-start gap-3"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#0B2241] border border-[#F59E0B]/40 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-sm font-extrabold text-[#0B2241]">
                Nivo 3 — 🛒 Kesye Boutik Patnè
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Tèminal komèsan: Kòd Patnè + Eskane Kòd QR Kat Debi ak PIN 4 chif
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
