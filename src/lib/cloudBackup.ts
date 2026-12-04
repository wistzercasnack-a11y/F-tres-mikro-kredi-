import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  getHaitiTimeInfo,
  isAdminEmail,
  type CaissesCounters,
  type CloudBackupRecord,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type OfficeReceiptArchiveEntry,
  type SolMembership,
  type SolPayment,
  type UserProfile,
} from '../types/fotres';

const LAST_BACKUP_STORAGE_KEY = 'fotres_last_silent_cloud_backup_date';

export function buildCloudBackupRecord(params: {
  users: UserProfile[];
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  kanneList: KanneSabotay[];
  solMemberships: SolMembership[];
  solPayments: SolPayment[];
  officeReceiptArchive: OfficeReceiptArchiveEntry[];
  caissesCounters: CaissesCounters;
  trigger: 'nightly_auto' | 'manual_admin';
}): CloudBackupRecord {
  const haiti = getHaitiTimeInfo();
  const id = `backup_${haiti.dateKey}`;
  const adminEmail = (auth.currentUser?.email || 'fotresmikrokredi@gmail.com').slice(0, 120);

  const summaryObject = {
    dateKey: haiti.dateKey,
    dateLabel: haiti.dateLabel,
    timeLabel: haiti.timeLabel,
    trigger: params.trigger,
    totals: {
      clients: params.users.length,
      loans: params.loanApplications.length,
      approvedLoans: params.loanApplications.filter((l) => l.status === 'Apwouve').length,
      payments: params.loanPayments.length,
      kanneSabotay: params.kanneList.length,
      solMemberships: params.solMemberships.length,
      solPayments: params.solPayments.length,
      receiptArchive: params.officeReceiptArchive.length,
    },
    caisses: {
      caissePreTotalGoud: params.caissesCounters.caissePreTotalGoud,
      caisseAsiransTotalGoud: params.caissesCounters.caisseAsiransTotalGoud,
      caisseEpayTournoiTotalGoud: params.caissesCounters.caisseEpayTournoiTotalGoud,
      totalDisbursedGoud: params.caissesCounters.totalDisbursedGoud,
      totalRepaymentsGoud: params.caissesCounters.totalRepaymentsGoud,
    },
    recentLoans: params.loanApplications.slice(0, 20).map((l) => ({
      id: l.id,
      clientCode: l.clientCode || '',
      fullName: l.fullName,
      amount: l.amount,
      status: l.status,
      transactionCode: l.transactionCode,
    })),
    recentSolMembers: params.solMemberships.slice(0, 20).map((s) => ({
      id: s.id,
      planId: s.planId,
      seatNumber: s.seatNumber,
      fullName: s.fullName,
      daysPaidCount: s.daysPaidCount,
      totalPaidGoud: s.totalPaidGoud,
    })),
  };

  return {
    id,
    dateKey: haiti.dateKey,
    dateLabel: haiti.dateLabel,
    timeLabel: haiti.timeLabel,
    trigger: params.trigger,
    totalClients: params.users.length,
    totalLoans: params.loanApplications.length,
    totalPayments: params.loanPayments.length,
    totalKanne: params.kanneList.length,
    totalSolMemberships: params.solMemberships.length,
    totalSolPayments: params.solPayments.length,
    totalReceiptArchive: params.officeReceiptArchive.length,
    summaryJson: JSON.stringify(summaryObject).slice(0, 40000),
    createdByEmail: adminEmail,
  };
}

export async function saveCloudBackupToFirestore(
  record: CloudBackupRecord
): Promise<CloudBackupRecord> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Sèl Direksyon Administrasyon an otorize pou fè sovgad nan nwaj la.');
  }
  const ref = doc(db, 'cloudBackups', record.id);
  try {
    await setDoc(
      ref,
      {
        ...record,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, record.dateKey);
    }
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `cloudBackups/${record.id}`);
    throw err;
  }
}

/**
 * Runs silently once per calendar day when Direction Administration is logged in.
 * Never triggers browser file downloads.
 */
export async function runSilentNightlyCloudBackupIfNeeded(params: {
  isAdmin: boolean;
  users: UserProfile[];
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  kanneList: KanneSabotay[];
  solMemberships: SolMembership[];
  solPayments: SolPayment[];
  officeReceiptArchive: OfficeReceiptArchiveEntry[];
  caissesCounters: CaissesCounters;
}): Promise<void> {
  if (!params.isAdmin) return;
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) return;

  const haiti = getHaitiTimeInfo();
  const docId = `backup_${haiti.dateKey}`;

  if (typeof window !== 'undefined') {
    const cachedDate = window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    if (cachedDate === haiti.dateKey) return;
  }

  try {
    const existing = await getDoc(doc(db, 'cloudBackups', docId));
    if (existing.exists()) {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, haiti.dateKey);
      }
      return;
    }

    const record = buildCloudBackupRecord({
      users: params.users,
      loanApplications: params.loanApplications,
      loanPayments: params.loanPayments,
      kanneList: params.kanneList,
      solMemberships: params.solMemberships,
      solPayments: params.solPayments,
      officeReceiptArchive: params.officeReceiptArchive,
      caissesCounters: params.caissesCounters,
      trigger: 'nightly_auto',
    });
    await saveCloudBackupToFirestore(record);
  } catch {
    // Silent background cloud backup never interrupts Admin UI
  }
}
