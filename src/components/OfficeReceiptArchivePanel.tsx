import React, { useMemo, useState } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import {
  Calendar,
  Clock,
  Eye,
  FileImage,
  Loader2,
  Lock,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { releaseRegisteredIdOnDelete } from '../lib/idRegistry';
import { isValidReceiptImageString } from '../lib/officeReceiptArchive';
import {
  EMPTY_CAISSES_COUNTERS,
  formatTimestampHaiti,
  getAppTimestampMs,
  normalizePhoneDigits,
  normalizeTransactionCode,
  type CaissesCounters,
  type LoanApplication,
  type LoanPayment,
  type LoyaltyOperation,
  type OfficeReceiptArchiveEntry,
  type OfficeReceiptArchiveSourceModule,
  type TournamentRegistration,
} from '../types/fotres';

interface OfficeReceiptArchivePanelProps {
  archiveEntries: OfficeReceiptArchiveEntry[];
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  tournamentRegistrations?: TournamentRegistration[];
  tournamentCount?: number;
  loyaltyOperations?: LoyaltyOperation[];
  caissesCounters?: CaissesCounters;
  canDelete?: boolean;
  onShowToast?: (message: string) => void;
}

interface MergedReceiptRow {
  rowKey: string;
  archiveDocId?: string;
  sourceCollection?: 'loanApplications' | 'tournamentRegistrations' | 'loyaltyOperations';
  sourceDocId?: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  loanCode: string;
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode: string;
  receiptPhotoPreview: string;
  housePhotoPreview?: string;
  businessPhotoPreview?: string;
  fieldAgentCode?: string;
  fieldAgentZone?: string;
  fieldHomeAddress?: string;
  fieldBusinessAddress?: string;
  fieldRecommendation?: string;
  sourceModule: OfficeReceiptArchiveSourceModule;
  paymentDateLabel: string;
  paymentTimeLabel: string;
  sortMs: number;
  isPermanentArchive: boolean;
}

function toTimestampMs(val: unknown): number {
  return getAppTimestampMs(val);
}

export const OfficeReceiptArchivePanel: React.FC<OfficeReceiptArchivePanelProps> = ({
  archiveEntries,
  loanApplications,
  loanPayments,
  tournamentRegistrations = [],
  tournamentCount = 0,
  loyaltyOperations = [],
  caissesCounters = EMPTY_CAISSES_COUNTERS,
  canDelete = false,
  onShowToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<'ALL' | 'MonCash' | 'Natcash'>('ALL');
  const [inspectedRow, setInspectedRow] = useState<MergedReceiptRow | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [deletingRowKeys, setDeletingRowKeys] = useState<Set<string>>(() => new Set());
  const [deletedRowKeys, setDeletedRowKeys] = useState<Set<string>>(() => new Set());

  const mergedRows = useMemo<MergedReceiptRow[]>(() => {
    const rows: MergedReceiptRow[] = [];
    const seenSourceIds = new Set<string>();
    const seenTxNorms = new Set<string>();

    for (const item of archiveEntries) {
      if (item.sourceRecordId) seenSourceIds.add(item.sourceRecordId);
      const normTx = normalizeTransactionCode(item.transactionCode);
      if (normTx.length >= 6) seenTxNorms.add(normTx);

      const fallbackTs = formatTimestampHaiti(item.createdAt);
      const sourceCol: MergedReceiptRow['sourceCollection'] =
        item.sourceModule === 'Tournoi du Savoir'
          ? 'tournamentRegistrations'
          : item.sourceModule === 'Fidelite'
            ? 'loyaltyOperations'
            : 'loanApplications';
      rows.push({
        rowKey: `arch_${item.id}`,
        archiveDocId: item.id,
        sourceCollection: item.sourceRecordId ? sourceCol : undefined,
        sourceDocId: item.sourceRecordId || undefined,
        fullName: item.fullName || 'Kliyan Fòtres',
        phone: item.phone || 'Pa gen telefòn',
        phoneNormalized: item.phoneNormalized || normalizePhoneDigits(item.phone || ''),
        loanCode: item.loanCode || item.clientCode || 'FMK-DOSYE',
        paymentMethod: item.paymentMethod === 'Natcash' ? 'Natcash' : 'MonCash',
        transactionCode: item.transactionCode || 'Poko antre',
        receiptPhotoPreview: isValidReceiptImageString(item.receiptPhotoPreview)
          ? item.receiptPhotoPreview
          : '',
        housePhotoPreview: isValidReceiptImageString(item.housePhotoPreview)
          ? item.housePhotoPreview
          : '',
        businessPhotoPreview: isValidReceiptImageString(item.businessPhotoPreview)
          ? item.businessPhotoPreview
          : '',
        fieldAgentCode: item.fieldAgentCode || '',
        fieldAgentZone: item.fieldAgentZone || '',
        fieldHomeAddress: item.fieldHomeAddress || '',
        fieldBusinessAddress: item.fieldBusinessAddress || '',
        fieldRecommendation: item.fieldRecommendation || '',
        sourceModule: item.sourceModule || 'Demann Prè',
        paymentDateLabel: item.paymentDateLabel || fallbackTs?.dateLabel || 'Dat anrejistre',
        paymentTimeLabel: item.paymentTimeLabel || fallbackTs?.timeLabel || '',
        sortMs: toTimestampMs(item.updatedAt) || toTimestampMs(item.createdAt),
        isPermanentArchive: true,
      });
    }

    for (const app of loanApplications) {
      if (app.paymentMethod !== 'MonCash' && app.paymentMethod !== 'Natcash') continue;
      if (app.transactionCode === 'BIWO_KACH_157_50G') continue;
      const normTx = normalizeTransactionCode(app.transactionCode || '');
      if (seenSourceIds.has(app.id) || (normTx.length >= 6 && seenTxNorms.has(normTx))) {
        continue;
      }
      if (normTx.length >= 6) seenTxNorms.add(normTx);
      seenSourceIds.add(app.id);

      const haitiTs = formatTimestampHaiti(app.createdAt);
      rows.push({
        rowKey: `loan_${app.id}`,
        sourceCollection: 'loanApplications',
        sourceDocId: app.id,
        fullName: app.fullName || 'Kliyan Fòtres',
        phone: app.phone || 'Pa gen telefòn',
        phoneNormalized: app.phoneNormalized || normalizePhoneDigits(app.phone || ''),
        loanCode: app.clientCode || app.officeReceiptNumber || app.id,
        paymentMethod: app.paymentMethod,
        transactionCode: app.transactionCode || 'Poko antre',
        receiptPhotoPreview: isValidReceiptImageString(app.receiptPhotoPreview)
          ? app.receiptPhotoPreview
          : '',
        sourceModule: app.type === 'business_idea' ? 'Ide Biznis' : 'Demann Prè',
        paymentDateLabel: haitiTs?.dateLabel || 'Dosye anvan',
        paymentTimeLabel: haitiTs?.timeLabel || '',
        sortMs: toTimestampMs(app.createdAt),
        isPermanentArchive: false,
      });
    }

    for (const reg of tournamentRegistrations) {
      if (reg.paymentMethod !== 'MonCash' && reg.paymentMethod !== 'Natcash') continue;
      const normTx = normalizeTransactionCode(reg.transactionCode || '');
      if (seenSourceIds.has(reg.id) || (normTx.length >= 6 && seenTxNorms.has(normTx))) {
        continue;
      }
      if (normTx.length >= 6) seenTxNorms.add(normTx);
      seenSourceIds.add(reg.id);

      const haitiTs = formatTimestampHaiti(reg.createdAt);
      rows.push({
        rowKey: `tour_${reg.id}`,
        sourceCollection: 'tournamentRegistrations',
        sourceDocId: reg.id,
        fullName: `${reg.firstName || ''} ${reg.lastName || ''}`.trim() || 'Patisipan Tournoi',
        phone: reg.phone || 'Pa gen telefòn',
        phoneNormalized: normalizePhoneDigits(reg.phone || ''),
        loanCode: reg.ticketCode || reg.id,
        paymentMethod: reg.paymentMethod,
        transactionCode: reg.transactionCode || 'Poko antre',
        receiptPhotoPreview: isValidReceiptImageString(reg.receiptPhotoPreview)
          ? reg.receiptPhotoPreview
          : '',
        sourceModule: 'Tournoi du Savoir',
        paymentDateLabel: haitiTs?.dateLabel || 'Dosye anvan',
        paymentTimeLabel: haitiTs?.timeLabel || '',
        sortMs: toTimestampMs(reg.createdAt),
        isPermanentArchive: false,
      });
    }

    for (const op of loyaltyOperations) {
      if (op.paymentMethod !== 'MonCash' && op.paymentMethod !== 'Natcash') continue;
      const normTx = normalizeTransactionCode(op.transactionCode || '');
      if (
        (op.sourceRefId && seenSourceIds.has(op.sourceRefId)) ||
        seenSourceIds.has(op.id) ||
        (normTx.length >= 6 && seenTxNorms.has(normTx))
      ) {
        continue;
      }
      if (!isValidReceiptImageString(op.receiptPhotoPreview)) continue;
      if (normTx.length >= 6) seenTxNorms.add(normTx);

      const haitiTs = formatTimestampHaiti(op.createdAt);
      rows.push({
        rowKey: `loy_${op.id}`,
        sourceCollection: 'loyaltyOperations',
        sourceDocId: op.id,
        fullName: op.userName || 'Kliyan Fidelite',
        phone: op.phone || 'Pa gen telefòn',
        phoneNormalized: normalizePhoneDigits(op.phone || ''),
        loanCode: op.sourceRefId || op.id,
        paymentMethod: op.paymentMethod,
        transactionCode: op.transactionCode || 'Poko antre',
        receiptPhotoPreview: op.receiptPhotoPreview,
        sourceModule: 'Fidelite',
        paymentDateLabel: haitiTs?.dateLabel || 'Dosye anvan',
        paymentTimeLabel: haitiTs?.timeLabel || '',
        sortMs: toTimestampMs(op.createdAt),
        isPermanentArchive: false,
      });
    }

    return rows
      .filter((r) => !deletedRowKeys.has(r.rowKey))
      .sort((a, b) => b.sortMs - a.sortMs);
  }, [archiveEntries, loanApplications, tournamentRegistrations, loyaltyOperations, deletedRowKeys]);

  const handleDeleteRow = async (row: MergedReceiptRow) => {
    if (!canDelete || deletingRowKeys.has(row.rowKey)) return;
    setDeletingRowKeys((prev) => {
      const next = new Set(prev);
      next.add(row.rowKey);
      return next;
    });
    try {
      if (row.archiveDocId) {
        await deleteDoc(doc(db, 'officeReceiptArchive', row.archiveDocId));
      }
      if (row.sourceCollection && row.sourceDocId) {
        const existsInSource =
          row.sourceCollection === 'loanApplications'
            ? loanApplications.find((a) => a.id === row.sourceDocId)
            : row.sourceCollection === 'tournamentRegistrations'
              ? tournamentRegistrations.find((t) => t.id === row.sourceDocId)
              : loyaltyOperations.find((l) => l.id === row.sourceDocId);
        if (existsInSource) {
          await deleteDoc(doc(db, row.sourceCollection, row.sourceDocId));
          if (row.sourceCollection === 'loanApplications') {
            await releaseRegisteredIdOnDelete(
              existsInSource as LoanApplication,
              loanApplications.filter((a) => a.id !== row.sourceDocId)
            );
          }
        }
      }
      setDeletedRowKeys((prev) => {
        const next = new Set(prev);
        next.add(row.rowKey);
        return next;
      });
      if (inspectedRow?.rowKey === row.rowKey) {
        setInspectedRow(null);
        setZoomed(false);
      }
      onShowToast?.(`🗑️ Resi tès « ${row.fullName} » efase nèt nan Baz Achiv Biwo a.`);
    } catch (err) {
      onShowToast?.(
        err instanceof Error
          ? `Pa t kapab efase resi a: ${err.message}`
          : 'Erè pandan sipresyon resi a nan baz achiv la.'
      );
    } finally {
      setDeletingRowKeys((prev) => {
        const next = new Set(prev);
        next.delete(row.rowKey);
        return next;
      });
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const qDigits = normalizePhoneDigits(searchTerm);
    const qTx = normalizeTransactionCode(searchTerm);

    return mergedRows.filter((row) => {
      if (methodFilter !== 'ALL' && row.paymentMethod !== methodFilter) return false;
      if (!q) return true;

      const nameMatch = row.fullName.toLowerCase().includes(q);
      const phoneMatch =
        row.phone.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && row.phoneNormalized.includes(qDigits));
      const txMatch =
        row.transactionCode.toLowerCase().includes(q) ||
        (qTx.length >= 3 && normalizeTransactionCode(row.transactionCode).includes(qTx));
      const loanCodeMatch = row.loanCode.toLowerCase().includes(q);

      return nameMatch || phoneMatch || txMatch || loanCodeMatch;
    });
  }, [mergedRows, searchTerm, methodFilter]);

  const totalPhotosArchived = useMemo(
    () => mergedRows.filter((r) => Boolean(r.receiptPhotoPreview)).length,
    [mergedRows]
  );

  const totalSiteRegistrationsCount = useMemo(() => {
    const tCount = Math.max(tournamentRegistrations.length, tournamentCount);
    return Math.max(
      loanApplications.length + tCount,
      caissesCounters.loanRegistrationsCount + tCount
    );
  }, [loanApplications.length, tournamentRegistrations.length, tournamentCount, caissesCounters.loanRegistrationsCount]);

  const totalMobilePaymentsCount = useMemo(() => {
    const onlineTxCount = mergedRows.length;
    const directLedgerMobileCount = loanPayments.filter(
      (p) => p.method === 'MonCash' || p.method === 'Natcash'
    ).length;
    return Math.max(onlineTxCount, directLedgerMobileCount);
  }, [mergedRows.length, loanPayments]);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5 text-left">
      {/* Header & Non-Deletable Notice */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0b3c5d] text-[#f39c12] flex items-center justify-center shrink-0">
            <FileImage className="w-5 h-5" />
          </div>
          <div className="text-left space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-[#137A4B]">
              <Lock className="w-3 h-3" />
              <span>Baz Achiv Biwo · Prèv Pèman Pèmanan</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B2241] text-left">
              Achiv Foto Tranzaksyon (MonCash &amp; Natcash)
            </h2>
            <p className="text-xs text-slate-600 text-left max-w-2xl">
              Tout foto resi pèman MonCash ak Natcash kliyan yo voye yo anrejistre otomatikman nan
              Baz Achiv Biwo a pou toutan. Ajan yo ka verifye foto a ak kòd tranzaksyon an, san
              jamè efase anyen ni wè balans kont yo.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-bold text-[#0B2241] shrink-0">
          <ShieldCheck className="w-4 h-4 text-[#137A4B]" />
          <span>
            {canDelete
              ? 'Achiv Biwo · Netwayaj Resi Tès Admin Otorize'
              : 'Achiv Pwoteje · 0 Efasman Otorize'}
          </span>
        </div>
      </div>

      {/* Counts Only Summary Cards (Zero MonCash/Natcash Balances) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
          <p className="text-[11px] font-bold text-slate-500 text-left">
            Foto Resi nan Baz Achiv Biwo a
          </p>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums mt-1 text-left">
            {totalPhotosArchived.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 text-left">
            Total tranzaksyon anrejistre : {mergedRows.length.toLocaleString('en-US')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
          <p className="text-[11px] font-bold text-slate-500 text-left">
            Kantite Enskripsyon sou Sit la
          </p>
          <p className="text-2xl font-extrabold text-[#0B2241] tabular-nums mt-1 text-left">
            {totalSiteRegistrationsCount.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 text-left">
            Demann Prè, Ide Biznis &amp; Tournoi
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-left">
          <p className="text-[11px] font-bold text-[#137A4B] text-left">
            Kantite Pèman MonCash / Natcash
          </p>
          <p className="text-2xl font-extrabold text-[#137A4B] tabular-nums mt-1 text-left">
            {totalMobilePaymentsCount.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5 text-left">
            Kantite sèlman · San afiche okenn balans kont
          </p>
        </div>
      </div>

      {/* Search Bar & Method Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Chèche rapid pa Non Kliyan, Telefòn, Kòd Tranzaksyon oswa Kòd Prè..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-[#0B2241] focus:border-[#0b3c5d] focus:outline-none text-left"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(
            [
              { id: 'ALL', label: `Tout (${mergedRows.length})` },
              {
                id: 'MonCash',
                label: `MonCash (${mergedRows.filter((r) => r.paymentMethod === 'MonCash').length})`,
              },
              {
                id: 'Natcash',
                label: `Natcash (${mergedRows.filter((r) => r.paymentMethod === 'Natcash').length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setMethodFilter(f.id)}
              className={`h-10 px-3.5 rounded-xl text-xs font-extrabold border transition-colors ${
                methodFilter === f.id
                  ? 'bg-[#0b3c5d] text-[#f39c12] border-[#0b3c5d]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Left-Aligned Client Transactions List */}
      {filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-left text-xs sm:text-sm text-slate-600">
          Poko gen okenn tranzaksyon oswa foto resi ki koresponn ak rechèch ou a.
        </div>
      ) : (
        <div className="space-y-3 text-left">
          {filteredRows.map((row) => (
            <div
              key={row.rowKey}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors text-left"
            >
              <div className="space-y-1.5 text-left min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-left">
                  <span className="text-sm sm:text-base font-extrabold text-[#0B2241] inline-flex items-center gap-1.5">
                    <User className="w-4 h-4 text-[#0b3c5d] shrink-0" />
                    <span>{row.fullName}</span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                      row.paymentMethod === 'MonCash'
                        ? 'bg-red-100 text-red-800 border border-red-200'
                        : 'bg-sky-100 text-sky-900 border border-sky-200'
                    }`}
                  >
                    {row.paymentMethod}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                    {row.sourceModule}
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-1 text-xs text-slate-700 text-left">
                  <div className="text-left">
                    <span className="text-slate-500 font-semibold">Telefòn :</span>{' '}
                    <span className="font-bold text-[#0B2241] tabular-nums">{row.phone}</span>
                  </div>
                  <div className="text-left">
                    <span className="text-slate-500 font-semibold">Kòd Tranzaksyon :</span>{' '}
                    <span className="font-mono font-extrabold text-[#137A4B]">
                      {row.transactionCode}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-slate-500 font-semibold">Kòd Prè :</span>{' '}
                    <span className="font-mono font-extrabold text-[#0B2241]">{row.loanCode}</span>
                  </div>
                  <div className="text-left">
                    <span className="text-slate-500 font-semibold">Dat / Lè :</span>{' '}
                    <span className="font-bold text-slate-800">
                      {row.paymentDateLabel}
                      {row.paymentTimeLabel ? ` · ${row.paymentTimeLabel}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 text-left">
                {row.receiptPhotoPreview || row.housePhotoPreview ? (
                  <button
                    type="button"
                    onClick={() => {
                      setZoomed(false);
                      setInspectedRow(row);
                    }}
                    className="h-10 px-4 rounded-xl bg-[#0b3c5d] hover:bg-[#0B2241] text-[#f39c12] text-xs font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <span>
                      {row.sourceModule === 'Ankèt Teren' || (row.housePhotoPreview && row.businessPhotoPreview)
                        ? 'Wè Foto Ankèt (2)'
                        : 'Wè Foto Resi a'}
                    </span>
                  </button>
                ) : (
                  <span className="h-10 px-3.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs font-bold inline-flex items-center">
                    Pa gen foto resi
                  </span>
                )}

                {canDelete && (
                  <button
                    type="button"
                    disabled={deletingRowKeys.has(row.rowKey)}
                    onClick={() => void handleDeleteRow(row)}
                    aria-label={`Efase resi ${row.fullName}`}
                    className="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    {deletingRowKeys.has(row.rowKey) ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{deletingRowKeys.has(row.rowKey) ? 'Ap efase...' : 'Efase'}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Large Full-Screen Receipt Inspection Modal */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Resi Pèman ${inspectedRow.fullName}`}
        >
          <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col overflow-hidden text-left">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#0b3c5d] text-white text-left">
              <div className="min-w-0 text-left">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#f39c12] text-left">
                  Baz Achiv Biwo · Verifikasyon Foto Resi Pèman
                </p>
                <h3 className="text-base sm:text-lg font-extrabold truncate text-left">
                  {inspectedRow.fullName} — {inspectedRow.paymentMethod}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  <span>{zoomed ? 'Gwosè Nòmal' : 'Zoom Foto a'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectedRow(null);
                    setZoomed(false);
                  }}
                  aria-label="Fèmen"
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Side-by-Side Comparison Banner */}
            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
              <div className="rounded-xl bg-emerald-50 border-2 border-emerald-300 p-3 text-left">
                <p className="text-[10px] font-extrabold uppercase text-[#137A4B] text-left">
                  Kòd Tranzaksyon Kliyan Antre
                </p>
                <p className="text-base font-mono font-extrabold text-[#0B2241] mt-0.5 break-all text-left">
                  {inspectedRow.transactionCode}
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3 text-left">
                <p className="text-[10px] font-bold uppercase text-slate-500 text-left">
                  Metòd &amp; Kòd Prè
                </p>
                <p className="text-xs font-extrabold text-[#0B2241] mt-0.5 text-left">
                  {inspectedRow.paymentMethod} ·{' '}
                  <span className="font-mono">{inspectedRow.loanCode}</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 text-left">
                  {inspectedRow.sourceModule}
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3 text-left">
                <p className="text-[10px] font-bold uppercase text-slate-500 text-left inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Kliyan &amp; Telefòn
                </p>
                <p className="text-xs font-extrabold text-[#0B2241] mt-0.5 text-left">
                  {inspectedRow.fullName}
                </p>
                <p className="text-xs font-bold text-slate-600 tabular-nums text-left">
                  {inspectedRow.phone}
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3 text-left">
                <p className="text-[10px] font-bold uppercase text-slate-500 text-left inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Dat &amp; Lè Pèman
                </p>
                <p className="text-xs font-extrabold text-[#0B2241] mt-0.5 text-left">
                  {inspectedRow.paymentDateLabel}
                </p>
                {inspectedRow.paymentTimeLabel && (
                  <p className="text-[11px] text-slate-600 mt-0.5 inline-flex items-center gap-1 text-left">
                    <Clock className="w-3 h-3" />
                    <span>{inspectedRow.paymentTimeLabel}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Field Investigation Metadata Banner (if Ankèt Teren) */}
            {(inspectedRow.fieldAgentCode || inspectedRow.fieldHomeAddress || inspectedRow.fieldBusinessAddress) && (
              <div className="px-4 sm:px-5 py-3 bg-sky-50 border-b border-sky-200 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-left">
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-700 block">Anketè Teren</span>
                  <strong className="text-[#0B2241]">
                    {inspectedRow.fieldAgentCode || 'AJAN'} {inspectedRow.fieldAgentZone ? `(${inspectedRow.fieldAgentZone})` : ''}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-700 block">Adrès Kay Kliyan</span>
                  <strong className="text-[#0B2241]">{inspectedRow.fieldHomeAddress || 'Pa gen detay'}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-700 block">Kote Biznis la</span>
                  <strong className="text-[#0B2241]">{inspectedRow.fieldBusinessAddress || 'Pa gen detay'}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-sky-700 block">Rekòmandasyon</span>
                  <strong className="text-[#137A4B]">{inspectedRow.fieldRecommendation || 'Ankèt Teren'}</strong>
                </div>
              </div>
            )}

            {/* Large Image Canvas */}
            <div className="flex-1 overflow-auto bg-slate-900/95 p-4 flex items-center justify-start">
              {inspectedRow.housePhotoPreview && inspectedRow.businessPhotoPreview ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full text-left">
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold text-amber-300 text-left">🏠 Kamera #1 : Foto Kay Kliyan an</p>
                    <img
                      src={inspectedRow.housePhotoPreview}
                      alt={`Foto kay ${inspectedRow.fullName}`}
                      referrerPolicy="no-referrer"
                      className="max-h-[55vh] w-full rounded-xl shadow-lg bg-white object-contain"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-extrabold text-emerald-300 text-left">🏪 Kamera #2 : Foto Biznis / Kote l Vann nan</p>
                    <img
                      src={inspectedRow.businessPhotoPreview}
                      alt={`Foto biznis ${inspectedRow.fullName}`}
                      referrerPolicy="no-referrer"
                      className="max-h-[55vh] w-full rounded-xl shadow-lg bg-white object-contain"
                    />
                  </div>
                </div>
              ) : (
                <img
                  src={inspectedRow.receiptPhotoPreview || inspectedRow.housePhotoPreview}
                  alt={`Foto resi ${inspectedRow.paymentMethod} - ${inspectedRow.fullName}`}
                  referrerPolicy="no-referrer"
                  className={`rounded-xl shadow-lg bg-white transition-transform duration-200 ${
                    zoomed
                      ? 'max-h-none w-auto max-w-none scale-125 sm:scale-150 origin-top-left'
                      : 'max-h-[62vh] w-auto max-w-full object-contain'
                  }`}
                />
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-left">
              <p className="text-[11px] text-slate-600 font-semibold text-left">
                Konpare nimewo ki sou foto resi a ak kòd{' '}
                <strong className="font-mono text-[#0B2241]">
                  {inspectedRow.transactionCode}
                </strong>{' '}
                an.
              </p>
              <button
                type="button"
                onClick={() => {
                  setInspectedRow(null);
                  setZoomed(false);
                }}
                className="h-9 px-4 rounded-xl bg-[#0B2241] text-[#FACC15] text-xs font-extrabold"
              >
                Fèmen Foto a
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
