import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildBlacklistIdKey,
  buildBlacklistPhoneKey,
  generateClientCode,
  generateSafeId,
  getAppTimestampMs,
  getHaitiTimeInfo,
  normalizePhoneDigits,
  normalizeRegistryIdNumber,
  type BlacklistAppointment,
  type BlacklistAppointmentStatus,
  type BlacklistEntry,
  type BlacklistLookupEntry,
  type BlacklistSource,
  type LoanApplication,
  type LoanPayment,
  type UserProfile,
} from '../types/fotres';

export interface BlacklistCheckResult {
  isBlacklisted: boolean;
  entryId: string;
  debtAmountGoud: number;
  reasonSummary: string;
  matchedBy?: 'profile' | 'entry' | 'id' | 'phone';
}

export function isTestCasnackBlacklistName(name?: string | null): boolean {
  const clean = (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return false;
  return (
    clean.includes('casnack') &&
    (clean.includes('wistz') || clean.includes('witz') || clean.includes('wisz'))
  );
}

export function isTestCasnackBlacklistEntry(
  entry: Pick<BlacklistEntry, 'fullName'> | null | undefined
): boolean {
  return Boolean(entry && isTestCasnackBlacklistName(entry.fullName));
}

export async function purgeTestCasnackBlacklistEntries(
  entries: BlacklistEntry[]
): Promise<number> {
  const targets = entries.filter((e) => isTestCasnackBlacklistEntry(e));
  let deleted = 0;
  for (const entry of targets) {
    try {
      await deleteBlacklistEntryAtomic(entry);
      deleted += 1;
    } catch {
      // Non-fatal if caller lacks admin delete permissions
    }
  }
  return deleted;
}

export async function purgeTestCasnackBlacklistAppointments(
  appointments: BlacklistAppointment[]
): Promise<number> {
  const targets = appointments.filter((a) => isTestCasnackBlacklistName(a.fullName));
  let deleted = 0;
  for (const apt of targets) {
    try {
      await deleteDoc(doc(db, 'blacklistAppointments', apt.id));
      deleted += 1;
    } catch {
      // Non-fatal
    }
  }
  return deleted;
}

export async function addClientToBlacklistAtomic(params: {
  userId?: string;
  clientCode?: string;
  fullName: string;
  idNumber: string;
  phone: string;
  debtAmountGoud?: number;
  reason: string;
  source: BlacklistSource;
  addedByName: string;
  addedByCode?: string;
}): Promise<BlacklistEntry> {
  const cleanName = params.fullName.trim().slice(0, 100);
  const cleanId = params.idNumber.trim().slice(0, 60);
  const cleanPhone = params.phone.trim().slice(0, 30);
  const cleanReason = params.reason.trim().slice(0, 500) || 'Reta grav / Prè ki poko peye.';
  const normId = normalizeRegistryIdNumber(cleanId).slice(0, 60);
  const normPhone = normalizePhoneDigits(cleanPhone).slice(0, 20);
  const debt = Math.max(0, Math.round((Number(params.debtAmountGoud) || 0) * 100) / 100);

  if (cleanName.length < 2) {
    throw new Error('Tanpri antre non konplè kliyan an.');
  }
  if (normId.length < 4 && normPhone.length < 7) {
    throw new Error('Tanpri antre omwen yon nimewo CIN/NIF oswa yon nimewo telefòn ki valid.');
  }

  const entryId = params.userId
    ? `bl_u_${params.userId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120)
    : generateSafeId('bl');

  const idKey = buildBlacklistIdKey(cleanId);
  const phoneKey = buildBlacklistPhoneKey(cleanPhone);

  const entryRef = doc(db, 'blacklistEntries', entryId);
  const idLookupRef = idKey ? doc(db, 'blacklistLookup', idKey) : null;
  const phoneLookupRef = phoneKey ? doc(db, 'blacklistLookup', phoneKey) : null;
  const userRef = params.userId ? doc(db, 'users', params.userId) : null;

  const entryPayload: BlacklistEntry = {
    id: entryId,
    userId: (params.userId || '').slice(0, 128),
    clientCode: (
      params.clientCode ||
      (params.userId ? generateClientCode(params.userId) : '')
    ).slice(0, 24),
    fullName: cleanName,
    idNumber: cleanId || 'Pa bay',
    idNumberNormalized: normId,
    phone: cleanPhone || 'Pa bay',
    phoneNormalized: normPhone,
    debtAmountGoud: debt,
    reason: cleanReason,
    source: params.source,
    status: 'Aktif',
    addedByName: params.addedByName.trim().slice(0, 100) || 'Administrasyon Fòtres',
    addedByCode: (params.addedByCode || '').trim().slice(0, 40),
  };

  try {
    await runTransaction(db, async (tx) => {
      const [existingSnap, userSnap] = await Promise.all([
        tx.get(entryRef),
        userRef ? tx.get(userRef) : Promise.resolve(null),
      ]);

      if (existingSnap.exists()) {
        tx.update(entryRef, {
          status: 'Aktif',
          debtAmountGoud: debt,
          reason: cleanReason,
          resolvedAtLabel: '',
          resolvedByName: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(entryRef, {
          ...entryPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const reasonSummary = cleanReason.slice(0, 180);

      if (idLookupRef && idKey) {
        const lookupDoc: BlacklistLookupEntry = {
          lookupKey: idKey,
          entryId,
          kind: 'id',
          active: true,
          debtAmountGoud: debt,
          reasonSummary,
        };
        tx.set(idLookupRef, {
          ...lookupDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (phoneLookupRef && phoneKey) {
        const lookupDoc: BlacklistLookupEntry = {
          lookupKey: phoneKey,
          entryId,
          kind: 'phone',
          active: true,
          debtAmountGoud: debt,
          reasonSummary,
        };
        tx.set(phoneLookupRef, {
          ...lookupDoc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (userSnap && userSnap.exists()) {
        tx.update(userRef!, {
          clientStatus: '🔴 Lis Nwa',
          updatedAt: serverTimestamp(),
        });
      }
    });

    return entryPayload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blacklistEntries/${entryId}`);
    throw err;
  }
}

