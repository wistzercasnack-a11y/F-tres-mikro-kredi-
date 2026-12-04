import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  CalendarCheck2,
  CheckSquare,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Unlock,
  UserPlus,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  addClientToBlacklistAtomic,
  deleteBlacklistAppointmentAtomic,
  deleteBlacklistEntryAtomic,
  deleteMultipleBlacklistEntriesAtomic,
  isTestCasnackBlacklistEntry,
  isTestCasnackBlacklistName,
  purgeTestCasnackBlacklistAppointments,
  purgeTestCasnackBlacklistEntries,
  removeClientFromBlacklistAtomic,
  removeMultipleClientsFromBlacklistAtomic,
  runAutoBlacklistCheckForDelinquentLoans,
  updateBlacklistAppointmentStatus,
} from '../lib/blacklist';
import {
  formatGoudDecimal,
  type BlacklistAppointment,
  type BlacklistEntry,
  type LoanApplication,
  type LoanPayment,
  type UserProfile,
} from '../types/fotres';
import {
  sanitizePhoneInput,
  sanitizeTextInput,
} from '../lib/security';

interface BlacklistAdminPanelProps {
  blacklistEntries: BlacklistEntry[];
  blacklistAppointments: BlacklistAppointment[];
  users?: UserProfile[];
  loanApplications?: LoanApplication[];
  loanPayments?: LoanPayment[];
  staffName: string;
  staffCode?: string;
  allowDelete?: boolean;
  autoUnlock?: boolean;
  onToast: (msg: string) => void;
}

const BLACKLIST_ADMIN_PASSWORDS = new Set(['fotres2026']);
const BLACKLIST_UNLOCK_SESSION_KEY = 'fotres_blacklist_panel_unlocked';

