import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Loader2,
  Monitor,
  Phone,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { deleteKanneSabotayByStaff } from '../lib/financialCounters';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { useAuth } from '../context/AuthContext';
import { DigitalReceiptModal } from './DigitalReceiptModal';
import {
  buildWhatsAppReceiptUrl,
  calculateCustomSavingsPlan,
  formatGoudDecimal,
  generateClientCode,
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  getKanneActivityStatus,
  KANNE_FEE_INTERVAL_CASES,
  KANNE_FEE_PER_MILESTONE_GOUD,
  KANNE_QUICK_DAILY_AMOUNTS,
  KANNE_QUICK_DURATIONS_DAYS,
  normalizePhoneDigits,
  parseKanneCaseDates,
  TOTAL_KANNE_CASES,
  type DigitalReceipt,
  type KanneSabotay,
} from '../types/fotres';

interface KanneSabotaySectionProps {
  kanneList: KanneSabotay[];
  kanneReceipts?: DigitalReceipt[];
  viewerMode?: 'client' | 'agent';
  allowDelete?: boolean;
  defaultOpen?: boolean;
  viewedClientName?: string;
  viewedClientPhone?: string;
  viewedClientCode?: string;
  onAgentActionSelect?: (kanne: KanneSabotay) => void;
  onDeleted?: (kanneId: string) => void;
}

const PENDING_PHONE_KEY = 'fotres_pending_kanne_phone';

