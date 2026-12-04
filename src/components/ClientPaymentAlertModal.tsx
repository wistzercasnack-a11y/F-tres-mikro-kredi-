import React from 'react';
import { AlertTriangle, Bell, CalendarDays, X } from 'lucide-react';
import type { ClientPaymentReminderSummary } from '../lib/loanRepaymentSchedule';
import { formatGoudDecimal } from '../types/fotres';

interface ClientPaymentAlertModalProps {
  open: boolean;
  reminder: ClientPaymentReminderSummary | null;
  onClose: () => void;
  onNavigateToCalendar: () => void;
}

export const ClientPaymentAlertModal: React.FC<ClientPaymentAlertModalProps> = ({
  open,
  reminder,
  onClose,
  onNavigateToCalendar,
}) => {
  if (!open || !reminder || reminder.urgency === 'none') return null;

  const isOverdue = reminder.urgency === 'overdue';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border-2 text-left ${
          isOverdue ? 'border-red-500' : 'border-amber-400'
        }`}
      >
        <div
          className={`px-5 py-4 text-white flex items-center justify-between ${
            isOverdue ? 'bg-red-600' : 'bg-[#0B2241]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isOverdue ? 'bg-white text-red-600' : 'bg-[#FACC15] text-[#0B2241]'
              }`}
            >
              {isOverdue ? <AlertTriangle className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
                Notifikasyon Ofisyèl Fòtres Mikro Kredi
              </p>
              <h3 className="text-sm sm:text-base font-extrabold">
                {isOverdue ? '🚨 Alèt Reta Vèsman Prè' : '🔔 Rapèl Dat Vèsman Prè'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen alèt la"
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold leading-relaxed ${
              isOverdue
                ? 'bg-red-50 border-red-200 text-red-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            {reminder.message}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Dat Vèsman</span>
              <strong className="text-[#0B2241]">{reminder.dueDateLabel}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-500 block">Montan Vèsman</span>
              <strong className="text-[#0B2241]">
                {formatGoudDecimal(reminder.dueAmountGoud)} Goud
              </strong>
            </div>
          </div>

          {isOverdue && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-extrabold text-red-700 tabular-nums">
              ⏱️ Reta: {reminder.overdueDays} jou · Penalite akimile: +
              {formatGoudDecimal(reminder.penaltyGoud)} Goud (50 Goud / jou)
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateToCalendar();
              }}
              className="flex-1 h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <CalendarDays className="w-4 h-4" />
              <span>Wè Kalandriye Ranbousman</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Mwen Konprann
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
