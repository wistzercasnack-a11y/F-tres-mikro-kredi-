import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  logFirestoreListenerError,
  OperationType,
} from './firebase';
import {
  generateClientCode,
  generateSafeId,
  normalizePhoneDigits,
  type AgentContract,
  type ClientIdArchiveEntry,
  type IdArchiveSourceModule,
  type IdVerificationStatus,
  type KanneSabotay,
  type LoanApplication,
  type PartnerBusiness,
} from '../types/fotres';

const createdArchiveIds = new Set<string>();
const DISMISSED_ARCHIVE_STORAGE_KEY = 'fotres_dismissed_id_archive_ids';

function sanitizeArchiveId(raw: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || generateSafeId('idarch');
}

function getDismissedArchiveIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISSED_ARCHIVE_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function markArchiveIdDismissed(archiveId: string): void {
  createdArchiveIds.delete(archiveId);
  if (typeof window === 'undefined') return;
  try {
    const set = getDismissedArchiveIds();
    set.add(archiveId);
    const trimmed = Array.from(set).slice(-500);
    window.localStorage.setItem(DISMISSED_ARCHIVE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export async function deleteClientIdArchiveEntry(archiveId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont administrasyon an pou efase yon pyès idantite.');
  }
  const rawId = (archiveId || '').trim();
  const cleanId = sanitizeArchiveId(rawId);
  const candidateIds = Array.from(new Set([rawId, cleanId].filter(Boolean)));
  if (candidateIds.length === 0) {
    throw new Error('ID pyès idantite a manke pou efasman an.');
  }

  let deletedAtLeastOne = false;
  let lastError: unknown = null;
  for (const targetId of candidateIds) {
    const ref = doc(db, 'adminIdArchive', targetId);
    try {
      await deleteDoc(ref);
      markArchiveIdDismissed(targetId);
      deletedAtLeastOne = true;
    } catch (err) {
      lastError = err;
    }
  }

  if (!deletedAtLeastOne && lastError) {
    logFirestoreListenerError(lastError, OperationType.DELETE, `adminIdArchive/${candidateIds[0]}`);
    throw lastError;
  }
}

export async function deleteClientArchiveEntriesByUser(userId: string): Promise<number> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return 0;
  const trimmedUid = (userId || '').trim();
  if (!trimmedUid) return 0;

  const lookupIds = Array.from(new Set([trimmedUid, sanitizeUidForArchive(trimmedUid)]));
  const deletedDocIds = new Set<string>();

  for (const uidCandidate of lookupIds) {
    try {
      const snap = await getDocs(
        query(collection(db, 'adminIdArchive'), where('userId', '==', uidCandidate))
      );
      for (const d of snap.docs) {
        if (deletedDocIds.has(d.id)) continue;
        await deleteDoc(doc(db, 'adminIdArchive', d.id));
        markArchiveIdDismissed(d.id);
        deletedDocIds.add(d.id);
      }
    } catch (err) {
      logFirestoreListenerError(err, OperationType.DELETE, `adminIdArchive(userId=${uidCandidate})`);
    }
  }

  return deletedDocIds.size;
}

export interface BatchArchiveDeleteResult {
  deletedIds: string[];
  deletedCount: number;
  failedCount: number;
}

export async function deleteMultipleClientIdArchiveEntries(
  archiveIds: string[]
): Promise<BatchArchiveDeleteResult> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont administrasyon an pou efase pyès idantite yo.');
  }
  const uniqueIds = Array.from(new Set(archiveIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { deletedIds: [], deletedCount: 0, failedCount: 0 };
  }

  const deletedIds: string[] = [];
  let failedCount = 0;
  const CHUNK_SIZE = 12;
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const results = await Promise.allSettled(
      chunk.map(async (id) => {
        await deleteClientIdArchiveEntry(id);
        return id;
      })
    );
    for (const r of results) {
      if (r.status === 'fulfilled') deletedIds.push(r.value);
      else failedCount += 1;
    }
  }
  return {
    deletedIds,
    deletedCount: deletedIds.length,
    failedCount,
  };
}

