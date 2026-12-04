import React, { useCallback, useEffect, useState } from 'react';
import {
  deleteDoc,
  doc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  Eye,
  Filter,
  Landmark,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { deleteKanneSabotayByStaff } from '../lib/financialCounters';
import {
  deleteClientArchiveEntriesByUser,
  deleteClientIdArchiveEntry,
  deleteMultipleClientIdArchiveEntries,
} from '../lib/idArchive';
import {
  ADMIN_PAGE_SIZE_OPTIONS,
  DEFAULT_ADMIN_PAGE_SIZE,
  fetchServerPaginatedPage,
  invalidateScalabilityCache,
  type ScalableCollectionName,
  type ServerPageResult,
} from '../lib/scalability';
import {
  formatGoud,
  formatGoudDecimal,
  formatTimestampHaiti,
  generateClientCode,
  getKanneActivityStatus,
  isAdminEmail,
  type AgentContract,
  type BlockedSavingsReservation,
  type CaissesCounters,
  type ClientIdArchiveEntry,
  type DigitalReceipt,
  type InsuranceClaim,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanStatus,
  type LoyaltyOperation,
  type TournamentRegistration,
  type UserProfile,
} from '../types/fotres';

interface AdminScalableBrowserProps {
  caissesCounters: CaissesCounters;
  onInspectLoan: (app: LoanApplication) => void;
  onUpdateLoanStatus: (app: LoanApplication, nextStatus: LoanStatus) => Promise<void>;
  onSimulateThirtyDays: (app: LoanApplication) => Promise<void>;
  onSelectClientForAction: (
    client: UserProfile,
    targetTab: 'audit' | 'discipline' | 'loyalty'
  ) => void;
  onInspectInsurance: (claim: InsuranceClaim) => void;
  onInspectTournament: (reg: TournamentRegistration) => void;
  onInspectIdPhoto?: (entry: ClientIdArchiveEntry) => void;
  onToast: (msg: string) => void;
  refreshSignal?: number;
}

type AdminCollectionOption = {
  id: ScalableCollectionName;
  tableLabel: string;
  title: string;
  statuses: string[];
};

const COLLECTION_OPTIONS: AdminCollectionOption[] = [
  {
    id: 'loanApplications',
    tableLabel: 'demann_pre_yo',
    title: 'Demann Prè & Ide Biznis',
    statuses: [
      'ALL',
      'Ankou',
      '🎉 Kalifye pou Prè',
      '⏳ Pa Pase Tès la (Bloke 15 Jou)',
      'Apwouve',
      'Pa Kalifye',
    ],
  },
  {
    id: 'users',
    tableLabel: 'kliyan_yo',
    title: 'Kliyan & Manm Enskri (FMK)',
    statuses: ['ALL'],
  },
  {
    id: 'blockedSavings',
    tableLabel: 'epay_bloke_yo',
    title: 'Epay Bloke 10%',
    statuses: [
      'ALL',
      'Rezève pou Biwo',
      'Kontra Siyen (Aktif)',
      'Fini — Peye nan Biwo',
      'Anile',
    ],
  },
  {
    id: 'loyaltyOperations',
    tableLabel: 'operasyon_fidelite',
    title: 'Operasyon Fidelite (30 Pwen)',
    statuses: [
      'ALL',
      '⏳ Ap tann Verifikasyon Kòb',
      '✅ Kòb Konfime',
      '❌ Rejte — Pa gen Pwen',
      '↩️ Pwen Retire (Erè Ajan)',
    ],
  },
  {
    id: 'loanPayments',
    tableLabel: 'peman_pre_yo',
    title: 'Vèsman & Peman Anrejistre',
    statuses: ['ALL'],
  },
  {
    id: 'insuranceClaims',
    tableLabel: 'asirans_ti_machann',
    title: 'Reklamasyon Asirans',
    statuses: ['ALL', 'Ankou', 'Poz Prè', 'Apwouve Debousman', 'Pa Kalifye'],
  },
  {
    id: 'kanneSabotay',
    tableLabel: 'ti_kane_epay_lib',
    title: 'Ti Kanè Sabotay (120 Kaz)',
    statuses: ['ALL', 'Aktif', 'Konplete', 'Retire'],
  },
  {
    id: 'digitalReceipts',
    tableLabel: 'resi_dijital_yo',
    title: 'Resi Dijital (#RES-XXXX)',
    statuses: ['ALL'],
  },
  {
    id: 'agentContracts',
    tableLabel: 'kontra_ajan_biwo',
    title: 'Kontra Ajan Biwo yo',
    statuses: ['ALL'],
  },
  {
    id: 'adminIdArchive',
    tableLabel: 'achiv_pyes_idantite',
    title: 'Achiv Pyès ID (CIN · Lisans · Paspò)',
    statuses: ['ALL', 'CIN', 'Lisans Kondwi', 'Paspò'],
  },
  {
    id: 'tournamentRegistrations',
    tableLabel: 'tournoi_du_savoir',
    title: 'Patisipan Tournoi du Savoir',
    statuses: ['ALL', 'Ankou', 'Apwouve', 'Pa Kalifye'],
  },
];

export const AdminScalableBrowser: React.FC<AdminScalableBrowserProps> = ({
  caissesCounters,
  onInspectLoan,
  onUpdateLoanStatus,
  onSimulateThirtyDays,
  onSelectClientForAction,
  onInspectInsurance,
  onInspectTournament,
  onInspectIdPhoto,
  onToast,
  refreshSignal = 0,
}) => {
  const [selectedCollection, setSelectedCollection] =
    useState<ScalableCollectionName>('loanApplications');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_ADMIN_PAGE_SIZE);

  // Cursor stack: index 0 is null (first page), index i is the lastCursor of page i-1
  const [cursorStack, setCursorStack] = useState<
    Array<QueryDocumentSnapshot<DocumentData> | null>
  >([null]);
  const [pageIndex, setPageIndex] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageResult, setPageResult] = useState<ServerPageResult<unknown> | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKeys, setDeletingKeys] = useState<Set<string>>(() => new Set());
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [rapidDeleteMode, setRapidDeleteMode] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  const activeCollectionMeta =
    COLLECTION_OPTIONS.find((c) => c.id === selectedCollection) || COLLECTION_OPTIONS[0];

  const getRowId = useCallback((col: ScalableCollectionName, item: unknown): string => {
    if (col === 'users') return (item as UserProfile).uid;
    return (item as { id: string }).id;
  }, []);

  const setKeyBusy = useCallback((key: string, busy: boolean) => {
    setDeletingKeys((prev) => {
      const next = new Set(prev);
      if (busy) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const removeRowsLocally = useCallback(
    (col: ScalableCollectionName, removedIds: string[]) => {
      if (removedIds.length === 0) return;
      const removedSet = new Set(removedIds);
      setPageResult((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.filter((it) => !removedSet.has(getRowId(col, it)));
        const diff = prev.items.length - nextItems.length;
        return {
          ...prev,
          items: nextItems,
          totalMatchingCount:
            prev.totalMatchingCount !== null
              ? Math.max(0, prev.totalMatchingCount - diff)
              : null,
        };
      });
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        removedIds.forEach((id) => next.delete(id));
        return next;
      });
    },
    [getRowId]
  );

  const loadPage = useCallback(
    async (
      targetIndex: number,
      targetCursor: QueryDocumentSnapshot<DocumentData> | null,
      bypassCache = false
    ) => {
      setLoading(true);
      setErrorMsg(null);
      setSelectedRowIds(new Set());
      setConfirmDeleteKey(null);
      setConfirmBatchDelete(false);
      try {
        const res = await fetchServerPaginatedPage<unknown>({
          collectionName: selectedCollection,
          pageSize,
          cursor: targetCursor,
          searchTerm: appliedSearch,
          statusFilter,
          sortDirection,
          bypassCache,
        });
        setPageResult(res);
        setPageIndex(targetIndex);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erè pandan chajman pajinasyon sèvè a.';
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    },
    [selectedCollection, pageSize, appliedSearch, statusFilter, sortDirection]
  );

  // Reset to page 1 whenever filters/collection/search change
  useEffect(() => {
    setCursorStack([null]);
    void loadPage(0, null, false);
  }, [loadPage, refreshSignal]);

  const handleCollectionChange = (nextCol: ScalableCollectionName) => {
    setSelectedCollection(nextCol);
    setStatusFilter('ALL');
    setSelectedRowIds(new Set());
    setConfirmDeleteKey(null);
    setConfirmBatchDelete(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
  };

  const handleNextPage = () => {
    if (!pageResult?.hasMore || !pageResult.lastCursor || loading) return;
    const nextIdx = pageIndex + 1;
    const nextCursor = pageResult.lastCursor;
    setCursorStack((prev) => {
      const copy = prev.slice(0, nextIdx);
      copy[nextIdx] = nextCursor;
      return copy;
    });
    void loadPage(nextIdx, nextCursor, false);
  };

  const handlePrevPage = () => {
    if (pageIndex <= 0 || loading) return;
    const prevIdx = pageIndex - 1;
    const prevCursor = cursorStack[prevIdx] ?? null;
    void loadPage(prevIdx, prevCursor, false);
  };

  const handleForceRefresh = () => {
    invalidateScalabilityCache(selectedCollection);
    const currentCursor = cursorStack[pageIndex] ?? null;
    void loadPage(pageIndex, currentCursor, true);
    onToast('Done paj la rafrechi dirèkteman sou sèvè biwo a.');
  };

  const handleDeleteKanneRow = async (k: KanneSabotay) => {
    const key = `kanneSabotay:${k.id}`;
    setKeyBusy(key, true);
    try {
      await deleteKanneSabotayByStaff(k.id);
      setConfirmDeleteKey((prev) => (prev === key ? null : prev));
      invalidateScalabilityCache('kanneSabotay');
      removeRowsLocally('kanneSabotay', [k.id]);
      onToast(`🗑️ Kanè "${k.title}" (${k.userName}) efase nèt.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman Kanè a.');
    } finally {
      setKeyBusy(key, false);
    }
  };

  const handleDeleteArchiveRow = async (entry: ClientIdArchiveEntry) => {
    const key = `adminIdArchive:${entry.id}`;
    setKeyBusy(key, true);
    try {
      await deleteClientIdArchiveEntry(entry.id);
      setConfirmDeleteKey((prev) => (prev === key ? null : prev));
      invalidateScalabilityCache('adminIdArchive');
      removeRowsLocally('adminIdArchive', [entry.id]);
      onToast(`🗑️ Pyès ${entry.idType} (${entry.fullName}) efase nèt nan Achiv la.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman pyès idantite a.');
    } finally {
      setKeyBusy(key, false);
    }
  };

  const handleDeleteGenericRow = async (
    collectionName: ScalableCollectionName,
    docId: string,
    label: string
  ) => {
    const key = `${collectionName}:${docId}`;
    setKeyBusy(key, true);
    try {
      await deleteDoc(doc(db, collectionName, docId));
      if (collectionName === 'users') {
        await deleteClientArchiveEntriesByUser(docId);
        invalidateScalabilityCache('adminIdArchive');
      }
      setConfirmDeleteKey((prev) => (prev === key ? null : prev));
      invalidateScalabilityCache(collectionName);
      removeRowsLocally(collectionName, [docId]);
      onToast(`🗑️ Done "${label}" efase nèt nan sistèm nan.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman dosye a.');
    } finally {
      setKeyBusy(key, false);
    }
  };

  const handleBatchDeleteSelected = async () => {
    const targetIds = Array.from(selectedRowIds);
    if (targetIds.length === 0 || batchDeleting) return;
    setBatchDeleting(true);
    const col = selectedCollection;
    const succeeded: string[] = [];
    let failedCount = 0;

    try {
      if (col === 'adminIdArchive') {
        const res = await deleteMultipleClientIdArchiveEntries(targetIds);
        succeeded.push(...res.deletedIds);
        failedCount = res.failedCount;
      } else {
        const CHUNK_SIZE = 10;
        for (let i = 0; i < targetIds.length; i += CHUNK_SIZE) {
          const chunk = targetIds.slice(i, i + CHUNK_SIZE);
          const results = await Promise.allSettled(
            chunk.map(async (id) => {
              if (col === 'kanneSabotay') {
                await deleteKanneSabotayByStaff(id);
              } else {
                await deleteDoc(doc(db, col, id));
                if (col === 'users') {
                  await deleteClientArchiveEntriesByUser(id);
                }
              }
              return id;
            })
          );
          for (const r of results) {
            if (r.status === 'fulfilled') succeeded.push(r.value);
            else failedCount += 1;
          }
        }
        if (col === 'users') invalidateScalabilityCache('adminIdArchive');
      }

      if (succeeded.length > 0) {
        invalidateScalabilityCache(col);
        removeRowsLocally(col, succeeded);
      }
      setConfirmBatchDelete(false);

      if (failedCount > 0 && succeeded.length > 0) {
        onToast(
          `🗑️ ${succeeded.length} dosye efase nèt, men ${failedCount} pa t kapab efase.`
        );
      } else if (failedCount > 0) {
        onToast('Pa t kapab efase dosye yo. Verifye koneksyon oswa pèmisyon Admin.');
      } else {
        onToast(`🗑️ ${succeeded.length} dosye efase nèt yon sèl kou.`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Erè pandan efasman an gwoup la.');
    } finally {
      setBatchDeleting(false);
    }
  };

  const renderGenericDeleteAction = (
    collectionName: ScalableCollectionName,
    docId: string,
    label: string
  ) => {
    const key = `${collectionName}:${docId}`;
    const isBusy = deletingKeys.has(key);
    if (!rapidDeleteMode && confirmDeleteKey === key) {
      return (
        <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-1.5 py-0.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleDeleteGenericRow(collectionName, docId, label)}
            className="h-6 px-2 rounded bg-[#dc2626] text-white text-[10px] font-extrabold disabled:opacity-60"
          >
            {isBusy ? '...' : 'Konfime'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setConfirmDeleteKey(null)}
            className="h-6 px-1.5 rounded bg-white border border-slate-300 text-slate-700 text-[10px] font-bold"
          >
            Anile
          </button>
        </div>
      );
    }
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={() => {
          if (rapidDeleteMode) {
            void handleDeleteGenericRow(collectionName, docId, label);
          } else {
            setConfirmDeleteKey(key);
          }
        }}
        className="h-7 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
      >
        <Trash2 className="w-3 h-3" />
        <span>{isBusy ? '...' : rapidDeleteMode ? 'Efase 1-Klik' : 'Efase'}</span>
      </button>
    );
  };

  const formatRowDate = (createdAt: unknown) => {
    const dt = formatTimestampHaiti(createdAt);
    return dt ? `${dt.dateLabel} · ${dt.timeLabel}` : 'Kounye a';
  };

  const queryModeLabel =
    pageResult?.queryMode === 'search_client_code'
      ? 'Endèks Kòd Kliyan (id_kliyan)'
      : pageResult?.queryMode === 'search_phone'
        ? 'Endèks Telefòn (telefon)'
        : pageResult?.queryMode === 'search_email'
          ? 'Endèks Imèl'
          : pageResult?.queryMode === 'search_ticket'
            ? 'Endèks Tikè Tournoi'
            : 'Pajinasyon Sèvè pa Dat';

  const items = pageResult?.items || [];
  const currentPageRowIds = items.map((it) => getRowId(selectedCollection, it));
  const allOnPageSelected =
    currentPageRowIds.length > 0 && currentPageRowIds.every((id) => selectedRowIds.has(id));

  const toggleSelectAllOnPage = () => {
    setConfirmBatchDelete(false);
    if (allOnPageSelected) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(currentPageRowIds));
    }
  };

  const toggleSelectRow = (rowId: string) => {
    setConfirmBatchDelete(false);
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  return (
    <div className="space-y-4 no-print">
      {/* 1. Atomic 3-Caisses Financial Counters & High-Scalability Architecture Summary */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                Achitekti 1,000,000+ Kliyan · 3 Kès Atomik &amp; Endèks Rapid
              </h2>
              <p className="text-[11px] text-slate-500">
                Mizajou kontwa yo fèt otomatikman an tan reyèl ak konpresyon imaj otomatik pou vitès rapid.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#137A4B]">
              Endèks: telefon · id_kliyan · estati_peman · dat_enskripsyon
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[#0B2241]">
              Kach Mobil 3G/4G Aktif
            </span>
          </div>
        </div>

        {/* 3 Caisses Atomic Cards */}
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600">
                1. Kès Kapital Prè &amp; Operasyon / Pwofi
              </span>
              <Landmark className="w-4 h-4 text-[#0B2241]" />
            </div>
            <p className="text-lg font-extrabold text-[#0B2241] tabular-nums">
              {formatGoud(caissesCounters.caissePreTotalGoud)} G
            </p>
            <p className="text-[10px] text-slate-500 tabular-nums">
              {caissesCounters.loanRegistrationsCount} demann · {caissesCounters.approvedLoansCount}{' '}
              apwouve ({formatGoud(caissesCounters.totalDisbursedGoud)} G)
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-900">
                2. Kès Asirans Ti Machann
              </span>
              <ShieldCheck className="w-4 h-4 text-[#137A4B]" />
            </div>
            <p className="text-lg font-extrabold text-[#137A4B] tabular-nums">
              {formatGoud(caissesCounters.caisseAsiransTotalGoud)} G
            </p>
            <p className="text-[10px] text-emerald-800 tabular-nums">
              5% enskripsyon + 2% vèsman · {caissesCounters.insuranceClaimsCount} deklarasyon
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-900">
                3. Kès Depo Kliyan (Kanè, Epay Bloke &amp; Tournoi)
              </span>
              <Zap className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-lg font-extrabold text-[#0B2241] tabular-nums">
              {formatGoud(caissesCounters.caisseEpayTournoiTotalGoud)} G
            </p>
            <p className="text-[10px] text-amber-900 tabular-nums">
              {caissesCounters.blockedSavingsCount} kontra epay bloke ({formatGoud(caissesCounters.blockedSavingsAmountGoud)} G)
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#0B2241] text-white p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-300">
                Total Kliyan &amp; Ranbousman
              </span>
              <Users className="w-4 h-4 text-[#FACC15]" />
            </div>
            <p className="text-lg font-extrabold text-[#FACC15] tabular-nums">
              {caissesCounters.totalClientsCount.toLocaleString('en-US')} Kliyan
            </p>
            <p className="text-[10px] text-slate-300 tabular-nums">
              Ranbousman atomik: {formatGoud(caissesCounters.totalRepaymentsGoud)} G
            </p>
          </div>
        </div>
      </section>

      {/* 2. Server-Side Paginated Search & Filter Console (Strictly 20-50 rows per page) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0B2241]">
              Rechèch Rapid &amp; Pajinasyon Sèvè (20 – 50 Dosye pa Paj)
            </h3>
            <p className="text-[11px] text-slate-500">
              Baz done a pa janm chaje tout alafwa. Chwazi tab la, chèche pa telefòn oswa kòd{' '}
              <strong className="text-[#0B2241]">FMK-...</strong>, epi navige paj pa paj.
            </p>
          </div>

          <button
            type="button"
            onClick={handleForceRefresh}
            disabled={loading}
            className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B2241] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Rafrechi Sèvè</span>
          </button>
        </div>

        {/* Collection selector pills */}
        <div className="flex flex-wrap gap-1.5">
          {COLLECTION_OPTIONS.map((col) => {
            const active = col.id === selectedCollection;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => handleCollectionChange(col.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {col.title}
              </button>
            );
          })}
        </div>

        {/* Instant Search Bar + Status + Sort + Page Size */}
        <form onSubmit={handleSearchSubmit} className="grid sm:grid-cols-12 gap-2.5 items-center">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Telefòn (4448-4688), Kòd FMK-..., Imèl oswa TDS-..."
              className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium text-[#0B2241] focus:outline-none focus:border-[#0B2241]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                title="Efase rechèch la"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 px-3 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold whitespace-nowrap"
            >
              Chèche Kounye a
            </button>
          </div>

          <div className="sm:col-span-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                disabled={activeCollectionMeta.statuses.length <= 1}
                className="w-full h-10 pl-8 pr-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 disabled:bg-slate-100"
              >
                {activeCollectionMeta.statuses.map((st) => (
                  <option key={st} value={st}>
                    {st === 'ALL' ? 'Tout Estati' : st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <select
              value={sortDirection}
              onChange={(e) => setSortDirection(e.target.value as 'desc' | 'asc')}
              className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              <option value="desc">Pi Nouvo Anvan</option>
              <option value="asc">Pi Ansyen Anvan</option>
            </select>
          </div>

          <div className="sm:col-span-1">
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Kantite dosye pa paj"
              className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-[#0B2241] tabular-nums"
            >
              {ADMIN_PAGE_SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}/paj
                </option>
              ))}
            </select>
          </div>
        </form>

        {/* Query metadata bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 tabular-nums">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-[#0B2241]">
              Tab: <code>{activeCollectionMeta.tableLabel}</code>
            </span>
            <span>·</span>
            <span>{queryModeLabel}</span>
            {appliedSearch && (
              <>
                <span>·</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold">
                  Filtre: &quot;{appliedSearch}&quot;
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Total Korespondans:{' '}
              <strong className="text-[#0B2241]">
                {pageResult?.totalMatchingCount !== null &&
                pageResult?.totalMatchingCount !== undefined
                  ? pageResult.totalMatchingCount.toLocaleString('en-US')
                  : items.length}
              </strong>
            </span>
            <span>·</span>
            <span>
              Paj <strong>{pageIndex + 1}</strong> ({items.length} dosye)
            </span>
            <span>·</span>
            <span className="font-bold text-[#137A4B]">
              {pageResult?.fromCache ? 'Kach 3G/4G' : 'Sèvè Dirèk'} · {pageResult?.latencyMs ?? 0}ms
            </span>
          </div>
        </div>

        {pageResult?.usedFallbackQuery && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold">
            Nòt Rechèch: Rekèt la egzekite ak endèks segondè san okenn blòk.
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Paginated Results Table */}
        {loading && items.length === 0 ? (
          <div className="py-10 text-left text-xs font-semibold text-slate-500">
            Ap chaje paj la sou sèvè biwo a (maksimòm {pageSize} dosye)...
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 px-4 text-left text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
            Pa gen okenn dosye ki koresponn ak rechèch oswa filtè sa a nan paj sa a.
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Batch & Rapid Sequential Delete Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/90 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectAllOnPage}
                  className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-extrabold text-[#0B2241] inline-flex items-center gap-1.5"
                >
                  {allOnPageSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-[#137A4B]" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>
                    {allOnPageSelected
                      ? `Deseleksyone Tout (${currentPageRowIds.length})`
                      : `Chwazi Tout sou Paj sa a (${currentPageRowIds.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRapidDeleteMode((v) => !v);
                    setConfirmDeleteKey(null);
                  }}
                  className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                    rapidDeleteMode
                      ? 'bg-amber-500 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                  title="Efase younn dèyè lòt ak 1 sèl klik san tann konfimasyon"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {rapidDeleteMode ? '⚡ Mòd Efase 1-Klik: AKTIF' : '⚡ Mòd Efase 1-Klik'}
                  </span>
                </button>
              </div>

              {selectedRowIds.size > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {confirmBatchDelete ? (
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-2.5 py-1">
                      <span className="text-[11px] font-extrabold text-red-800">
                        Efase {selectedRowIds.size} dosye nèt?
                      </span>
                      <button
                        type="button"
                        disabled={batchDeleting}
                        onClick={() => void handleBatchDeleteSelected()}
                        className="h-7 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold disabled:opacity-60"
                      >
                        {batchDeleting ? 'Ap efase...' : 'Konfime Efase Tout'}
                      </button>
                      <button
                        type="button"
                        disabled={batchDeleting}
                        onClick={() => setConfirmBatchDelete(false)}
                        className="h-7 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                      >
                        Anile
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={batchDeleting}
                      onClick={() => {
                        if (rapidDeleteMode) {
                          void handleBatchDeleteSelected();
                        } else {
                          setConfirmBatchDelete(true);
                        }
                      }}
                      className="h-8 px-3.5 rounded-xl bg-[#dc2626] hover:bg-red-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {batchDeleting
                          ? 'Ap efase...'
                          : `🗑️ Efase Sa M Chwazi Yo Yon Sèl Kou (${selectedRowIds.size})`}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-[#0B2241] text-white">
                    <th className="py-2.5 px-3 w-10">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleSelectAllOnPage}
                        aria-label="Chwazi tout dosye sou paj sa a"
                        className="h-4 w-4 accent-[#FACC15] rounded cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-3 font-extrabold">Kòd / ID Kliyan</th>
                    <th className="py-2.5 px-3 font-extrabold">Non &amp; Biwo / Zòn</th>
                    <th className="py-2.5 px-3 font-extrabold">Telefòn</th>
                    <th className="py-2.5 px-3 font-extrabold">Detay / Montan</th>
                    <th className="py-2.5 px-3 font-extrabold">Estati</th>
                    <th className="py-2.5 px-3 font-extrabold">Dat Enskripsyon</th>
                    <th className="py-2.5 px-3 font-extrabold text-right">Aksyon</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {selectedCollection === 'loanApplications' &&
                    (items as LoanApplication[]).map((app) => {
                      const fmk = app.clientCode || generateClientCode(app.userId);
                      const checked = selectedRowIds.has(app.id);
                      return (
                        <tr key={app.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectRow(app.id)}
                              aria-label={`Chwazi ${app.fullName}`}
                              className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                            {fmk}
                            <p className="text-[10px] font-normal text-slate-400">{app.id.slice(0, 12)}</p>
                          </td>
                        <td className="py-2.5 px-3">
                          <p className="font-extrabold text-[#0B2241]">{app.fullName}</p>
                          <p className="text-[10px] text-slate-500">
                            {app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'} · {app.zone}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {app.phone}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <p className="font-extrabold text-[#0B2241]">{formatGoud(app.amount)} G</p>
                          <p className="text-[10px] text-slate-500">
                            {app.months} mwa · {app.paymentMethod}
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-[#0B2241] border border-slate-200 whitespace-nowrap">
                            {app.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          {formatRowDate(app.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onInspectLoan(app)}
                              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-[#0B2241] inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Gade</span>
                            </button>
                            {app.status === 'Ankou' && (
                              <button
                                type="button"
                                onClick={() => void onSimulateThirtyDays(app)}
                                className="h-7 px-2 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-bold"
                                title="Simile 30 Jou"
                              >
                                ⚡30j
                              </button>
                            )}
                            {app.status !== 'Apwouve' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateLoanStatus(app, 'Apwouve')}
                                className="h-7 px-2 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-bold"
                              >
                                Apwouve
                              </button>
                            )}
                            {renderGenericDeleteAction('loanApplications', app.id, app.fullName)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {selectedCollection === 'users' &&
                  (items as UserProfile[]).map((client) => {
                    const fmk = client.clientCode || generateClientCode(client.uid);
                    const checked = selectedRowIds.has(client.uid);
                    return (
                      <tr key={client.uid} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectRow(client.uid)}
                            aria-label={`Chwazi ${client.displayName}`}
                            className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                          {fmk}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-extrabold text-[#0B2241]">{client.displayName}</p>
                          <p className="text-[10px] text-slate-500">
                            {client.email} · {client.zone || 'Delmas 24'}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {client.phone || 'Pa mete'}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <p className="font-bold text-[#0B2241]">
                            Debloke: {formatGoud(client.totalLoanDisbursed)} G
                          </p>
                          <p className="text-[10px] text-[#137A4B] font-semibold">
                            Vèsman: {formatGoud(client.totalPaymentsMade)} G · Balans:{' '}
                            {formatGoud(client.walletBalance)} G
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#137A4B] border border-emerald-200">
                            {isAdminEmail(client.email) ? 'Admin' : 'Kliyan Aktif'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          {formatRowDate(client.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectClientForAction(client, 'audit')}
                              className="h-7 px-2.5 rounded-lg bg-[#137A4B] hover:bg-[#0f643d] text-white text-[11px] font-bold"
                            >
                              + Peman
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectClientForAction(client, 'discipline')}
                              className="h-7 px-2.5 rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-800 text-[11px] font-bold"
                            >
                              Avètisman
                            </button>
                            {renderGenericDeleteAction('users', client.uid, client.displayName)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {selectedCollection === 'blockedSavings' &&
                  (items as BlockedSavingsReservation[]).map((res) => {
                    const checked = selectedRowIds.has(res.id);
                    return (
                    <tr key={res.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(res.id)}
                          aria-label={`Chwazi ${res.fullName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {res.clientCode || generateClientCode(res.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{res.fullName}</p>
                        <p className="text-[10px] text-slate-500">{res.preferredBranch}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {res.phone}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-extrabold text-[#0B2241]">{formatGoud(res.amount)} G</p>
                        <p className="text-[10px] text-[#137A4B]">
                          {res.months} mwa · Retou: {formatGoud(res.totalReturn)} G
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#137A4B] border border-emerald-200 whitespace-nowrap">
                          {res.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(res.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-600 tabular-nums">
                            +{formatGoud(res.monthlyInterest)} G/mwa
                          </span>
                          {renderGenericDeleteAction('blockedSavings', res.id, res.fullName)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'loyaltyOperations' &&
                  (items as LoyaltyOperation[]).map((op) => {
                    const checked = selectedRowIds.has(op.id);
                    return (
                    <tr key={op.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(op.id)}
                          aria-label={`Chwazi ${op.userName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {generateClientCode(op.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{op.userName}</p>
                        <p className="text-[10px] text-slate-500">{op.operationType}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {op.phone || 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-extrabold text-[#0B2241]">{formatGoud(op.amount)} G</p>
                        <p className="text-[10px] text-slate-500">
                          {op.paymentMethod} · {op.transactionCode || 'San kòd'}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 whitespace-nowrap">
                          {op.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(op.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#0B2241]">
                            {op.verifiedByAgent || 'An atant'}
                          </span>
                          {renderGenericDeleteAction('loyaltyOperations', op.id, op.userName)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'loanPayments' &&
                  (items as LoanPayment[]).map((pay) => {
                    const checked = selectedRowIds.has(pay.id);
                    return (
                    <tr key={pay.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(pay.id)}
                          aria-label={`Chwazi ${pay.userName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {generateClientCode(pay.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{pay.userName}</p>
                        <p className="text-[10px] text-slate-500">{pay.userEmail}</p>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-bold text-slate-700 whitespace-nowrap">
                        {pay.method}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-extrabold text-[#137A4B]">{formatGoud(pay.amount)} G</p>
                        <p className="text-[10px] text-slate-500">{pay.category}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 whitespace-nowrap">
                          Tranch {pay.periodSlot}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(pay.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 max-w-[120px] truncate">
                            {pay.note || pay.recordedBy}
                          </span>
                          {renderGenericDeleteAction('loanPayments', pay.id, pay.userName)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'insuranceClaims' &&
                  (items as InsuranceClaim[]).map((claim) => {
                    const checked = selectedRowIds.has(claim.id);
                    return (
                    <tr key={claim.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(claim.id)}
                          aria-label={`Chwazi ${claim.userName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {claim.insuranceCode || generateClientCode(claim.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{claim.userName}</p>
                        <p className="text-[10px] text-slate-500">
                          {claim.hardshipType} · {claim.zone}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {claim.phone}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-bold text-[#0B2241]">
                          {claim.approvedAmount ? `${formatGoud(claim.approvedAmount)} G` : 'An evalyasyon'}
                        </p>
                        <p className="text-[10px] text-slate-500">Dat sinis: {claim.incidentDate}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-900 border border-sky-200 whitespace-nowrap">
                          {claim.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(claim.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectInsurance(claim)}
                            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-[#0B2241] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Gade</span>
                          </button>
                          {renderGenericDeleteAction('insuranceClaims', claim.id, claim.userName)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'kanneSabotay' &&
                  (items as KanneSabotay[]).map((k) => {
                    const activity = getKanneActivityStatus(k);
                    const key = `kanneSabotay:${k.id}`;
                    const isDeleting = deletingKeys.has(key);
                    const checked = selectedRowIds.has(k.id);
                    return (
                      <tr key={k.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectRow(k.id)}
                            aria-label={`Chwazi ${k.title}`}
                            className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                          {k.clientCode || generateClientCode(k.userId)}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-extrabold text-[#0B2241]">{k.title}</p>
                          <p className="text-[10px] text-slate-500">{k.userName}</p>
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                          {k.phone || 'N/A'}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <p className="font-extrabold text-[#10b981]">
                            Balans: {formatGoudDecimal(k.currentBalance)} G
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {k.filledCases}/{Math.max(1, Number(k.totalCases || 120))} kaz · {formatGoudDecimal(k.handAmount)} G/kaz{Number(k.managementFeesDeducted || 0) > 0 ? ` · Frè: -${formatGoudDecimal(k.managementFeesDeducted || 0)} G` : ''}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#137A4B] border border-emerald-200 whitespace-nowrap">
                            {k.status}
                          </span>
                          <p
                            className={`text-[10px] font-bold whitespace-nowrap ${
                              activity.severity === 'active'
                                ? 'text-[#10b981]'
                                : activity.severity === 'warn'
                                  ? 'text-amber-700'
                                  : 'text-[#dc2626]'
                            }`}
                          >
                            ⏳ {activity.inactivitySummary}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          <p className="font-bold text-[#0B2241]">Ouvè: {activity.openedAtLabel}</p>
                          <p className="text-[10px] text-slate-500">{k.lastAgentName || 'Sou sit la'}</p>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {!rapidDeleteMode && confirmDeleteKey === key ? (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-1.5 py-0.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleDeleteKanneRow(k)}
                                className="h-6 px-2 rounded bg-[#dc2626] text-white text-[10px] font-extrabold disabled:opacity-60"
                              >
                                {isDeleting ? '...' : 'Konfime'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteKey(null)}
                                className="h-6 px-1.5 rounded bg-white border border-slate-300 text-slate-700 text-[10px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => {
                                if (rapidDeleteMode) {
                                  void handleDeleteKanneRow(k);
                                } else {
                                  setConfirmDeleteKey(key);
                                }
                              }}
                              className="h-7 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{isDeleting ? '...' : rapidDeleteMode ? 'Efase 1-Klik' : 'Efase'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}

                {selectedCollection === 'digitalReceipts' &&
                  (items as DigitalReceipt[]).map((r) => {
                    const checked = selectedRowIds.has(r.id);
                    return (
                    <tr key={r.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(r.id)}
                          aria-label={`Chwazi ${r.receiptNumber}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {r.receiptNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{r.clientName}</p>
                        <p className="text-[10px] text-slate-500">{r.branch}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {r.clientPhone}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-extrabold text-[#10b981]">{formatGoudDecimal(r.amount)} G</p>
                        <p className="text-[10px] text-slate-500">{r.operationType}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-[#0B2241] whitespace-nowrap">
                          {r.loyaltyPoints}/30 Pwen
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {r.dateLabel} · {r.timeLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-600">{r.agentName}</span>
                          {renderGenericDeleteAction('digitalReceipts', r.id, `${r.receiptNumber} (${r.clientName})`)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'agentContracts' &&
                  (items as AgentContract[]).map((ag) => {
                    const checked = selectedRowIds.has(ag.id);
                    return (
                    <tr key={ag.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(ag.id)}
                          aria-label={`Chwazi ${ag.fullName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {ag.agentCode}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{ag.fullName}</p>
                        <p className="text-[10px] text-slate-500">{ag.branch}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {ag.phone}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-bold text-[#0B2241]">CIN: {ag.cinNumber}</p>
                        <p className="text-[10px] text-[#10b981]">
                          Salè: {formatGoud(ag.monthlySalaryGoud)} G/mwa
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#137A4B] border border-emerald-200 whitespace-nowrap">
                          {ag.faceVerified ? '✅ Sistèm Kontwòl Konfime' : 'An Atant'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {ag.signedAtLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Kontra Siyen</span>
                          {renderGenericDeleteAction('agentContracts', ag.id, ag.fullName)}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'adminIdArchive' &&
                  (items as ClientIdArchiveEntry[]).map((entry) => {
                    const key = `adminIdArchive:${entry.id}`;
                    const isDeleting = deletingKeys.has(key);
                    const checked = selectedRowIds.has(entry.id);
                    return (
                    <tr key={entry.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(entry.id)}
                          aria-label={`Chwazi ${entry.fullName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {entry.clientCode || generateClientCode(entry.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">{entry.fullName}</p>
                        <p className="text-[10px] text-slate-500">{entry.sourceModule}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {entry.phone || 'Pa mete'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          {entry.idPhotoPreview && (
                            <img
                              src={entry.idPhotoPreview}
                              alt={`Foto ${entry.idType}`}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-11 h-8 rounded object-cover border border-slate-200 bg-white shrink-0"
                            />
                          )}
                          <div>
                            <p className="font-bold text-[#0B2241]">{entry.idType}</p>
                            <p className="text-[10px] font-mono text-slate-500">
                              {entry.idNumber || 'San nimewo'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-[#137A4B] border border-emerald-200 whitespace-nowrap">
                          {entry.idVerificationStatus || 'Tann Verifikasyon'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(entry.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectIdPhoto?.(entry)}
                            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-[#0B2241] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Gade Foto</span>
                          </button>
                          {!rapidDeleteMode && confirmDeleteKey === key ? (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-1.5 py-0.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleDeleteArchiveRow(entry)}
                                className="h-6 px-2 rounded bg-[#dc2626] text-white text-[10px] font-extrabold disabled:opacity-60"
                              >
                                {isDeleting ? '...' : 'Konfime'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteKey(null)}
                                className="h-6 px-1.5 rounded bg-white border border-slate-300 text-slate-700 text-[10px] font-bold"
                              >
                                Anile
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => {
                                if (rapidDeleteMode) {
                                  void handleDeleteArchiveRow(entry);
                                } else {
                                  setConfirmDeleteKey(key);
                                }
                              }}
                              className="h-7 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-[#dc2626] text-[#dc2626] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{isDeleting ? '...' : rapidDeleteMode ? 'Efase 1-Klik' : 'Efase'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}

                {selectedCollection === 'tournamentRegistrations' &&
                  (items as TournamentRegistration[]).map((reg) => {
                    const checked = selectedRowIds.has(reg.id);
                    return (
                    <tr key={reg.id} className={checked ? 'bg-red-50/40' : 'hover:bg-slate-50/80'}>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectRow(reg.id)}
                          aria-label={`Chwazi ${reg.firstName} ${reg.lastName}`}
                          className="h-4 w-4 accent-[#dc2626] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular font-bold text-[#0B2241] whitespace-nowrap">
                        {reg.ticketCode || generateClientCode(reg.userId)}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-extrabold text-[#0B2241]">
                          {reg.firstName} {reg.lastName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {reg.grade} · {reg.address}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono-tabular text-slate-700 whitespace-nowrap">
                        {reg.phone}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <p className="font-bold text-[#0B2241]">{formatGoud(reg.feeAmount)} G</p>
                        <p className="text-[10px] text-slate-500">
                          {reg.paymentMethod} · {reg.transactionCode}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 whitespace-nowrap">
                          {reg.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                        {formatRowDate(reg.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectTournament(reg)}
                            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-[#0B2241] inline-flex items-center gap-1"
                          >
                            <ClipboardCheck className="w-3 h-3" />
                            <span>Gade</span>
                          </button>
                          {renderGenericDeleteAction(
                            'tournamentRegistrations',
                            reg.id,
                            `${reg.firstName} ${reg.lastName}`
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          </div>
        )}

        {/* Cursor Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-500 tabular-nums">
            Pajinasyon Sèvè Kouran (<code className="font-mono">startAfter</code>) · Maksimòm{' '}
            <strong>{pageSize}</strong> dosye chaje pa rekèt.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={pageIndex === 0 || loading}
              className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-[#0B2241] flex items-center gap-1 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Paj Anvan</span>
            </button>
            <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-extrabold text-[#0B2241] tabular-nums">
              Paj {pageIndex + 1}
            </span>
            <button
              type="button"
              onClick={handleNextPage}
              disabled={!pageResult?.hasMore || loading}
              className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] disabled:bg-slate-300 text-[#FACC15] disabled:text-slate-500 text-xs font-extrabold flex items-center gap-1 whitespace-nowrap"
            >
              <span>Pwochen Paj</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