export const BlacklistAdminPanel: React.FC<BlacklistAdminPanelProps> = ({
  blacklistEntries,
  blacklistAppointments,
  users = [],
  loanApplications = [],
  loanPayments = [],
  staffName,
  staffCode = '',
  allowDelete = true,
  autoUnlock = false,
  onToast,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (autoUnlock) return true;
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem(BLACKLIST_UNLOCK_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (autoUnlock) {
      setUnlocked(true);
    }
  }, [autoUnlock]);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [subSection, setSubSection] = useState<'list' | 'appointments' | 'add'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Aktif' | 'Regilarize' | 'ALL'>('ALL');

  // Manual Add Form state
  const [selectedClientUid, setSelectedClientUid] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualIdNumber, setManualIdNumber] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualDebt, setManualDebt] = useState('');
  const [manualReason, setManualReason] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Rapid sequential + batch controls
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rapidDeleteMode, setRapidDeleteMode] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);

  const markBusy = (id: string, active: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (active) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const visibleBlacklistEntries = useMemo(
    () => blacklistEntries.filter((e) => !isTestCasnackBlacklistEntry(e)),
    [blacklistEntries]
  );
  const visibleBlacklistAppointments = useMemo(
    () => blacklistAppointments.filter((a) => !isTestCasnackBlacklistName(a.fullName)),
    [blacklistAppointments]
  );

  useEffect(() => {
    if (!allowDelete) return;
    if (blacklistEntries.some((e) => isTestCasnackBlacklistEntry(e))) {
      void purgeTestCasnackBlacklistEntries(blacklistEntries);
    }
    if (blacklistAppointments.some((a) => isTestCasnackBlacklistName(a.fullName))) {
      void purgeTestCasnackBlacklistAppointments(blacklistAppointments);
    }
  }, [allowDelete, blacklistEntries, blacklistAppointments]);

  const activeEntriesCount = useMemo(
    () => visibleBlacklistEntries.filter((e) => e.status === 'Aktif').length,
    [visibleBlacklistEntries]
  );
  const openAppointmentsCount = useMemo(
    () => visibleBlacklistAppointments.filter((a) => a.status === 'Konfime').length,
    [visibleBlacklistAppointments]
  );
  const totalBlacklistedDebt = useMemo(
    () =>
      visibleBlacklistEntries
        .filter((e) => e.status === 'Aktif')
        .reduce((sum, e) => sum + Number(e.debtAmountGoud || 0), 0),
    [visibleBlacklistEntries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleBlacklistEntries.filter((entry) => {
      if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        entry.fullName.toLowerCase().includes(q) ||
        entry.idNumber.toLowerCase().includes(q) ||
        entry.phone.toLowerCase().includes(q) ||
        entry.clientCode.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q)
      );
    });
  }, [visibleBlacklistEntries, searchQuery, statusFilter]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleBlacklistAppointments.filter((apt) => {
      if (!q) return true;
      return (
        apt.fullName.toLowerCase().includes(q) ||
        apt.phone.toLowerCase().includes(q) ||
        apt.dossierOrCin.toLowerCase().includes(q) ||
        apt.preferredBranch.toLowerCase().includes(q)
      );
    });
  }, [visibleBlacklistAppointments, searchQuery]);

  const allFilteredSelected =
    filteredEntries.length > 0 && filteredEntries.every((e) => selectedEntryIds.has(e.id));

  const toggleSelectEntry = (id: string) => {
    setSelectedEntryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedEntryIds((prev) => {
        const next = new Set(prev);
        for (const e of filteredEntries) next.delete(e.id);
        return next;
      });
    } else {
      setSelectedEntryIds((prev) => {
        const next = new Set(prev);
        for (const e of filteredEntries) next.add(e.id);
        return next;
      });
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!BLACKLIST_ADMIN_PASSWORDS.has(passwordInput.trim())) {
      setAuthError('Modpas la pa kòrèk! Antre kòd ofisyèl biwo a.');
      return;
    }
    try {
      window.sessionStorage.setItem(BLACKLIST_UNLOCK_SESSION_KEY, '1');
    } catch {
      // Ignore storage error
    }
    setUnlocked(true);
    setPasswordInput('');
  };

  const handleLock = () => {
    try {
      window.sessionStorage.removeItem(BLACKLIST_UNLOCK_SESSION_KEY);
    } catch {
      // Ignore
    }
    setUnlocked(false);
  };

  const handleSelectExistingUser = (uid: string) => {
    setSelectedClientUid(uid);
    const u = users.find((item) => item.uid === uid);
    if (!u) return;
    const latestApp = loanApplications.find((a) => a.userId === uid);
    setManualName(u.displayName || latestApp?.fullName || '');
    setManualPhone(u.phone || latestApp?.phone || '');
    setManualIdNumber(latestApp?.idNumber || '');
    const estDebt = Math.max(
      0,
      Number(latestApp?.totalRepayment || u.totalLoanDisbursed || 0) - Number(u.totalPaymentsMade || 0)
    );
    if (estDebt > 0) setManualDebt(String(estDebt));
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAdd(true);
    try {
      const matchedUser = selectedClientUid
        ? users.find((u) => u.uid === selectedClientUid)
        : undefined;
      const cleanName = sanitizeTextInput(manualName, 100);
      const cleanId = sanitizeTextInput(manualIdNumber, 60);
      const cleanPhone = sanitizePhoneInput(manualPhone);
      const cleanReason =
        sanitizeTextInput(manualReason, 400) ||
        'Kliyan pa fyab / Reta grav anrejistre pa ajan biwo a.';
      await addClientToBlacklistAtomic({
        userId: matchedUser?.uid,
        clientCode: matchedUser?.clientCode,
        fullName: cleanName,
        idNumber: cleanId,
        phone: cleanPhone,
        debtAmountGoud: Number(manualDebt) || 0,
        reason: cleanReason,
        source: 'manyel_ajan',
        addedByName: staffName,
        addedByCode: staffCode,
      });
      onToast(`🔴 ${cleanName} ajoute sou Lis Nwa a epi bloke pou tout nouvo demand prè.`);
      setSelectedClientUid('');
      setManualName('');
      setManualIdNumber('');
      setManualPhone('');
      setManualDebt('');
      setManualReason('');
      setSubSection('list');
      setStatusFilter('Aktif');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan ajoute kliyan sou Lis Nwa a.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleRunAutoSweep = async () => {
    setAutoRunning(true);
    try {
      const count = await runAutoBlacklistCheckForDelinquentLoans({
        users,
        loanApplications,
        loanPayments,
        existingBlacklist: blacklistEntries,
        agentName: staffName,
      });
      onToast(
        count > 0
          ? `⚡ Sistèm otomatik la detekte epi mete ${count} kliyan ki gen reta grav sou Lis Nwa!`
          : '✅ Tout dosye ki gen reta grav yo deja verifye — pa gen okenn nouvo reta grav jodi a.'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan verifikasyon otomatik la.');
    } finally {
      setAutoRunning(false);
    }
  };

  const handleUnblockSingle = async (entry: BlacklistEntry) => {
    markBusy(entry.id, true);
    try {
      await removeClientFromBlacklistAtomic({
        entry,
        resolvedByName: staffName,
      });
      onToast(`🔓 ${entry.fullName} retire sou Lis Nwa a — li ka fè demand prè ankò!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan deblokaj kliyan an.');
    } finally {
      markBusy(entry.id, false);
    }
  };

  const handleDeleteSingle = async (entry: BlacklistEntry) => {
    markBusy(entry.id, true);
    setConfirmDeleteId(null);
    try {
      await deleteBlacklistEntryAtomic(entry);
      setSelectedEntryIds((prev) => {
        const next = new Set(prev);
        next.delete(entry.id);
        return next;
      });
      onToast(`🗑️ ${entry.fullName} efase nèt nan Lis Nwa a!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman dosye Lis Nwa a.');
    } finally {
      markBusy(entry.id, false);
    }
  };

  const handleBatchUnblockSelected = async () => {
    const targets = filteredEntries.filter(
      (e) => selectedEntryIds.has(e.id) && e.status === 'Aktif'
    );
    if (targets.length === 0) {
      onToast('Chwazi omwen yon kliyan ki Aktif sou Lis Nwa a pou retire l.');
      return;
    }
    setBatchBusy(true);
    try {
      const count = await removeMultipleClientsFromBlacklistAtomic({
        entries: targets,
        resolvedByName: staffName,
      });
      setSelectedEntryIds(new Set());
      onToast(`🔓 ${count} kliyan retire sou Lis Nwa a yon sèl kou!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan deblokaj an gwoup la.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchDeleteSelected = async () => {
    const targets = filteredEntries.filter((e) => selectedEntryIds.has(e.id));
    if (targets.length === 0) {
      onToast('Chwazi omwen yon kliyan pou efase nèt nan Lis Nwa a.');
      return;
    }
    setBatchBusy(true);
    try {
      const count = await deleteMultipleBlacklistEntriesAtomic(targets);
      setSelectedEntryIds(new Set());
      onToast(`🗑️ ${count} dosye efase nèt nan Lis Nwa a yon sèl kou!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman an gwoup la.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleDeleteAppointment = async (apt: BlacklistAppointment) => {
    markBusy(apt.id, true);
    try {
      await deleteBlacklistAppointmentAtomic(apt.id);
      onToast(`🗑️ Randevou ${apt.fullName} efase nèt.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman randevou a.');
    } finally {
      markBusy(apt.id, false);
    }
  };

  if (!unlocked) {
    return (
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs max-w-xl text-left space-y-5">
        <div className="flex items-start gap-3 text-left">
          <div className="w-12 h-12 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-red-600">
              Espas Ajan &amp; Administratè · Pwoteje ak Modpas
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2241]">
              🚫 Jesyon « Lis Nwa » (Blacklist) &amp; Randevou Regilarizasyon
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Antre modpas ajan/admin biwo a pou w ajoute, retire, oswa efase kliyan ki sou Lis Nwa
              yo epi trete randevou biwo yo.
            </p>
          </div>
        </div>

        <form onSubmit={handleUnlock} className="space-y-3">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Antre modpas sekirite biwo a..."
              className="w-full h-11 pl-3.5 pr-10 rounded-xl border border-slate-300 text-sm focus:border-[#0B2241] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label="Afiche oswa kache modpas"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0B2241]"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {authError && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
              {authError}
            </p>
          )}

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-sm font-extrabold flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Debloke Espas Lis Nwa &amp; Randevou a</span>
          </button>
        </form>
      </section>
    );
  }

  const selectedActiveCount = filteredEntries.filter(
    (e) => selectedEntryIds.has(e.id) && e.status === 'Aktif'
  ).length;
  const selectedTotalCount = filteredEntries.filter((e) => selectedEntryIds.has(e.id)).length;

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 no-print">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-red-600">
              Ajan Biwo &amp; Administrasyon · Kontwòl Konplè
            </p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2241]">
              🚫 LIS NWA (BLACKLIST) &amp; RANDEVOU REGILARIZASYON
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {allowDelete
                ? 'Ajan biwo ak Administrasyon ka retire moun sou Lis Nwa a, epi sèlman Administrasyon an ka efase dosye yo nèt.'
                : 'Ajan biwo yo ka verifye, ajoute, ak retire moun ki regilarize dèt yo sou Lis Nwa a (sèlman Administrasyon an ka efase dosye nèt).'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={autoRunning}
            onClick={() => void handleRunAutoSweep()}
            className="h-10 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-60"
          >
            {autoRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            <span>⚡ Detekte Reta Grav Otomatikman</span>
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Fèmen Kle a</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5">
          <p className="text-[11px] font-bold text-red-700">Kliyan sou Lis Nwa (Aktif)</p>
          <p className="text-xl font-extrabold text-red-900 tabular-nums">{activeEntriesCount}</p>
        </div>
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
          <p className="text-[11px] font-bold text-amber-800">Randevou Biwo ki Planifye</p>
          <p className="text-xl font-extrabold text-amber-950 tabular-nums">{openAppointmentsCount}</p>
        </div>
        <div className="rounded-2xl bg-[#0B2241] text-white p-3.5">
          <p className="text-[11px] font-bold text-[#FACC15]">Total Dèt sou Lis Nwa</p>
          <p className="text-lg sm:text-xl font-extrabold tabular-nums">
            {formatGoudDecimal(totalBlacklistedDebt)} G
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubSection('list')}
          className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
            subSection === 'list'
              ? 'bg-red-600 text-white border-red-600'
              : 'bg-slate-50 text-[#0B2241] border-slate-200 hover:bg-slate-100'
          }`}
        >
          🔴 Lis Kliyan sou Lis Nwa ({blacklistEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setSubSection('appointments')}
          className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
            subSection === 'appointments'
              ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
              : 'bg-slate-50 text-[#0B2241] border-slate-200 hover:bg-slate-100'
          }`}
        >
          📅 Randevou Regilarizasyon ({blacklistAppointments.length})
        </button>
        <button
          type="button"
          onClick={() => setSubSection('add')}
          className={`h-9 px-3.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition-colors ${
            subSection === 'add'
              ? 'bg-[#137A4B] text-white border-[#137A4B]'
              : 'bg-emerald-50 text-[#137A4B] border-emerald-200 hover:bg-emerald-100'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>+ Ajoute Kliyan Manyèlman</span>
        </button>
      </div>

      {/* Search bar for list & appointments */}
      {subSection !== 'add' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Chèche pa non, CIN/NIF, telefòn, oswa kòd kliyan..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:border-[#0B2241] focus:outline-none"
            />
          </div>
          {subSection === 'list' && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {(['ALL', 'Aktif', 'Regilarize'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`h-9 px-3 rounded-xl border text-xs font-extrabold ${
                    statusFilter === st
                      ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {st === 'ALL' ? `Tout (${blacklistEntries.length})` : st}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* A) ADD MANUALLY FORM */}
      {subSection === 'add' && (
        <form
          onSubmit={(e) => void handleManualAdd(e)}
          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-extrabold text-[#0B2241] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <span>Ajoute yon Kliyan sou Lis Nwa a Manyèlman</span>
          </h3>

          {users.length > 0 && (
            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Chwazi yon Kliyan ki deja gen kont (Opsyonèl — ranpli enfòmasyon yo otomatikman)
              </label>
              <select
                value={selectedClientUid}
                onChange={(e) => handleSelectExistingUser(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:border-[#0B2241] focus:outline-none"
              >
                <option value="">-- Kliyan deyò / Antre alamen --</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} · {u.phone || u.email} ({u.clientStatus || '🟢 A Jou'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Non Konplè Kliyan an <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Ex: Pierre Jean-Claude"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Nimewo CIN / NIF <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={manualIdNumber}
                onChange={(e) => setManualIdNumber(e.target.value)}
                placeholder="Ex: 001-234-567-8"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Nimewo Telefòn <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
                placeholder="+509 4XXX-XXXX"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Montan Dèt ki poko peye (Goud)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={manualDebt}
                onChange={(e) => setManualDebt(e.target.value)}
                placeholder="Ex: 15000"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#0B2241] mb-1">
              Rezon Blokaj sou Lis Nwa a <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Ex: Kliyan an refize peye 3 dènye vèsman prè l yo epi li chanje nimewo telefòn..."
              className="w-full p-3 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSubSection('list')}
              className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold"
            >
              Anile
            </button>
            <button
              type="submit"
              disabled={submittingAdd}
              className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold flex items-center gap-2 disabled:opacity-60"
            >
              {submittingAdd ? <Loader2 className="w-4 h-4 animate-spin" /> : <AlertOctagon className="w-4 h-4" />}
              <span>{submittingAdd ? 'Ap anrejistre...' : 'Mete Kliyan sa a sou Lis Nwa'}</span>
            </button>
          </div>
        </form>
      )}

      {/* B) BLACKLISTED CLIENTS LIST & UNBLOCK + DELETE */}
      {subSection === 'list' && (
        <div className="space-y-3">
          {filteredEntries.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="h-8 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 font-extrabold text-[#0B2241] inline-flex items-center gap-1.5"
                >
                  {allFilteredSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[#137A4B]" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>
                    {allFilteredSelected
                      ? `Deseleksyone Tout (${filteredEntries.length})`
                      : `Chwazi Tout (${filteredEntries.length})`}
                  </span>
                </button>

                {allowDelete && (
                  <button
                    type="button"
                    onClick={() => setRapidDeleteMode((p) => !p)}
                    className={`h-8 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      rapidDeleteMode
                        ? 'bg-amber-100 border-amber-400 text-amber-950'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{rapidDeleteMode ? '⚡ Mòd Efase 1-Klik Aktif' : 'Mòd Efase Rapid (1 Klik)'}</span>
                  </button>
                )}
              </div>

              {selectedTotalCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {selectedActiveCount > 0 && (
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => void handleBatchUnblockSelected()}
                      className="h-8 px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Retire Sa M Chwazi Yo ({selectedActiveCount})</span>
                    </button>
                  )}
                  {allowDelete && (
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => void handleBatchDeleteSelected()}
                      className="h-8 px-3 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {batchBusy
                          ? 'Ap efase...'
                          : `🗑️ Efase Sa M Chwazi Yo (${selectedTotalCount})`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-left text-xs text-slate-500">
              Pa gen okenn kliyan ki koresponn nan Lis Nwa a pou filtè sa a.
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isAktif = entry.status === 'Aktif';
              const isBusy = busyIds.has(entry.id) || batchBusy;
              const isChecked = selectedEntryIds.has(entry.id);
              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border p-4 space-y-2.5 text-xs ${
                    isChecked
                      ? 'border-[#0B2241] ring-2 ring-[#0B2241]/20 bg-blue-50/30'
                      : isAktif
                        ? 'border-red-200 bg-red-50/40'
                        : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSelectEntry(entry.id)}
                        aria-label={`Chwazi ${entry.fullName}`}
                        className="mt-0.5 text-[#0B2241] shrink-0"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-[#137A4B]" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                              isAktif ? 'bg-red-600 text-white' : 'bg-[#137A4B] text-white'
                            }`}
                          >
                            {isAktif ? '🔴 Sou Lis Nwa' : '✅ Regilarize'}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold">
                            {entry.source === 'otomatik_reta'
                              ? '⚡ Otomatik (Reta Grav)'
                              : '✍️ Manyèl pa Ajan'}
                          </span>
                          {entry.clientCode && (
                            <span className="font-mono text-[11px] font-bold text-[#0B2241]">
                              {entry.clientCode}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-extrabold text-[#0B2241] mt-1">
                          {entry.fullName}
                        </h4>
                        <p className="text-slate-600">
                          CIN/NIF: <strong>{entry.idNumber}</strong> · Tel: <strong>{entry.phone}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Dèt ki poko peye</p>
                      <p className="text-base font-extrabold text-red-700 tabular-nums">
                        {formatGoudDecimal(entry.debtAmountGoud)} Goud
                      </p>
                    </div>
                  </div>

                  <p className="text-slate-700 bg-white/90 border border-slate-200 rounded-xl px-3 py-2">
                    <strong>Rezon :</strong> {entry.reason}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">
                      Ajoute pa: <strong>{entry.addedByName}</strong>
                      {entry.resolvedAtLabel && ` · Regilarize: ${entry.resolvedAtLabel}`}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAktif && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUnblockSingle(entry)}
                          className="h-9 px-3.5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>
                            {isBusy
                              ? 'Ap trete...'
                              : '✅ Retire sou Lis Nwa (Debloke)'}
                          </span>
                        </button>
                      )}

                      {allowDelete && (rapidDeleteMode ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteSingle(entry)}
                          className="h-9 px-3.5 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Ap efase...' : '⚡ Efase Nèt'}</span>
                        </button>
                      ) : confirmDeleteId === entry.id ? (
                        <div className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-2 py-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteSingle(entry)}
                            className="h-7 px-2.5 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                          >
                            {isBusy ? '...' : 'Konfime Efase'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-7 px-2 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(entry.id)}
                          className="h-9 px-3 rounded-xl border border-red-200 bg-white hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Efase Nèt</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* C) REGULARIZATION APPOINTMENTS LIST */}
      {subSection === 'appointments' && (
        <div className="space-y-3">
          {filteredAppointments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-left text-xs text-slate-500">
              Poko gen okenn randevou regilarizasyon ki pran pou kounye a.
            </div>
          ) : (
            filteredAppointments.map((apt) => {
              const isBusy = busyIds.has(apt.id);
              return (
                <div
                  key={apt.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold ${
                            apt.status === 'Konfime'
                              ? 'bg-amber-100 text-amber-900'
                              : apt.status === 'Fini'
                                ? 'bg-emerald-100 text-[#137A4B]'
                                : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {apt.status === 'Konfime'
                            ? '📅 Konfime (Ap Tann Kliyan)'
                            : apt.status === 'Fini'
                              ? '✅ Randevou Fini'
                              : '❌ Anile'}
                        </span>
                        <span className="font-extrabold text-[#0B2241]">
                          📍 {apt.preferredBranch}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-[#0B2241] mt-1">{apt.fullName}</h4>
                      <p className="text-slate-600">
                        Tel: <strong>{apt.phone}</strong> · Dosye/CIN:{' '}
                        <strong>{apt.dossierOrCin}</strong>
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#0B2241] text-[#FACC15] px-3 py-2 text-right font-extrabold">
                      <p className="text-[11px]">{apt.appointmentDate}</p>
                      <p className="text-sm">{apt.appointmentTime}</p>
                    </div>
                  </div>

                  {apt.note && (
                    <p className="text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-2">
                      <strong>Nòt kliyan :</strong> {apt.note}
                    </p>
                  )}

                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    {apt.status === 'Konfime' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            markBusy(apt.id, true);
                            void updateBlacklistAppointmentStatus({
                              appointmentId: apt.id,
                              status: 'Fini',
                              agentName: staffName,
                            })
                              .then(() => onToast(`✅ Randevou ${apt.fullName} make kòm Fini.`))
                              .finally(() => markBusy(apt.id, false));
                          }}
                          className="h-9 px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold inline-flex items-center gap-1.5"
                        >
                          <CalendarCheck2 className="w-3.5 h-3.5" />
                          <span>✅ Make Fini</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            markBusy(apt.id, true);
                            void updateBlacklistAppointmentStatus({
                              appointmentId: apt.id,
                              status: 'Anile',
                              agentName: staffName,
                            })
                              .then(() => onToast(`Randevou ${apt.fullName} anile.`))
                              .finally(() => markBusy(apt.id, false));
                          }}
                          className="h-9 px-3 rounded-xl bg-white border border-red-200 text-red-700 hover:bg-red-50 font-bold inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Anile</span>
                        </button>
                      </>
                    )}
                    {allowDelete && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteAppointment(apt)}
                        className="h-9 px-3 rounded-xl border border-red-200 bg-white hover:bg-[#dc2626] text-[#dc2626] hover:text-white font-extrabold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isBusy ? '...' : 'Efase Randevou'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