export async function deleteAllClientIdArchiveEntries(): Promise<BatchArchiveDeleteResult> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont administrasyon an pou efase tout achiv la.');
  }
  const snap = await getDocs(collection(db, 'adminIdArchive'));
  if (snap.empty) return { deletedIds: [], deletedCount: 0, failedCount: 0 };
  const allIds = snap.docs.map((d) => d.id);
  return deleteMultipleClientIdArchiveEntries(allIds);
}

function sanitizeUidForArchive(raw?: string): string {
  const cleaned = (raw || auth.currentUser?.uid || 'client')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || 'client';
}

function isValidImageString(val?: string): boolean {
  return typeof val === 'string' && val.trim().length >= 20 && val.trim().length <= 350000;
}

export interface SaveClientIdArchiveParams {
  archiveId?: string | null;
  userId?: string;
  clientCode?: string;
  userEmail?: string;
  fullName?: string;
  phone?: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber?: string;
  idExpiryDate?: string;
  idVerificationStatus?: IdVerificationStatus;
  idVerificationNote?: string;
  idPhotoPreview: string;
  selfiePhotoPreview?: string;
  faceVerified?: boolean;
  faceMatchSummary?: string;
  sourceModule: IdArchiveSourceModule;
  sourceRecordId?: string;
  submittedByEmail?: string;
}

/**
 * Saves or updates a client's uploaded ID document (CIN, Lisans Kondwi, or Paspò)
 * inside the permanent `adminIdArchive` Firestore collection so Administration
 * retains every ID photo regardless of whether a form is finished or later deleted.
 */
export async function saveOrUpdateClientIdArchiveEntry(
  params: SaveClientIdArchiveParams
): Promise<string | null> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return null;
  }
  if (!isValidImageString(params.idPhotoPreview)) {
    return null;
  }

  const resolvedUserId = sanitizeUidForArchive(params.userId || auth.currentUser.uid);
  const resolvedPhone = (params.phone || '').trim().slice(0, 30);
  const normalizedPhone = resolvedPhone ? normalizePhoneDigits(resolvedPhone).slice(0, 20) : '';
  const resolvedName = (params.fullName || auth.currentUser.displayName || 'Kliyan Fòtres')
    .trim()
    .slice(0, 100);
  const resolvedEmail = (params.userEmail || auth.currentUser.email || '').trim().slice(0, 120);
  const resolvedSubmittedBy = (params.submittedByEmail || auth.currentUser.email || '')
    .trim()
    .slice(0, 120);
  const resolvedClientCode = (params.clientCode || generateClientCode(resolvedUserId))
    .trim()
    .slice(0, 24);

  const mutablePayload: Record<string, unknown> = {
    clientCode: resolvedClientCode,
    userEmail: resolvedEmail,
    fullName: resolvedName || 'Kliyan Fòtres',
    phone: resolvedPhone,
    phoneNormalized: normalizedPhone,
    idType: params.idType,
    idNumber: (params.idNumber || '').trim().slice(0, 60),
    idExpiryDate: (params.idExpiryDate || '').trim().slice(0, 20),
    idVerificationStatus: params.idVerificationStatus || 'Tann Verifikasyon',
    idVerificationNote: (params.idVerificationNote || '').trim().slice(0, 400),
    idPhotoPreview: params.idPhotoPreview.trim().slice(0, 350000),
    sourceModule: params.sourceModule,
    submittedByEmail: resolvedSubmittedBy,
    updatedAt: serverTimestamp(),
  };

  if (isValidImageString(params.selfiePhotoPreview)) {
    mutablePayload.selfiePhotoPreview = params.selfiePhotoPreview!.trim().slice(0, 350000);
  }
  if (typeof params.faceVerified === 'boolean') {
    mutablePayload.faceVerified = params.faceVerified;
  }
  if (params.faceMatchSummary) {
    mutablePayload.faceMatchSummary = params.faceMatchSummary.trim().slice(0, 300);
  }
  if (params.sourceRecordId) {
    mutablePayload.sourceRecordId = sanitizeArchiveId(params.sourceRecordId);
  }

  const existingId = params.archiveId ? sanitizeArchiveId(params.archiveId) : '';
  if (existingId && createdArchiveIds.has(existingId)) {
    const ref = doc(db, 'adminIdArchive', existingId);
    try {
      await updateDoc(ref, mutablePayload);
      return existingId;
    } catch (err) {
      logFirestoreListenerError(err, OperationType.UPDATE, `adminIdArchive/${existingId}`);
      return existingId;
    }
  }

  const targetId = existingId || generateSafeId('idarch');
  const ref = doc(db, 'adminIdArchive', targetId);
  const createPayload = {
    id: targetId,
    userId: resolvedUserId,
    ...mutablePayload,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, createPayload);
    createdArchiveIds.add(targetId);
    return targetId;
  } catch (err) {
    logFirestoreListenerError(err, OperationType.CREATE, `adminIdArchive/${targetId}`);
    return null;
  }
}