export const KanneSabotaySection: React.FC<KanneSabotaySectionProps> = ({
  kanneList,
  kanneReceipts = [],
  viewerMode = 'client',
  allowDelete = false,
  defaultOpen = true,
  viewedClientName,
  viewedClientPhone,
  viewedClientCode,
  onAgentActionSelect,
  onDeleted,
}) => {
  const { user, profile, isAdmin, setAuthModalOpen } = useAuth();
  const [isOpen, setIsOpen] = useState<boolean>(viewerMode === 'agent' ? true : defaultOpen);
  const [title, setTitle] = useState('');
  const [handAmount, setHandAmount] = useState<number>(100);
  const [customHand, setCustomHand] = useState('');
  const [durationDays, setDurationDays] = useState<number>(120);
  const [customDays, setCustomDays] = useState('');
  const [caseGridPageByKanne, setCaseGridPageByKanne] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);

  // "🔍 Gade Kanè Mwen / Konekte Kliyan" lookup & phone link state
  const [lookupInput, setLookupInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeReceiptModal, setActiveReceiptModal] = useState<DigitalReceipt | null>(null);

  const effectiveClientCode =
    viewedClientCode ||
    profile?.clientCode ||
    (user ? generateClientCode(user.uid) : '');
  const effectivePhone = viewedClientPhone || profile?.phone || '';
  const effectiveName =
    viewedClientName || profile?.displayName || user?.displayName || 'Kliyan Fòtres';

  useEffect(() => {
    if (profile?.phone && !phoneInput) {
      setPhoneInput(profile.phone);
    }
  }, [profile?.phone, phoneInput]);

  // Auto-link pending phone entered before Google sign-in once user is authenticated
  useEffect(() => {
    if (!user || !user.emailVerified || isAdmin || !profile || viewerMode === 'agent') return;
    try {
      const pending = localStorage.getItem(PENDING_PHONE_KEY);
      if (pending && !profile.phone) {
        const cleanDigits = normalizePhoneDigits(pending);
        localStorage.removeItem(PENDING_PHONE_KEY);
        if (cleanDigits.length >= 7) {
          void updateDoc(doc(db, 'users', user.uid), {
            phone: pending.trim().slice(0, 30),
            phoneNormalized: cleanDigits,
            updatedAt: serverTimestamp(),
          });
          setPhoneInput(pending.trim());
          setFeedback('✅ Telefòn ou an konekte ak Kanè Biwo Fòtres la an tan reyèl !');
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [user, profile, viewerMode]);

  const effectiveHand = customHand.trim()
    ? Math.max(1, Math.round((Number(customHand) || 0) * 100) / 100)
    : handAmount;
  const effectiveDays = customDays.trim()
    ? Math.max(1, Math.min(3650, Math.round(Number(customDays) || 1)))
    : durationDays;
  const customPlanPreview = calculateCustomSavingsPlan(effectiveHand, effectiveDays);
  const projectedTotal = customPlanPreview.totalAmount;

  const hasActiveKanne = useMemo(
    () => kanneList.some((k) => k.status !== 'Retire'),
    [kanneList]
  );

  const visibleKanneList = useMemo(() => {
    const q = lookupInput.trim().toLowerCase();
    if (!q) return kanneList;
    const digits = normalizePhoneDigits(q);
    return kanneList.filter((k) => {
      const matchTitle = k.title.toLowerCase().includes(q);
      const matchCode = (k.clientCode || '').toLowerCase().includes(q);
      const matchPhone =
        digits.length >= 4
          ? normalizePhoneDigits(k.phone || '').includes(digits)
          : (k.phone || '').toLowerCase().includes(q);
      return matchTitle || matchCode || matchPhone;
    });
  }, [kanneList, lookupInput]);

  const handleClientLookupConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const val = lookupInput.trim();

    if (!user) {
      if (val && normalizePhoneDigits(val).length >= 7) {
        try {
          localStorage.setItem(PENDING_PHONE_KEY, val);
        } catch {
          // Ignore storage error
        }
      }
      setAuthModalOpen(true);
      return;
    }

    if (!val) {
      setFeedback(
        `🔄 Kanè ou a senkronize an tan reyèl ak Biwo Fòtres sou kòd ${effectiveClientCode}${effectivePhone ? ` ak telefòn ${effectivePhone}` : ''}.`
      );
      return;
    }

    const digits = normalizePhoneDigits(val);
    if (
      digits.length >= 7 &&
      !val.toUpperCase().startsWith('FMK-') &&
      !isAdmin &&
      profile &&
      !profile.phone
    ) {
      setSavingPhone(true);
      try {
        await runWithTrafficWaitingRoom(() =>
          updateDoc(doc(db, 'users', user.uid), {
            phone: val.slice(0, 30),
            phoneNormalized: digits,
            updatedAt: serverTimestamp(),
          })
        );
        setFeedback('✅ Nimewo telefòn ou an mare ak Kanè Biwo Fòtres la !');
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        setError(handleSubmissionError(err, 'Pa t kapab konekte nimewo telefòn ou a kounye a.'));
      } finally {
        setSavingPhone(false);
      }
    }
  };

  const handleLinkPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (isAdmin || !profile) {
      setError(
        isAdmin
          ? 'Kont Administrasyon an pa gen dosye kliyan pèsonèl. Sèvi ak Espas Administrasyon an pou w jere kanè yon kliyan.'
          : 'Pwofil kliyan ou a ap chaje toujou. Tanpri tann kèk segonn epi eseye ankò.'
      );
      return;
    }
    const cleanPhone = phoneInput.trim();
    const digits = normalizePhoneDigits(cleanPhone);
    if (digits.length < 7) {
      setError('Tanpri antre yon nimewo telefòn ayisyen valab (omwen 7-8 chif).');
      return;
    }
    setSavingPhone(true);
    setError(null);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        phone: cleanPhone.slice(0, 30),
        phoneNormalized: digits,
        updatedAt: serverTimestamp(),
      });
      const ownKannes = kanneList.filter((k) => k.userId === user.uid);
      if (ownKannes.length > 0) {
        await Promise.all(
          ownKannes.map((k) =>
            updateDoc(doc(db, 'kanneSabotay', k.id), {
              phone: cleanPhone.slice(0, 30),
              phoneNormalized: digits,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }
      setFeedback('✅ Telefòn ou a senkronize ak Kanè Biwo Fòtres la!');
    } catch (err) {
      reportFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      setError(handleSubmissionError(err, 'Pa t kapab senkronize telefòn ou a kounye a.'));
    } finally {
      setSavingPhone(false);
    }
  };

  const handleCreateKanne = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    if (hasActiveKanne) {
      setError(
        'Ou deja gen yon Kanè Sabotay aktif ! Tout depo biwo yo fèt dirèkteman sou li.'
      );
      return;
    }

    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Tanpri bay Ti Kanè Sabotay la yon non klè (egz: Plan Epay Pèsonalize Mwen).');
      return;
    }
    if (!Number.isFinite(effectiveHand) || effectiveHand < 1 || effectiveHand > 500000) {
      setError('Montan chak jou a dwe ant 1 Goud ak 500,000 Goud.');
      return;
    }
    if (!Number.isFinite(effectiveDays) || effectiveDays < 1 || effectiveDays > 3650) {
      setError('Kantite jou yo dwe ant 1 jou ak 3,650 jou.');
      return;
    }

    setCreating(true);
    try {
      const id = generateSafeId('kan');
      const plan = calculateCustomSavingsPlan(effectiveHand, effectiveDays);
      const payload: KanneSabotay = {
        id,
        userId: user.uid,
        clientCode: effectiveClientCode,
        userName: effectiveName,
        phone: effectivePhone,
        phoneNormalized: normalizePhoneDigits(effectivePhone),
        title: cleanTitle.slice(0, 100),
        handAmount: plan.dailyAmount,
        totalCases: plan.days,
        filledCases: 0,
        currentBalance: 0,
        targetTotal: plan.totalAmount,
        managementFeesDeducted: 0,
        feeMilestonesPaid: 0,
        caseDatesJson: '{}',
        maturityDateLabel: plan.releaseDateLabel,
        maturityAtMs: plan.releaseAtMs,
        status: 'Aktif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await runWithTrafficWaitingRoom(() => setDoc(doc(db, 'kanneSabotay', id), payload));
      setTitle('');
      setCustomHand('');
      setCustomDays('');
      setFeedback(
        `✅ "${cleanTitle}" kreye (${formatGoudDecimal(plan.dailyAmount)} G/jou × ${plan.days} jou = ${formatGoudDecimal(plan.totalAmount)} G · Liberasyon: ${plan.releaseDateLabel}) — Senkronize ak Biwo Fòtres !`
      );
    } catch (err) {
      reportFirestoreError(err, OperationType.CREATE, 'kanneSabotay');
      setError(handleSubmissionError(err, 'Pa t kapab kreye Ti Kanè Sabotay la kounye a.'));
    } finally {
      setCreating(false);
    }
  };

  const handleRenameKanne = async (kanneId: string) => {
    const clean = editingTitle.trim();
    if (clean.length < 2) return;
    try {
      await runWithTrafficWaitingRoom(() =>
        updateDoc(doc(db, 'kanneSabotay', kanneId), {
          title: clean.slice(0, 100),
          updatedAt: serverTimestamp(),
        })
      );
      setEditingId(null);
      setEditingTitle('');
    } catch (err) {
      reportFirestoreError(err, OperationType.UPDATE, `kanneSabotay/${kanneId}`);
      setError(handleSubmissionError(err, 'Pa t kapab chanje non kanè a kounye a.'));
    }
  };

  const canDeleteKanne = viewerMode === 'agent' || allowDelete || isAdmin;

  const handleDeleteKanne = async (kanne: KanneSabotay) => {
    setDeletingId(kanne.id);
    setError(null);
    setFeedback(null);
    try {
      await deleteKanneSabotayByStaff(kanne.id);
      setConfirmDeleteId(null);
      setFeedback(`🗑️ Kanè "${kanne.title}" (${kanne.userName}) ki pa sèvi ankò a efase nèt.`);
      onDeleted?.(kanne.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erè pandan efasman Kanè Sabotay sa a.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyCode = async () => {
    if (!effectiveClientCode) return;
    try {
      await navigator.clipboard.writeText(effectiveClientCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const buildKanneReceipt = (kanne: KanneSabotay, filled: number): DigitalReceipt => {
    const matchingReceipt = kanneReceipts.find(
      (r) =>
        (r.receiptNumber && kanne.lastReceiptNumber && r.receiptNumber === kanne.lastReceiptNumber) ||
        (r.notes && r.notes.includes(kanne.title))
    );
    if (matchingReceipt) return matchingReceipt;

    const haiti = getHaitiTimeInfo();
    const fees = Number(kanne.managementFeesDeducted || 0);
    const totalCases = Math.max(1, Number(kanne.totalCases || TOTAL_KANNE_CASES));
    return {
      id: `rcpt_sync_${kanne.id}`,
      receiptNumber: kanne.lastReceiptNumber || generateReceiptNumber(),
      userId: kanne.userId,
      clientCode: kanne.clientCode || effectiveClientCode,
      clientName: kanne.userName,
      clientPhone: kanne.phone || effectivePhone,
      operationType: 'Depo Kanè Sabotay',
      amount: Number(kanne.handAmount || 0),
      newBalance: Number(kanne.currentBalance || 0),
      loyaltyPoints: 0,
      agentName: kanne.lastAgentName || 'Biwo Fòtres',
      branch: 'Biwo Fòtres Mikro Kredi',
      dateLabel: kanne.lastDepositAtLabel?.split('·')[0]?.trim() || haiti.dateLabel,
      timeLabel: kanne.lastDepositAtLabel?.split('·')[1]?.trim() || haiti.timeLabel,
      notes: `Kanè "${kanne.title}" · ${filled}/${totalCases} kaz ranpli${kanne.maturityDateLabel ? ` · Liberasyon: ${kanne.maturityDateLabel}` : ''}${fees > 0 ? ` · Frè jesyon 20j dedwi: -${fees} G` : ''}`,
    };
  };

  const totalKanneBalance = kanneList.reduce(
    (acc, k) => acc + Number(k.currentBalance || 0),
    0
  );

  if (viewerMode === 'client' && !isOpen) {
    return (
      <section
        aria-label="Ti Kanè Sabotay & Epay Pèsonalize"
        className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs text-left"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
          <div className="flex items-start sm:items-center gap-3.5 text-left">
            <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                  📒 Ti Kanè Sabotay &amp; Epay Pèsonalize
                </h2>
                <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#10b981] text-[11px] font-extrabold tabular-nums">
                  {kanneList.length} Kanè · {formatGoudDecimal(totalKanneBalance)} G
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed text-left">
                Plan epay pa jou ak kaz vèt senkronize an tan reyèl ak Biwo Fòtres (30, 60, 90, 120, 180 jou oswa dire lib).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span>Ouvri Ti Kanè Sabotay</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 text-left">
      {/* Real-Time Synchronization Top Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-sky-50 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0b3c5d]">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10b981] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#10b981]" />
          </span>
          <RefreshCw className="w-4 h-4 text-[#10b981] shrink-0" />
          <span>🔄 Senkronize ak Biwo Fòtres (100% Idantik ak Rejis Ajan an)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {effectiveClientCode && (
            <>
              <span className="rounded-lg bg-[#0b3c5d] px-2.5 py-1 text-[11px] font-mono font-extrabold text-[#f39c12]">
                {effectiveClientCode}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                {copiedCode ? <Check className="w-3 h-3 text-[#10b981]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCode ? 'Kopye' : 'Kopye Kòd'}</span>
              </button>
            </>
          )}
          {viewerMode === 'client' && (
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <span>Pliye / Fèmen</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="text-left">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-[#10b981] mb-2">
            <Sparkles className="w-3.5 h-3.5" /> ZEWO PAPYE · PLAN EPAY PÈSONALIZE &amp; SENKRONIZE
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold text-[#0b3c5d] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#f39c12]" />
            📒 TI KANÈ SABOTAY &amp; EPAY PÈSONALIZE (DIRE LIB)
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 text-left">
            Chwazi montan ou vle peye pa jou ak kantite jou ou vle (30, 60, 90, 120, 180 jou oswa dire lib). Chak depo nan biwo a limen kaz ou ann vèt (✅) ak dat egzak la an tan reyèl.
          </p>
        </div>
        <div className="rounded-2xl bg-[#0b3c5d] px-4 py-2.5 text-white text-left">
          <div className="text-[11px] text-amber-300 font-semibold">Balans Total Kanè a</div>
          <div className="text-lg font-extrabold tabular-nums">
            {formatGoudDecimal(totalKanneBalance)} G
          </div>
        </div>
      </div>

      {/* 🔍 Gade Kanè Mwen / Konekte Kliyan Bar */}
      {viewerMode === 'client' && (
        <div className="rounded-2xl border border-[#0b3c5d]/20 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-extrabold text-[#0b3c5d] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#10b981]" />
              <span>🔍 Gade Kanè Mwen / Konekte Kliyan</span>
            </div>
            <span className="text-[11px] font-bold text-[#10b981]">
              {user
                ? `Konekte kòm ${effectiveName}`
                : 'Konekte ak kont ou pou wè kanè biwo a an dirèk'}
            </span>
          </div>

          <form
            onSubmit={(e) => void handleClientLookupConnect(e)}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Antre Nimewo Telefòn (+509...) oswa Kòd Kliyan (FMK-...)"
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-[#0b3c5d] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingPhone}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b3c5d] px-4 py-2 text-xs sm:text-sm font-extrabold text-[#f39c12] hover:bg-[#0B2241] whitespace-nowrap"
            >
              {savingPhone ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Smartphone className="w-4 h-4" />
              )}
              <span>{user ? '🔍 Chèche / Rafrechi Kanè Mwen' : '🔍 Gade Kanè Mwen / Konekte Kliyan'}</span>
            </button>
          </form>

          {!isAdmin && user && profile && !profile.phone && (
            <form
              onSubmit={(e) => void handleLinkPhone(e)}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5"
            >
              <Phone className="w-4 h-4 text-[#f39c12] shrink-0 hidden sm:block" />
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Mete telefòn ou (+509 XXXX-XXXX) pou ajan biwo a jwenn kanè w touswit"
                className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs focus:border-[#0b3c5d] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPhone}
                className="rounded-lg bg-[#10b981] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-600 whitespace-nowrap"
              >
                {savingPhone ? 'Ap sove...' : 'Mare Telefòn Mwen'}
              </button>
            </form>
          )}
          {isAdmin && (
            <p className="text-[11px] font-semibold text-slate-600">
              ℹ️ Ou konekte kòm Administrasyon — pou jere kanè ak telefòn yon kliyan, sèvi ak Espas Administrasyon an.
            </p>
          )}
        </div>
      )}

      {/* Office-Only Security & 20-Day Fee Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
        <Building2 className="w-4 h-4 text-[#f39c12] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p>
            <strong>Règ Sekirite Sabotay Fòtres (Dire Lib &amp; Vèsman pa Jou Lib) :</strong> Tout depo kach ak tout retrè epay fèt{' '}
            <strong>sèlman nan biwo a (Solino oswa Delmas 24), Lendi rive Samdi</strong>. Chak depo nan gichè a mete kaz ou a ann vèt (<span className="font-bold text-[#10b981]">✅</span>) imedyatman sou telefòn ou ak dat + lè egzak la.
          </p>
          <p className="text-[11px] font-bold text-amber-900">
            ℹ️ Frè jesyon otomatik : <strong>50 Goud dedwi otomatikman nan chak palye 20 jou</strong> (Kaz #20, #40, #60, #80...) pou antretyen kanè a ak sekirite rejis la.
          </p>
        </div>
      </div>

      {/* Create Unique Personalized Kanè Form (Shown when no active carnet exists) */}
      {viewerMode === 'client' && !hasActiveKanne && (
        <form
          onSubmit={(e) => void handleCreateKanne(e)}
          className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-4"
        >
          <div className="text-xs sm:text-sm font-extrabold text-[#0b3c5d] flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-[#10b981]" />
            <span>Louvri Plan Epay Pèsonalize Ou a (Vèsman pa Jou Lib &amp; Dire Lib)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Non Kanè a (Objektif ou) *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Egz: Plan Komès, Lekòl Timoun..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Montan pa jou pèsonalize (Goud / jou)
              </label>
              <input
                type="number"
                min={1}
                max={500000}
                step="any"
                value={customHand}
                onChange={(e) => setCustomHand(e.target.value)}
                placeholder={`Kounye a: ${handAmount} Goud / jou`}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kantite jou pèsonalize (Dire lib)
              </label>
              <input
                type="number"
                min={1}
                max={3650}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                placeholder={`Kounye a: ${durationDays} jou`}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">
                Montan rapid chak jou :
              </span>
              <div className="flex flex-wrap gap-2">
                {KANNE_QUICK_DAILY_AMOUNTS.map((amt) => {
                  const active = !customHand.trim() && handAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setCustomHand('');
                        setHandAmount(amt);
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all tabular-nums ${
                        active
                          ? 'bg-[#0b3c5d] text-white shadow-sm ring-2 ring-[#f39c12]'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {amt} G
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 mb-1.5">
                Dire rapid (Kantite jou) :
              </span>
              <div className="flex flex-wrap gap-2">
                {KANNE_QUICK_DURATIONS_DAYS.map((d) => {
                  const active = !customDays.trim() && durationDays === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setCustomDays('');
                        setDurationDays(d);
                      }}
                      className={`rounded-xl px-3 py-2 text-xs font-extrabold transition-all tabular-nums ${
                        active
                          ? 'bg-[#10b981] text-white shadow-sm ring-2 ring-[#0b3c5d]'
                          : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {d} jou
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-xs tabular-nums">
              <div>
                Total kòb kliyan an ap rasanble ({formatGoudDecimal(effectiveHand)} G × {effectiveDays} jou) :{' '}
                <strong className="text-sm sm:text-base font-extrabold text-[#10b981]">
                  {formatGoudDecimal(projectedTotal)} Goud
                </strong>
              </div>
              <div className="text-slate-600">
                Dat egzak kòb la ap libere :{' '}
                <strong className="text-[#0b3c5d]">{customPlanPreview.releaseDateLabel}</strong>
              </div>
            </div>
            <button
              type="submit"
              disabled={creating || isWaitingRoomActive}
              className="inline-flex items-center gap-2 rounded-xl bg-[#10b981] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow hover:bg-emerald-600 disabled:opacity-60"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
              <span>
                {isWaitingRoomActive
                  ? `⏳ Sal Datant: Tann ${cooldownSeconds}s...`
                  : `Louvri Plan Epay (${effectiveDays} Jou)`}
              </span>
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-[#10b981]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-[#dc2626]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Synchronized Kanè Display */}
      {visibleKanneList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-left text-xs sm:text-sm text-slate-500">
          {kanneList.length === 0
            ? 'Ou poko gen okenn Ti Kanè Sabotay dijital 120 kaz. Louvri kanè inik ou a anlè a oswa pase nan biwo Delmas 24 / Solino pou ajan an louvri l pou ou!'
            : 'Okenn kanè pa koresponn ak rechèch ou a.'}
        </div>
      ) : (
        <div className="space-y-5">
          {visibleKanneList.map((kanne) => {
            const totalCases = Math.max(1, Number(kanne.totalCases || TOTAL_KANNE_CASES));
            const filled = Math.max(0, Math.min(totalCases, Number(kanne.filledCases || 0)));
            const remaining = Math.max(0, totalCases - filled);
            const pct = Math.round((filled / totalCases) * 100);
            const displayTarget =
              Number(kanne.targetTotal || 0) > 0
                ? Number(kanne.targetTotal)
                : Number(kanne.handAmount || 0) * totalCases;
            const caseDates = parseKanneCaseDates(kanne.caseDatesJson);
            const totalFeesDeducted = Number(kanne.managementFeesDeducted || 0);
            const activity = getKanneActivityStatus(kanne);
            const releaseDateLabel =
              kanne.maturityDateLabel ||
              calculateCustomSavingsPlan(kanne.handAmount, totalCases).releaseDateLabel;
            const pageSize = 120;
            const totalGridPages = Math.max(1, Math.ceil(totalCases / pageSize));
            const currentGridPage = Math.min(
              totalGridPages - 1,
              Math.max(0, caseGridPageByKanne[kanne.id] || 0)
            );
            const startCaseIndex = currentGridPage * pageSize;
            const endCaseIndex = Math.min(totalCases, startCaseIndex + pageSize);
            const receiptForCard = buildKanneReceipt(kanne, filled);
            const whatsappDirectUrl = buildWhatsAppReceiptUrl(
              kanne.phone || effectivePhone,
              receiptForCard
            );

            return (
              <div
                key={kanne.id}
                className="rounded-2xl border-2 border-[#10b981]/30 bg-white p-4 sm:p-5 shadow-sm space-y-4"
              >
                {/* Header & Title */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    {editingId === kanne.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRenameKanne(kanne.id)}
                          className="rounded-lg bg-[#10b981] px-2.5 py-1 text-xs font-bold text-white"
                        >
                          Sove
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700"
                        >
                          Anile
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
                          📒 {kanne.title}
                        </h4>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            kanne.status === 'Konplete'
                              ? 'bg-emerald-100 text-[#10b981]'
                              : kanne.status === 'Retire'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {kanne.status}
                        </span>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-[#10b981]">
                          {filled} / {totalCases} Kaz Ranpli
                        </span>
                        {viewerMode === 'client' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(kanne.id);
                              setEditingTitle(kanne.title);
                            }}
                            className="text-[11px] font-semibold text-slate-500 underline hover:text-[#0b3c5d]"
                          >
                            Chanje non
                          </button>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      Kliyan : <strong>{kanne.userName}</strong> ({kanne.clientCode || effectiveClientCode}) ·{' '}
                      Tel : <strong>{kanne.phone || effectivePhone || 'Poko mare'}</strong> · Vèsman/Jou :{' '}
                      <strong>{formatGoudDecimal(kanne.handAmount)} G</strong> · Total Plan ({totalCases} jou) :{' '}
                      <strong className="text-[#10b981]">{formatGoudDecimal(displayTarget)} Goud</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-xl font-extrabold text-[#10b981] tabular-nums">
                      {formatGoudDecimal(kanne.currentBalance)} Goud
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                      {filled} / {totalCases} Kaz Ranpli ({pct}%) · {remaining} Kaz ki Rete
                    </div>
                  </div>
                </div>

                {/* Opening Date, Release Date & Payment Inactivity Tracking Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs tabular-nums">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#0b3c5d]">
                    <Calendar className="w-3.5 h-3.5 text-[#f39c12] shrink-0" />
                    <span>📅 Dat Ouvèti :</span>
                    <span className="font-extrabold">{activity.openedAtLabel}</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#10b981]">
                    <Calendar className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                    <span>🔓 Dat Liberasyon Kòb la :</span>
                    <span className="font-extrabold">{releaseDateLabel}</span>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-extrabold border ${
                      activity.severity === 'active'
                        ? 'bg-emerald-50 text-[#10b981] border-emerald-200'
                        : activity.severity === 'warn'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-red-50 text-[#dc2626] border-red-200'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>⏳ Depi Kilè li Pa Peye : {activity.inactivitySummary}</span>
                  </div>
                </div>

                {/* Vue Côte à Côte / Double Accès (Biwo Fòtres <-> Telefòn Kliyan) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#0b3c5d]/20 bg-[#0b3c5d]/5 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0b3c5d]">
                      <span className="flex items-center gap-1.5">
                        <Monitor className="w-4 h-4 text-[#0b3c5d]" />
                        🖥️ Rejis Biwo Ajan an (Gichè Biwo)
                      </span>
                      <span className="text-[10px] font-bold text-[#10b981]">● LIVE</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-slate-500 block">Balans Ofisyèl :</span>
                        <strong className="text-[#0b3c5d]">{formatGoudDecimal(kanne.currentBalance)} Goud</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Kaz Valide :</span>
                        <strong className="text-[#10b981]">{filled} / {totalCases} Kaz Ranpli</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Dènye Ajan Biwo :</span>
                        <strong className="text-slate-800">{kanne.lastAgentName || 'Poko gen depo'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Frè Jesyon (50G / 20j) :</span>
                        <strong className="text-amber-700">-{formatGoudDecimal(totalFeesDeducted)} Goud</strong>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#10b981]/30 bg-emerald-50/50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0b3c5d]">
                      <span className="flex items-center gap-1.5">
                        <Smartphone className="w-4 h-4 text-[#10b981]" />
                        📱 Ekran Telefòn Kliyan an (Paj Pa W)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#10b981]">
                        <ShieldCheck className="w-3.5 h-3.5" /> 100% IDANTIK
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-slate-500 block">Kòb Ou Genyen :</span>
                        <strong className="text-[#10b981]">{formatGoudDecimal(kanne.currentBalance)} Goud</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Kaz ki Rete :</span>
                        <strong className="text-[#0b3c5d]">{remaining} Kaz sou {totalCases}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Dènye Depo Anrejistre :</span>
                        <strong className="text-slate-800 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#10b981] shrink-0" />
                          {kanne.lastDepositAtLabel || 'Poko gen depo'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Dènye N° Resi :</span>
                        <strong className="font-mono text-slate-800">
                          {kanne.lastReceiptNumber || '—'}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#10b981] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      Pwen palye frè jesyon (-{KANNE_FEE_PER_MILESTONE_GOUD} G chak {KANNE_FEE_INTERVAL_CASES} jou) : Kaz #20, #40, #60, #80...
                    </span>
                    <span className="font-bold text-[#0b3c5d] tabular-nums">
                      Total frè dedwi jiskaprezan : {formatGoudDecimal(totalFeesDeducted)} Goud
                    </span>
                  </div>
                </div>

                {/* Interactive Cases Grid (Chunked in blocks of 120 for large custom plans) */}
                {totalGridPages > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {Array.from({ length: totalGridPages }, (_, pIdx) => {
                      const s = pIdx * pageSize + 1;
                      const e = Math.min(totalCases, (pIdx + 1) * pageSize);
                      const active = currentGridPage === pIdx;
                      return (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() =>
                            setCaseGridPageByKanne((prev) => ({ ...prev, [kanne.id]: pIdx }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border tabular-nums ${
                            active
                              ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          Kaz #{s} – #{e}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-10 gap-1.5 pt-1">
                  {Array.from({ length: endCaseIndex - startCaseIndex }, (_, idx) => {
                    const caseNum = startCaseIndex + idx + 1;
                    const isFilled = caseNum <= filled;
                    const isMilestone = caseNum % KANNE_FEE_INTERVAL_CASES === 0;
                    const depositStamp =
                      caseDates[String(caseNum)] ||
                      (isFilled ? kanne.lastDepositAtLabel?.replace(/\/\d{4}/g, '') || 'Tampone' : '');

                    return (
                      <div
                        key={caseNum}
                        title={
                          isFilled
                            ? `Kaz #${caseNum} — Depoze (${formatGoudDecimal(kanne.handAmount)} G) · ${depositStamp}${isMilestone ? ' · ⭐ Palye 20j (-50 G Frè Jesyon)' : ''}`
                            : `Kaz #${caseNum} (${formatGoudDecimal(kanne.handAmount)} G)${isMilestone ? ' · ⭐ Palye 20j (-50 G Frè Jesyon)' : ''}`
                        }
                        className={`relative flex flex-col items-start justify-center rounded-xl border py-1.5 px-2 text-left transition-all ${
                          isFilled
                            ? 'border-[#059669] bg-[#10b981] text-white shadow-sm'
                            : isMilestone
                              ? 'border-amber-300 bg-amber-50/70 text-amber-900'
                              : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-0.5 text-[10px] font-extrabold leading-tight">
                          <span>{isFilled ? '✅' : `#${caseNum}`}</span>
                          {isFilled && <span>#{caseNum}</span>}
                        </div>
                        <span className="text-[10px] font-extrabold tabular-nums leading-tight">
                          {formatGoudDecimal(kanne.handAmount)}G
                        </span>
                        {isFilled && depositStamp ? (
                          <span className="text-[8.5px] font-semibold text-emerald-50 leading-tight mt-0.5 break-words max-w-full">
                            {depositStamp}
                          </span>
                        ) : isMilestone ? (
                          <span className="text-[8.5px] font-extrabold text-amber-700 leading-tight mt-0.5">
                            -50G frè
                          </span>
                        ) : (
                          <span className="text-[8.5px] text-slate-400 leading-tight mt-0.5">
                            Jou {caseNum}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Action Footer: WhatsApp Digital Receipt + Agent Select */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveReceiptModal(receiptForCard)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b3c5d] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#0B2241]"
                    >
                      <span>🧾 Wè Resi Dijital</span>
                    </button>
                    <a
                      href={whatsappDirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#10b981] px-3.5 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-600"
                    >
                      <span>📲 Resi WhatsApp</span>
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onAgentActionSelect && (
                      <button
                        type="button"
                        onClick={() => onAgentActionSelect(kanne)}
                        className="rounded-xl bg-[#f39c12] px-4 py-2 text-xs font-extrabold text-[#0b3c5d] hover:bg-amber-500"
                      >
                        Chwazi Kanè sa a pou Depo / Retrè
                      </button>
                    )}

                    {canDeleteKanne &&
                      (confirmDeleteId === kanne.id ? (
                        <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                          <button
                            type="button"
                            disabled={deletingId === kanne.id}
                            onClick={() => void handleDeleteKanne(kanne)}
                            className="rounded-lg bg-[#dc2626] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            {deletingId === kanne.id ? 'Ap efase...' : '✅ Konfime Efase'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === kanne.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(kanne.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-extrabold text-[#dc2626] hover:bg-[#dc2626] hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>🗑️ Efase Kanè ki Pa Sèvi</span>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DigitalReceiptModal
        receipt={activeReceiptModal}
        onClose={() => setActiveReceiptModal(null)}
      />
    </section>
  );
};