export async function removeClientFromBlacklistAtomic(params: {
  entry: BlacklistEntry;
  resolvedByName: string;
}): Promise<void> {
  const { entry, resolvedByName } = params;
  const haiti = getHaitiTimeInfo();
  const resolvedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);

  const entryRef = doc(db, 'blacklistEntries', entry.id);
  const idKey = buildBlacklistIdKey(entry.idNumber || entry.idNumberNormalized);
  const phoneKey = buildBlacklistPhoneKey(entry.phone || entry.phoneNormalized);
  const idLookupRef = idKey ? doc(db, 'blacklistLookup', idKey) : null;
  const phoneLookupRef = phoneKey ? doc(db, 'blacklistLookup', phoneKey) : null;
  const userRef = entry.userId ? doc(db, 'users', entry.userId) : null;

  try {
    await runTransaction(db, async (tx) => {
      const [entrySnap, idSnap, phoneSnap, userSnap] = await Promise.all([
        tx.get(entryRef),
        idLookupRef ? tx.get(idLookupRef) : Promise.resolve(null),
        phoneLookupRef ? tx.get(phoneLookupRef) : Promise.resolve(null),
        userRef ? tx.get(userRef) : Promise.resolve(null),
      ]);

      if (entrySnap.exists()) {
        tx.update(entryRef, {
          status: 'Regilarize',
          debtAmountGoud: 0,
          resolvedAtLabel,
          resolvedByName: resolvedByName.trim().slice(0, 100) || 'Administrasyon Fòtres',
          updatedAt: serverTimestamp(),
        });
      }
      if (idSnap && idSnap.exists()) {
        tx.delete(idLookupRef!);
      }
      if (phoneSnap && phoneSnap.exists()) {
        tx.delete(phoneLookupRef!);
      }
      if (userSnap && userSnap.exists()) {
        tx.update(userRef!, {
          clientStatus: '🟢 A Jou',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `blacklistEntries/${entry.id}`);
    throw err;
  }
}

export async function deleteBlacklistEntryAtomic(entry: BlacklistEntry): Promise<void> {
  const entryRef = doc(db, 'blacklistEntries', entry.id);
  const idKey = buildBlacklistIdKey(entry.idNumber || entry.idNumberNormalized);
  const phoneKey = buildBlacklistPhoneKey(entry.phone || entry.phoneNormalized);
  const idLookupRef = idKey ? doc(db, 'blacklistLookup', idKey) : null;
  const phoneLookupRef = phoneKey ? doc(db, 'blacklistLookup', phoneKey) : null;
  const userRef = entry.userId ? doc(db, 'users', entry.userId) : null;

  try {
    await runTransaction(db, async (tx) => {
      const [entrySnap, idSnap, phoneSnap, userSnap] = await Promise.all([
        tx.get(entryRef),
        idLookupRef ? tx.get(idLookupRef) : Promise.resolve(null),
        phoneLookupRef ? tx.get(phoneLookupRef) : Promise.resolve(null),
        userRef ? tx.get(userRef) : Promise.resolve(null),
      ]);

      if (entrySnap.exists()) {
        tx.delete(entryRef);
      }
      if (idSnap && idSnap.exists()) {
        tx.delete(idLookupRef!);
      }
      if (phoneSnap && phoneSnap.exists()) {
        tx.delete(phoneLookupRef!);
      }
      if (userSnap && userSnap.exists()) {
        const currentStatus = (userSnap.data() as { clientStatus?: string }).clientStatus;
        if (currentStatus === '🔴 Lis Nwa') {
          tx.update(userRef!, {
            clientStatus: '🟢 A Jou',
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blacklistEntries/${entry.id}`);
    throw err;
  }
}

export async function removeMultipleClientsFromBlacklistAtomic(params: {
  entries: BlacklistEntry[];
  resolvedByName: string;
}): Promise<number> {
  let count = 0;
  for (const entry of params.entries) {
    if (entry.status !== 'Aktif') continue;
    await removeClientFromBlacklistAtomic({
      entry,
      resolvedByName: params.resolvedByName,
    });
    count += 1;
  }
  return count;
}

export async function deleteMultipleBlacklistEntriesAtomic(
  entries: BlacklistEntry[]
): Promise<number> {
  let count = 0;
  for (const entry of entries) {
    await deleteBlacklistEntryAtomic(entry);
    count += 1;
  }
  return count;
}

export async function deleteBlacklistAppointmentAtomic(appointmentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'blacklistAppointments', appointmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blacklistAppointments/${appointmentId}`);
    throw err;
  }
}

export async function unblockUserFromBlacklistByUid(params: {
  userId: string;
  resolvedByName: string;
}): Promise<void> {
  const qSnap = await getDocs(
    query(
      collection(db, 'blacklistEntries'),
      where('userId', '==', params.userId),
      where('status', '==', 'Aktif'),
      limit(10)
    )
  );
  for (const d of qSnap.docs) {
    await removeClientFromBlacklistAtomic({
      entry: d.data() as BlacklistEntry,
      resolvedByName: params.resolvedByName,
    });
  }
}

export async function checkBlacklistStatusForClient(params: {
  profile?: UserProfile | null;
  activeBlacklistEntries?: BlacklistEntry[];
  idNumber?: string;
  phone?: string;
  isVerified?: boolean;
}): Promise<BlacklistCheckResult> {
  const { profile, activeBlacklistEntries = [], idNumber = '', phone = '', isVerified = false } =
    params;

  if (profile?.clientStatus === '🔴 Lis Nwa') {
    const matchedEntry = activeBlacklistEntries.find(
      (e) => e.status === 'Aktif' && e.userId === profile.uid
    );
    return {
      isBlacklisted: true,
      entryId: matchedEntry?.id || '',
      debtAmountGoud: Number(matchedEntry?.debtAmountGoud || 0),
      reasonSummary:
        matchedEntry?.reason ||
        'Kont ou bloke sou Lis Nwa a akoz yon prè ki poko peye oswa reta grav.',
      matchedBy: 'profile',
    };
  }

  const normId = normalizeRegistryIdNumber(idNumber);
  const normPhone = normalizePhoneDigits(phone);

  const localEntry = activeBlacklistEntries.find((e) => {
    if (e.status !== 'Aktif') return false;
    if (profile?.uid && e.userId === profile.uid) return true;
    if (normId.length >= 4 && e.idNumberNormalized === normId) return true;
    if (normPhone.length >= 7 && e.phoneNormalized === normPhone) return true;
    return false;
  });

  if (localEntry) {
    return {
      isBlacklisted: true,
      entryId: localEntry.id,
      debtAmountGoud: Number(localEntry.debtAmountGoud || 0),
      reasonSummary: localEntry.reason,
      matchedBy: 'entry',
    };
  }

  if (isVerified) {
    const idKey = buildBlacklistIdKey(idNumber);
    if (idKey) {
      try {
        const snap = await getDoc(doc(db, 'blacklistLookup', idKey));
        if (snap.exists()) {
          const data = snap.data() as BlacklistLookupEntry;
          if (data.active) {
            return {
              isBlacklisted: true,
              entryId: data.entryId,
              debtAmountGoud: Number(data.debtAmountGoud || 0),
              reasonSummary: data.reasonSummary,
              matchedBy: 'id',
            };
          }
        }
      } catch {
        // Non-fatal network fallback
      }
    }

    const phoneKey = buildBlacklistPhoneKey(phone);
    if (phoneKey) {
      try {
        const snap = await getDoc(doc(db, 'blacklistLookup', phoneKey));
        if (snap.exists()) {
          const data = snap.data() as BlacklistLookupEntry;
          if (data.active) {
            return {
              isBlacklisted: true,
              entryId: data.entryId,
              debtAmountGoud: Number(data.debtAmountGoud || 0),
              reasonSummary: data.reasonSummary,
              matchedBy: 'phone',
            };
          }
        }
      } catch {
        // Non-fatal network fallback
      }
    }
  }

  return {
    isBlacklisted: false,
    entryId: '',
    debtAmountGoud: 0,
    reasonSummary: '',
  };
}

export async function runAutoBlacklistCheckForDelinquentLoans(params: {
  users: UserProfile[];
  loanApplications: LoanApplication[];
  loanPayments: LoanPayment[];
  existingBlacklist: BlacklistEntry[];
  agentName?: string;
}): Promise<number> {
  const {
    users,
    loanApplications,
    loanPayments,
    existingBlacklist,
    agentName = 'Sistèm Otomatik Lis Nwa',
  } = params;

  const activeByUserId = new Set(
    existingBlacklist.filter((e) => e.status === 'Aktif' && e.userId).map((e) => e.userId)
  );

  const nowMs = Date.now();
  const SEVERE_OVERDUE_DAYS = 45;
  let addedCount = 0;

  // 1. Check approved loans with severe overdue balance (>= 45 days without completing repayment)
  for (const app of loanApplications) {
    if (app.status !== 'Apwouve') continue;
    if (activeByUserId.has(app.userId)) continue;

    const totalPaid = loanPayments
      .filter((p) => p.userId === app.userId && p.category === 'Peman Prè')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const remainingDebt = Math.max(0, Math.round((Number(app.totalRepayment || 0) - totalPaid) * 100) / 100);
    if (remainingDebt <= 0) continue;

    const userRecord = users.find((u) => u.uid === app.userId);
    const lastPaymentMs = loanPayments
      .filter((p) => p.userId === app.userId && p.category === 'Peman Prè')
      .reduce((maxMs, p) => Math.max(maxMs, getAppTimestampMs(p.createdAt)), 0);
    const refMs = Math.max(lastPaymentMs, getAppTimestampMs(app.updatedAt) || getAppTimestampMs(app.createdAt));
    const daysElapsed = refMs > 0 ? Math.floor((nowMs - refMs) / (24 * 60 * 60 * 1000)) : 0;

    const isSeverelyDelinquent =
      userRecord?.clientStatus === '🔴 Reta' && daysElapsed >= 30 ||
      userRecord?.clientStatus === '🔴 Lis Nwa' ||
      daysElapsed >= SEVERE_OVERDUE_DAYS;

    if (!isSeverelyDelinquent) continue;

    try {
      await addClientToBlacklistAtomic({
        userId: app.userId,
        clientCode: app.clientCode || userRecord?.clientCode,
        fullName: app.fullName || userRecord?.displayName || 'Kliyan',
        idNumber: app.idNumber || 'PA-DISPONIB',
        phone: app.phone || userRecord?.phone || '',
        debtAmountGoud: remainingDebt,
        reason: `Reta grav otomatik (${daysElapsed} jou san peye prè ${app.id} — balans ki rete: ${remainingDebt} Goud).`,
        source: 'otomatik_reta',
        addedByName: agentName,
        addedByCode: 'AUTO-LIS-NWA',
      });
      activeByUserId.add(app.userId);
      addedCount += 1;
    } catch {
      // Continue checking other accounts
    }
  }

  // 2. Also ensure any user flagged '🔴 Lis Nwa' in users collection has a BlacklistEntry record
  for (const u of users) {
    if (u.clientStatus !== '🔴 Lis Nwa') continue;
    if (activeByUserId.has(u.uid)) continue;
    const latestApp = loanApplications.find((a) => a.userId === u.uid);
    const remainingDebt = Math.max(
      0,
      Number(latestApp?.totalRepayment || u.totalLoanDisbursed || 0) - Number(u.totalPaymentsMade || 0)
    );
    try {
      await addClientToBlacklistAtomic({
        userId: u.uid,
        clientCode: u.clientCode,
        fullName: u.displayName || 'Kliyan',
        idNumber: latestApp?.idNumber || 'PA-DISPONIB',
        phone: u.phone || latestApp?.phone || '',
        debtAmountGoud: remainingDebt,
        reason: 'Kont make sou Lis Nwa nan Administrasyon pou regilarizasyon dèt.',
        source: 'otomatik_reta',
        addedByName: agentName,
        addedByCode: 'AUTO-LIS-NWA',
      });
      activeByUserId.add(u.uid);
      addedCount += 1;
    } catch {
      // Continue
    }
  }

  return addedCount;
}

export async function bookBlacklistAppointmentAtomic(params: {
  userId: string;
  blacklistEntryId?: string;
  fullName: string;
  phone: string;
  dossierOrCin: string;
  appointmentDate: string;
  appointmentTime: string;
  preferredBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  note?: string;
}): Promise<BlacklistAppointment> {
  const cleanName = params.fullName.trim().slice(0, 100);
  const cleanPhone = params.phone.trim().slice(0, 30);
  const cleanDoc = params.dossierOrCin.trim().slice(0, 60);
  const cleanDate = params.appointmentDate.trim().slice(0, 20);
  const cleanTime = params.appointmentTime.trim().slice(0, 20);
  const phoneNormalized = normalizePhoneDigits(cleanPhone).slice(0, 20);

  if (cleanName.length < 2 || phoneNormalized.length < 7 || cleanDoc.length < 3) {
    throw new Error('Tanpri ranpli Non konplè w, Nimewo telefòn ou, ak Nimewo dosye oswa CIN ou.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !cleanTime) {
    throw new Error('Tanpri chwazi yon dat ak yon lè ki valid pou randevou nan biwo a.');
  }

  const appointmentId = generateSafeId('rdv');
  const payload: BlacklistAppointment = {
    id: appointmentId,
    userId: params.userId.slice(0, 128),
    blacklistEntryId: (params.blacklistEntryId || '').slice(0, 128),
    fullName: cleanName,
    phone: cleanPhone,
    phoneNormalized,
    dossierOrCin: cleanDoc,
    appointmentDate: cleanDate,
    appointmentTime: cleanTime,
    preferredBranch: params.preferredBranch,
    note: (params.note || 'Demann randevou pou regilarize sitiyasyon Lis Nwa ak ranbouse prè.').slice(0, 300),
    status: 'Konfime',
    handledByAgentName: '',
  };

  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'blacklistAppointments', appointmentId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `blacklistAppointments/${appointmentId}`);
    throw err;
  }
}

export async function updateBlacklistAppointmentStatus(params: {
  appointmentId: string;
  status: BlacklistAppointmentStatus;
  agentName: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'blacklistAppointments', params.appointmentId), {
      status: params.status,
      handledByAgentName: params.agentName.trim().slice(0, 100) || 'Ajan Biwo Fòtres',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `blacklistAppointments/${params.appointmentId}`);
    throw err;
  }
}