export async function backfillIdArchiveFromExistingRecordsForAdmin(params: {
  loanApplications: LoanApplication[];
  kanneList: KanneSabotay[];
  partnerBusinesses: PartnerBusiness[];
  agentContracts: AgentContract[];
  existingArchiveIds?: string[];
}): Promise<{ createdCount: number; scannedCount: number }> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return { createdCount: 0, scannedCount: 0 };
  }

  const existingSet = new Set(params.existingArchiveIds || []);
  const candidates: Array<{ docId: string; entry: Omit<ClientIdArchiveEntry, 'createdAt' | 'updatedAt'> }> = [];

  for (const app of params.loanApplications) {
    if (!isValidImageString(app.idPhotoPreview)) continue;
    const docId = sanitizeArchiveId(`bf_loan_${app.id}`);
    candidates.push({
      docId,
      entry: {
        id: docId,
        userId: sanitizeUidForArchive(app.userId),
        clientCode: (app.clientCode || generateClientCode(app.userId)).slice(0, 24),
        userEmail: (app.userEmail || '').slice(0, 120),
        fullName: (app.fullName || 'Kliyan Fòtres').slice(0, 100),
        phone: (app.phone || '').slice(0, 30),
        phoneNormalized: (app.phoneNormalized || normalizePhoneDigits(app.phone || '')).slice(0, 20),
        idType: app.idType || 'CIN',
        idNumber: (app.idNumber || '').slice(0, 60),
        idExpiryDate: (app.idExpiryDate || '').slice(0, 20),
        idVerificationStatus: app.idVerificationStatus || 'Tann Verifikasyon',
        idVerificationNote: (app.idVerificationNote || '').slice(0, 400),
        idPhotoPreview: app.idPhotoPreview.slice(0, 350000),
        ...(isValidImageString(app.selfiePhotoPreview)
          ? { selfiePhotoPreview: app.selfiePhotoPreview!.slice(0, 350000) }
          : {}),
        ...(typeof app.faceVerified === 'boolean' ? { faceVerified: app.faceVerified } : {}),
        ...(app.faceMatchSummary ? { faceMatchSummary: app.faceMatchSummary.slice(0, 300) } : {}),
        sourceModule:
          app.createdByAgentName
            ? 'Gichè Biwo'
            : app.type === 'business_idea'
              ? 'Ide Biznis'
              : 'Demann Prè',
        sourceRecordId: sanitizeArchiveId(app.id),
        submittedByEmail: (app.userEmail || '').slice(0, 120),
      },
    });
  }

  for (const k of params.kanneList) {
    if (!isValidImageString(k.idPhotoPreview)) continue;
    const docId = sanitizeArchiveId(`bf_kan_${k.id}`);
    candidates.push({
      docId,
      entry: {
        id: docId,
        userId: sanitizeUidForArchive(k.userId),
        clientCode: (k.clientCode || generateClientCode(k.userId)).slice(0, 24),
        fullName: (k.userName || 'Kliyan Kanè').slice(0, 100),
        phone: (k.phone || '').slice(0, 30),
        phoneNormalized: (k.phoneNormalized || normalizePhoneDigits(k.phone || '')).slice(0, 20),
        idType: 'CIN',
        idNumber: (k.clientCinNumber || '').slice(0, 60),
        idVerificationStatus: 'Bon',
        idPhotoPreview: k.idPhotoPreview!.slice(0, 350000),
        sourceModule: 'Kanè Pèsonalize',
        sourceRecordId: sanitizeArchiveId(k.id),
      },
    });
  }

  for (const p of params.partnerBusinesses) {
    if (!isValidImageString(p.ownerIdPhotoPreview)) continue;
    const docId = sanitizeArchiveId(`bf_pat_${p.partnerCode}`);
    candidates.push({
      docId,
      entry: {
        id: docId,
        userId: sanitizeUidForArchive(p.partnerCode),
        clientCode: p.partnerCode.slice(0, 24),
        fullName: (p.ownerFullName || p.businessName || 'Patnè Fòtres').slice(0, 100),
        phone: (p.whatsappPhone || '').slice(0, 30),
        phoneNormalized: (p.phoneNormalized || normalizePhoneDigits(p.whatsappPhone || '')).slice(0, 20),
        idType: 'CIN',
        idNumber: p.partnerCode.slice(0, 60),
        idVerificationStatus: 'Bon',
        idVerificationNote: `Patnè Biznis: ${p.businessName} (${p.businessType})`.slice(0, 400),
        idPhotoPreview: p.ownerIdPhotoPreview.slice(0, 350000),
        sourceModule: 'Patnè Biznis',
        sourceRecordId: sanitizeArchiveId(p.partnerCode),
      },
    });
  }

  for (const ag of params.agentContracts) {
    if (!isValidImageString(ag.idPhotoPreview)) continue;
    const docId = sanitizeArchiveId(`bf_ag_${ag.id}`);
    candidates.push({
      docId,
      entry: {
        id: docId,
        userId: sanitizeUidForArchive(ag.agentUid || ag.id),
        clientCode: (ag.agentCode || 'AJAN').slice(0, 24),
        userEmail: (ag.agentEmail || '').slice(0, 120),
        fullName: (ag.fullName || 'Ajan Biwo').slice(0, 100),
        phone: (ag.phone || '').slice(0, 30),
        phoneNormalized: normalizePhoneDigits(ag.phone || '').slice(0, 20),
        idType: 'CIN',
        idNumber: (ag.cinNumber || '').slice(0, 60),
        idVerificationStatus: 'Bon',
        idPhotoPreview: ag.idPhotoPreview.slice(0, 350000),
        ...(isValidImageString(ag.selfiePhotoPreview)
          ? { selfiePhotoPreview: ag.selfiePhotoPreview.slice(0, 350000) }
          : {}),
        faceVerified: Boolean(ag.faceVerified),
        ...(ag.faceMatchSummary ? { faceMatchSummary: ag.faceMatchSummary.slice(0, 300) } : {}),
        sourceModule: 'Kontra Ajan',
        sourceRecordId: sanitizeArchiveId(ag.id),
        submittedByEmail: (ag.agentEmail || '').slice(0, 120),
      },
    });
  }

  const dismissedSet = getDismissedArchiveIds();
  let createdCount = 0;
  for (const item of candidates) {
    if (existingSet.has(item.docId) || dismissedSet.has(item.docId)) continue;
    const ref = doc(db, 'adminIdArchive', item.docId);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...item.entry,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdArchiveIds.add(item.docId);
        createdCount += 1;
      }
    } catch (err) {
      logFirestoreListenerError(err, OperationType.WRITE, `adminIdArchive/${item.docId}`);
    }
  }

  return { createdCount, scannedCount: candidates.length };
}
