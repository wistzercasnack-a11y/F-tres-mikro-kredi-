import React, { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, Download, LogIn, LogOut, Shield, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ClientPaymentReminderSummary } from '../lib/loanRepaymentSchedule';
import { formatGoudDecimal, OFFICIAL_LOGO, type AppTab } from '../types/fotres';
import { TopAnnouncementTicker } from './TopAnnouncementTicker';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenInstall: () => void;
  isInstalled: boolean;
  onTriggerSecretStaffMenu?: () => void;
  paymentReminder?: ClientPaymentReminderSummary | null;
  unreadDisciplineCount?: number;
  topUpUnlocked?: boolean;
  onOpenCalendar?: () => void;
  onOpenAlertModal?: () => void;
}

const SECRET_CLICK_TARGET = 5;
const SECRET_CLICK_WINDOW_MS = 2500;

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenInstall,
  isInstalled,
  onTriggerSecretStaffMenu,
  paymentReminder = null,
  unreadDisciplineCount = 0,
  topUpUnlocked = false,
  onOpenCalendar,
  onOpenAlertModal,
}) => {
  const { user, isAdmin, setAuthModalOpen, logout } = useAuth();
  const logoClickTimestampsRef = useRef<number[]>([]);
  const bellRef = useRef<HTMLDivElement | null>(null);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    if (!bellOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [bellOpen]);

  const handleLogoClick = () => {
    const now = Date.now();
    const recent = logoClickTimestampsRef.current.filter(
      (t) => now - t <= SECRET_CLICK_WINDOW_MS
    );
    recent.push(now);
    logoClickTimestampsRef.current = recent;

    if (recent.length >= SECRET_CLICK_TARGET) {
      logoClickTimestampsRef.current = [];
      onTriggerSecretStaffMenu?.();
      return;
    }

    onSelectTab('akey');
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'akey', label: 'Akèy' },
    { id: 'sevis', label: 'Sèvis' },
    { id: 'gwoup', label: 'Gwoup' },
    { id: 'kalkil', label: 'Kalkil' },
    { id: 'demand', label: 'Demand' },
    { id: 'bous', label: 'Bous' },
  ];

  const showClientBell = Boolean(user && user.emailVerified && !isAdmin);
  const urgentAlertCount =
    (paymentReminder?.alertCount || 0) + unreadDisciplineCount + (topUpUnlocked ? 1 : 0);
  const isOverdue = paymentReminder?.urgency === 'overdue';
  const isDueSoon =
    paymentReminder?.urgency === 'today' || paymentReminder?.urgency === 'tomorrow_24h';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 no-print">
      <TopAnnouncementTicker />
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={handleLogoClick}
          className="flex items-center gap-2 text-left min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B2241] rounded-lg py-1 select-none"
        >
          <img
            src={OFFICIAL_LOGO}
            alt="Logo Fòtres Mikro Kredi"
            className="w-9 h-9 rounded-full object-contain border border-slate-200 bg-white shrink-0"
          />
          <span className="text-[13px] sm:text-lg font-bold tracking-tight text-[#0B2241] whitespace-nowrap">
            Fòtres Mikro Kredi
          </span>
        </button>

        <nav className="hidden lg:flex items-center gap-4 text-sm font-semibold">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                activeTab === item.id
                  ? 'border-[#0B2241] text-[#0B2241]'
                  : 'border-transparent text-slate-600 hover:text-[#0B2241]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              title="Telechaje / Enstale Aplikasyon Fòtres"
              aria-label="Telechaje / Enstale Aplikasyon Fòtres"
              className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">Telechaje App</span>
            </button>
          )}

          {showClientBell && (
            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label="Notifikasyon ak Rapèl Peman"
                title="Notifikasyon ak Rapèl Peman"
                className={`relative h-9 sm:h-10 w-9 sm:w-10 rounded-xl border flex items-center justify-center transition-colors ${
                  isOverdue
                    ? 'bg-red-50 border-red-300 text-red-600 hover:bg-red-100'
                    : isDueSoon
                      ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                      : 'bg-slate-50 border-slate-200 text-[#0B2241] hover:bg-slate-100'
                }`}
              >
                <Bell className="w-4 h-4" />
                {urgentAlertCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center tabular-nums ${
                      isOverdue ? 'bg-red-600' : 'bg-[#137A4B]'
                    }`}
                  >
                    {urgentAlertCount > 9 ? '9+' : urgentAlertCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 z-50 text-left space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        🔔 Notifikasyon Pèsonèl Fòtres
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Rapèl vèsman ak deblokaj prè 100% anndan sit la
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBellOpen(false)}
                      aria-label="Fèmen notifikasyon"
                      className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {paymentReminder && paymentReminder.urgency !== 'none' ? (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        isOverdue
                          ? 'bg-red-50 border-red-300 text-red-950'
                          : isDueSoon
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="font-extrabold">{paymentReminder.headline}</p>
                      <p className="leading-relaxed">{paymentReminder.message}</p>
                      {isOverdue && (
                        <p className="font-extrabold text-red-700 tabular-nums">
                          Penalite aktyèl: +{formatGoudDecimal(paymentReminder.penaltyGoud)} Goud (50 G/jou)
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                      Pa gen okenn alèt vèsman prè ki ijan kounye a.
                    </div>
                  )}

                  {topUpUnlocked && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 flex items-start gap-2">
                      <Sparkles className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-[#137A4B]">
                          🚀 Ralonj Kapital (Top-Up) Debloke!
                        </p>
                        <p className="text-[11px]">
                          Ou deja peye ≥ 75% san reta. Ou ka mande 5,000 – 15,000 Goud nan Bous ou a.
                        </p>
                      </div>
                    </div>
                  )}

                  {unreadDisciplineCount > 0 && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800">
                      ⚠️ Ou gen {unreadDisciplineCount} mesaj disiplin ki poko konfime nan Bous ou a.
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {onOpenCalendar && (
                      <button
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          onOpenCalendar();
                        }}
                        className="flex-1 h-9 px-3 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center justify-center gap-1.5"
                      >
                        <CalendarDays className="w-3.5 h-3.5" />
                        <span>Kalandriye &amp; Ralonj</span>
                      </button>
                    )}
                    {(isOverdue || isDueSoon) && onOpenAlertModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setBellOpen(false);
                          onOpenAlertModal();
                        }}
                        className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] text-xs font-bold"
                      >
                        Wè Alèt la
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onSelectTab('admin')}
              className={`h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'admin'
                  ? 'bg-[#0B2241] text-[#FACC15]'
                  : 'bg-amber-50 border border-amber-300 text-[#0B2241] hover:bg-amber-100'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Espas Admin</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Dekonekte</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Konekte</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
