import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Receipt, ShieldCheck, X } from 'lucide-react';
import {
  buildWhatsAppReceiptUrl,
  formatDigitalReceiptText,
  formatGoudDecimal,
  type DigitalReceipt,
} from '../types/fotres';

interface DigitalReceiptModalProps {
  receipt: DigitalReceipt | null;
  onClose: () => void;
  hideExternalShare?: boolean;
}

export const DigitalReceiptModal: React.FC<DigitalReceiptModalProps> = ({
  receipt,
  onClose,
  hideExternalShare = false,
}) => {
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  const whatsappUrl = buildWhatsAppReceiptUrl(receipt.clientPhone, receipt);
  const receiptText = formatDigitalReceiptText(receipt);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-200 text-left">
        {/* Header */}
        <div className="bg-[#0b3c5d] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f39c12] text-[#0b3c5d]">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold">
                🧾 Resi Dijital Ofisyèl Fòtres
              </h3>
              <p className="text-xs font-bold text-[#f39c12]">{receipt.receiptNumber}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen resi a"
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Details */}
        <div className="p-5 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Kliyan</span>
              <span className="font-bold text-[#0b3c5d] text-right">{receipt.clientName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Kòd Kliyan</span>
              <span className="font-mono font-bold text-[#0b3c5d]">
                {receipt.clientCode || 'FMK-KLIYAN'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Telefòn</span>
              <span className="font-semibold text-slate-800">{receipt.clientPhone}</span>
            </div>
            <div className="border-t border-dashed border-slate-300 my-1.5" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Operasyon</span>
              <span className="font-extrabold text-[#0b3c5d]">{receipt.operationType}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Montan</span>
              <span className="text-base font-extrabold text-[#10b981] tabular-nums">
                {formatGoudDecimal(receipt.amount)} Goud
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Nouvo Balans</span>
              <span className="font-bold text-[#0b3c5d] tabular-nums">
                {formatGoudDecimal(receipt.newBalance)} Goud
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Pwen Fidelite</span>
              <span className="font-bold text-[#f39c12] tabular-nums">
                {receipt.loyaltyPoints} / 30 Pwen
              </span>
            </div>
            <div className="border-t border-dashed border-slate-300 my-1.5" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Biwo / Ajan</span>
              <span className="font-semibold text-slate-800 text-right">
                {receipt.branch} ({receipt.agentName})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Dat & Lè (Ayiti)</span>
              <span className="font-semibold text-slate-800">
                {receipt.dateLabel} · {receipt.timeLabel}
              </span>
            </div>
            {receipt.notes && (
              <div className="pt-1 text-[11px] text-slate-600 italic">{receipt.notes}</div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] font-semibold text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-[#10b981] shrink-0 mt-0.5" />
            <span>
              Resi ofisyèl sa a anrejistre nan baz done Fòtres Mikro Kredi ak nimewo{' '}
              <strong>{receipt.receiptNumber}</strong>.
            </span>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            {!hideExternalShare && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10b981] px-4 py-3 text-sm font-extrabold text-white shadow-md hover:bg-emerald-600 transition-colors"
              >
                <span>📲 Voye Resi a sou WhatsApp Kliyan an</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#0b3c5d] hover:bg-slate-100"
              >
                {copied ? <Check className="w-4 h-4 text-[#10b981]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Kopye!' : 'Kopye Tèks la'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#0b3c5d] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#0B2241]"
              >
                Fèmen
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
