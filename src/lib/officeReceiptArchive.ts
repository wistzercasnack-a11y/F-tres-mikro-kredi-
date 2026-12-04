import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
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
  getHaitiTimeInfo,
  normalizePhoneDigits,
  type OfficeReceiptArchiveSourceModule,
} from '../types/fotres';

const createdReceiptArchiveIds = new Set<string>();

function sanitizeReceiptArchiveId(raw: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || generateSafeId('rcparch');
}

function sanitizeUidForReceiptArchive(raw?: string): string {
  const cleaned = (raw || auth.currentUser?.uid || 'client')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || 'client';
}

export function isValidReceiptImageString(val?: string): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length < 20 || trimmed.length > 350000) return false;
  return trimmed.startsWith('data:image/') || trimmed.startsWith('https://');
}

export interface SaveOfficeReceiptArchiveParams {
  archiveId?: string | null;
  userId?: string;
  clientCode?: string;
  fullName?: string;
  phone?: string;
  loanCode?: string;
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode?: string;
  amountGoud?: number;
  receiptPhotoPreview: string;
  housePhotoPreview?: string;
  businessPhotoPreview?: string;
  fieldAgentCode?: string;
  fieldAgentZone?: string;
  fieldHomeAddress?: string;
  fieldBusinessAddress?: string;
  fieldRecommendation?: string;
  sourceModule: OfficeReceiptArchiveSourceModule;
  sourceRecordId?: string;
  paymentDateLabel?: string;
  paymentTimeLabel?: string;
  submittedByEmail?: string;
}

/**
 * Saves or updates a client's payment receipt or field investigation photos inside the permanent
 * `officeReceiptArchive` ("Baz Achiv Biwo") Firestore collection.
 * Entries are never auto-deleted and cannot be deleted by agents.
 */
export async function saveOrUpdateOfficeReceiptArchiveEntry(
  params: SaveOfficeReceiptArchiveParams
): Promise<string | null> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return null;
  }
  const hasPrimaryReceipt = isValidReceiptImageString(params.receiptPhotoPreview);
  const hasHousePhoto = isValidReceiptImageString(params.housePhotoPreview);
  if (!hasPrimaryReceipt && !hasHousePhoto) {
    return null;
  }

  const haiti = getHaitiTimeInfo();
  const resolvedUserId = sanitizeUidForReceiptArchive(params.userId || auth.currentUser.uid);
  const resolvedPhone = (params.phone || '').trim().slice(0, 30);
  const normalizedPhone = resolvedPhone ? normalizePhoneDigits(resolvedPhone).slice(0, 20) : '';
  const resolvedName = (params.fullName || auth.currentUser.displayName || 'Kliyan Fòtres')
    .trim()
    .slice(0, 100);
  const resolvedClientCode = (params.clientCode || generateClientCode(resolvedUserId))
    .trim()
    .slice(0, 24);
  const resolvedLoanCode = (params.loanCode || resolvedClientCode || 'FMK-DOSYE')
    .trim()
    .slice(0, 60);
  const resolvedTxCode = (params.transactionCode || 'Poko antre').trim().slice(0, 80);
  const resolvedEmail = (params.submittedByEmail || auth.currentUser.email || '')
    .trim()
    .slice(0, 120);
  const resolvedAmount =
    typeof params.amountGoud === 'number' && Number.isFinite(params.amountGoud) && params.amountGoud >= 0
      ? Math.round(params.amountGoud * 100) / 100
      : 157.5;

  const primaryImage = hasPrimaryReceipt
    ? params.receiptPhotoPreview.trim().slice(0, 350000)
    : (params.housePhotoPreview || '').trim().slice(0, 350000);

  const mutablePayload: Record<string, unknown> = {
    clientCode: resolvedClientCode,
    fullName: resolvedName || 'Kliyan Fòtres',
    phone: resolvedPhone,
    phoneNormalized: normalizedPhone,
    loanCode: resolvedLoanCode,
    paymentMethod: params.paymentMethod === 'Natcash' ? 'Natcash' : 'MonCash',
    transactionCode: resolvedTxCode || 'Poko antre',
    amountGoud: resolvedAmount,
    receiptPhotoPreview: primaryImage,
    sourceModule: params.sourceModule,
    paymentDateLabel: (params.paymentDateLabel || haiti.dateLabel).trim().slice(0, 40),
    paymentTimeLabel: (params.paymentTimeLabel || haiti.timeLabel).trim().slice(0, 40),
    submittedByEmail: resolvedEmail,
    updatedAt: serverTimestamp(),
  };

  if (isValidReceiptImageString(params.housePhotoPreview)) {
    mutablePayload.housePhotoPreview = params.housePhotoPreview!.trim().slice(0, 350000);
  }
  if (isValidReceiptImageString(params.businessPhotoPreview)) {
    mutablePayload.businessPhotoPreview = params.businessPhotoPreview!.trim().slice(0, 350000);
  }
  if (params.fieldAgentCode) {
    mutablePayload.fieldAgentCode = params.fieldAgentCode.trim().slice(0, 40);
  }
  if (params.fieldAgentZone) {
    mutablePayload.fieldAgentZone = params.fieldAgentZone.trim().slice(0, 80);
  }
  if (params.fieldHomeAddress) {
    mutablePayload.fieldHomeAddress = params.fieldHomeAddress.trim().slice(0, 220);
  }
  if (params.fieldBusinessAddress) {
    mutablePayload.fieldBusinessAddress = params.fieldBusinessAddress.trim().slice(0, 220);
  }
  if (params.fieldRecommendation) {
    mutablePayload.fieldRecommendation = params.fieldRecommendation.trim().slice(0, 80);
  }
  if (params.sourceRecordId) {
    mutablePayload.sourceRecordId = sanitizeReceiptArchiveId(params.sourceRecordId);
  }

  const existingId = params.archiveId ? sanitizeReceiptArchiveId(params.archiveId) : '';
  if (existingId && createdReceiptArchiveIds.has(existingId)) {
    const ref = doc(db, 'officeReceiptArchive', existingId);
    try {
      await updateDoc(ref, mutablePayload);
      return existingId;
    } catch (err) {
      logFirestoreListenerError(err, OperationType.UPDATE, `officeReceiptArchive/${existingId}`);
      return existingId;
    }
  }

  const targetId = existingId || generateSafeId('rcparch');
  const ref = doc(db, 'officeReceiptArchive', targetId);
  const createPayload = {
    id: targetId,
    userId: resolvedUserId,
    ...mutablePayload,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, createPayload);
    createdReceiptArchiveIds.add(targetId);
    return targetId;
  } catch (err) {
    logFirestoreListenerError(err, OperationType.CREATE, `officeReceiptArchive/${targetId}`);
    return null;
  }
}
