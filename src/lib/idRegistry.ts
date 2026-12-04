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
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { writeCaissesDeltaInTx } from './financialCounters';
import { searchClientsByQuery } from './scalability';
import {
  buildBlacklistIdKey,
  buildBlacklistPhoneKey,
  buildRegisteredIdKey,
  buildRegisteredPhoneKey,
  buildRegisteredTransactionKey,
  DUPLICATE_CLIENT_ALERT,
  DUPLICATE_TRANSACTION_ALERT,
  getAppTimestampMs,
  getLoanTestCooldown,
  maskIdNumber,
  maskPhoneNumber,
  maskTransactionCode,
  normalizePhoneDigits,
  normalizeRegistryIdNumber,
  normalizeTransactionCode,
  REGISTRATION_BASE_FEE,
  REGISTRATION_INSURANCE_FEE,
  type BlacklistLookupEntry,
  type LoanApplication,
  type LoanStatus,
  type RegisteredIdRecord,
  type RegisteredPhoneRecord,
  type RegisteredTransactionCodeRecord,
} from '../types/fotres';

export type IdDocType = 'CIN' | 'Lisans Kondwi' | 'Paspò';

export {
  buildRegisteredIdKey,
  buildRegisteredPhoneKey,
  maskIdNumber,
  maskPhoneNumber,
  normalizeRegistryIdNumber as normalizeIdNumber,
};

export function getIdTypePrefix(idType: IdDocType): string {
  if (idType === 'Lisans Kondwi') return 'LISANS';
  if (idType === 'Paspò') return 'PASPO';
  return 'CIN';
}

export interface IdDuplicateCheckResult {
  checked: boolean;
  isDuplicate: boolean;
  isBlocked: boolean;
  reasonCode:
    | 'ok'
    | 'other_user'
    | 'same_user_pending'
    | 'same_user_approved'
    | 'same_user_cooldown'
    | 'same_user_previous_rejected'
    | 'duplicate_phone'
    | 'blacklisted';
  message: string;
  existingApplicationId?: string;
  existingStatus?: LoanStatus;
  idKey: string;
  matchedBy?: 'id' | 'detected_id' | 'phone' | 'kliyan_yo' | 'blacklist';
  blacklistDebtGoud?: number;
  blacklistEntryId?: string;
}

function evaluateStatusConflict(
  idType: IdDocType,
  idNumber: string,
  idKey: string,
  ownerUserId: string,
  lastApplicationId: string,
  status: LoanStatus,
  currentUserId: string | undefined,
  localApplications: LoanApplication[],
  requireBrandNew = false
): IdDuplicateCheckResult {
  if (requireBrandNew || !currentUserId || ownerUserId !== currentUserId) {
    return {
      checked: true,
      isDuplicate: true,
      isBlocked: true,
      reasonCode: 'other_user',
      message: DUPLICATE_CLIENT_ALERT,
      existingApplicationId: lastApplicationId,
      existingStatus: status,
      idKey,
      matchedBy: 'id',
    };
  }

  if (status === 'Ankou') {
    return {
      checked: true,
      isDuplicate: true,
      isBlocked: true,
      reasonCode: 'same_user_pending',
      message: `${DUPLICATE_CLIENT_ALERT} (Dosye ${lastApplicationId} ap tann evalyasyon deja.)`,
      existingApplicationId: lastApplicationId,
      existingStatus: status,
      idKey,
      matchedBy: 'id',
    };
  }

  if (status === 'Apwouve' || status === '🎉 Kalifye pou Prè') {
    return {
      checked: true,
      isDuplicate: true,
      isBlocked: true,
      reasonCode: 'same_user_approved',
      message: `${DUPLICATE_CLIENT_ALERT} (Dosye ${lastApplicationId} · ${status})`,
      existingApplicationId: lastApplicationId,
      existingStatus: status,
      idKey,
      matchedBy: 'id',
    };
  }

  if (status === '⏳ Pa Pase Tès la (Bloke 15 Jou)') {
    const matchingFailedApps = localApplications.filter(
      (a) =>
        a.userId === currentUserId &&
        a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)' &&
        normalizeRegistryIdNumber(a.idNumber) === normalizeRegistryIdNumber(idNumber)
    );
    const cd = getLoanTestCooldown(
      matchingFailedApps.length > 0 ? matchingFailedApps : localApplications,
      currentUserId
    );
    if (cd.isBlocked) {
      return {
        checked: true,
        isDuplicate: true,
        isBlocked: true,
        reasonCode: 'same_user_cooldown',
        message: `${DUPLICATE_CLIENT_ALERT} (⏳ Kont sa a bloke pou ${cd.remainingDays} jou ankò apre dènye tès la.)`,
        existingApplicationId: lastApplicationId,
        existingStatus: status,
        idKey,
        matchedBy: 'id',
      };
    }
    return {
      checked: true,
      isDuplicate: true,
      isBlocked: false,
      reasonCode: 'same_user_previous_rejected',
      message: `ℹ️ Pyès sa a te nan yon ansyen dosye (${lastApplicationId}), men delè 15 jou a fini — ou ka re-enskri kounye a.`,
      existingApplicationId: lastApplicationId,
      existingStatus: status,
      idKey,
    };
  }

  return {
    checked: true,
    isDuplicate: true,
    isBlocked: false,
    reasonCode: 'same_user_previous_rejected',
    message: `ℹ️ Pyès sa a (${idType}) te deja itilize nan yon ansyen demand (${lastApplicationId} · ${status}). Ou ka soumèt yon nouvo demand si w bezwen.`,
    existingApplicationId: lastApplicationId,
    existingStatus: status,
    idKey,
  };
}

export async function checkIdAlreadyRegistered(params: {
  idType: IdDocType;
  idNumber: string;
  currentUserId?: string;
  isVerified?: boolean;
  localApplications: LoanApplication[];
  requireBrandNew?: boolean;
}): Promise<IdDuplicateCheckResult> {
  const {
    idType,
    idNumber,
    currentUserId,
    isVerified,
    localApplications,
    requireBrandNew = false,
  } = params;
  const norm = normalizeRegistryIdNumber(idNumber);
  const idKey = buildRegisteredIdKey(idType, idNumber);

  if (!idKey || norm.length < 4) {
    return {
      checked: false,
      isDuplicate: false,
      isBlocked: false,
      reasonCode: 'ok',
      message: '',
      idKey: '',
    };
  }

  // 1. Check authoritative global Firestore registry first (zero-PII doc)
  if (currentUserId && isVerified) {
    try {
      const snap = await getDoc(doc(db, 'registeredIds', idKey));
      if (snap.exists()) {
        const rec = snap.data() as RegisteredIdRecord;
        return evaluateStatusConflict(
          idType,
          idNumber.trim(),
          idKey,
          rec.ownerUserId,
          rec.lastApplicationId,
          rec.status,
          currentUserId,
          localApplications,
          requireBrandNew
        );
      }
    } catch {
      // Fall back cleanly to local applications check if offline/transient
    }
  }

  // 2. Check user's loaded local applications as fallback
  const matchingLocal = localApplications
    .filter((a) => a.idType === idType && normalizeRegistryIdNumber(a.idNumber) === norm)
    .sort(
      (a, b) =>
        (getAppTimestampMs(b.updatedAt) || getAppTimestampMs(b.createdAt)) -
        (getAppTimestampMs(a.updatedAt) || getAppTimestampMs(a.createdAt))
    );

  if (matchingLocal.length > 0) {
    const activeConflict =
      matchingLocal.find(
        (a) =>
          a.status === 'Ankou' ||
          a.status === 'Apwouve' ||
          a.status === '🎉 Kalifye pou Prè' ||
          a.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
      ) || matchingLocal[0];

    return evaluateStatusConflict(
      idType,
      idNumber.trim(),
      idKey,
      activeConflict.userId,
      activeConflict.id,
      activeConflict.status,
      currentUserId,
      localApplications,
      requireBrandNew
    );
  }

  return {
    checked: true,
    isDuplicate: false,
    isBlocked: false,
    reasonCode: 'ok',
    message: `✅ ${idType} (${idNumber.trim()}) disponib — li poko enskri ak okenn demand nan sistèm nan.`,
    idKey,
  };
}

export async function checkClientRegistrationEligibility(params: {
  idType: IdDocType;
  idNumber: string;
  detectedIdNumber?: string;
  phone: string;
  currentUserId?: string;
  isVerified?: boolean;
  isOfficeAgent?: boolean;
  requireBrandNew?: boolean;
  localApplications: LoanApplication[];
}): Promise<IdDuplicateCheckResult> {
  const {
    idType,
    idNumber,
    detectedIdNumber = '',
    phone,
    currentUserId,
    isVerified = false,
    isOfficeAgent = false,
    requireBrandNew = false,
    localApplications,
  } = params;

  const cleanTypedId = idNumber.trim();
  const cleanDetectedId = detectedIdNumber.trim();
  const phoneKey = buildRegisteredPhoneKey(phone);

  const hasIdCandidate = normalizeRegistryIdNumber(cleanTypedId).length >= 4;
  const hasDetectedCandidate = normalizeRegistryIdNumber(cleanDetectedId).length >= 4;
  const hasPhoneCandidate = phoneKey.length >= 7;

  if (!hasIdCandidate && !hasDetectedCandidate && !hasPhoneCandidate) {
    return {
      checked: false,
      isDuplicate: false,
      isBlocked: false,
      reasonCode: 'ok',
      message: '',
      idKey: '',
    };
  }

  // A0. Check Blacklist (Lis Nwa) first by ID number or phone
  if (currentUserId && isVerified) {
    const blKeys = [
      hasIdCandidate ? buildBlacklistIdKey(cleanTypedId) : '',
      hasDetectedCandidate ? buildBlacklistIdKey(cleanDetectedId) : '',
      hasPhoneCandidate ? buildBlacklistPhoneKey(phone) : '',
    ].filter(Boolean);

    for (const blKey of blKeys) {
      try {
        const blSnap = await getDoc(doc(db, 'blacklistLookup', blKey));
        if (blSnap.exists()) {
          const blData = blSnap.data() as BlacklistLookupEntry;
          if (blData.active) {
            return {
              checked: true,
              isDuplicate: false,
              isBlocked: true,
              reasonCode: 'blacklisted',
              message:
                '🚫 Kont ou bloke sou Lis Nwa (Blacklist) a akoz yon prè ki poko peye, kidonk ou pa elijib pou yon nouvo prè pou moman an. Tanpri pran yon randevou nan biwo a pou regilarize sitiyasyon w.',
              idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
              matchedBy: 'blacklist',
              blacklistDebtGoud: Number(blData.debtAmountGoud || 0),
              blacklistEntryId: blData.entryId,
            };
          }
        }
      } catch {
        // Non-fatal fallback
      }
    }
  }

  // A1. Check typed ID number
  if (hasIdCandidate) {
    const idCheck = await checkIdAlreadyRegistered({
      idType,
      idNumber: cleanTypedId,
      currentUserId,
      isVerified,
      localApplications,
      requireBrandNew,
    });
    if (idCheck.isBlocked) return idCheck;
  }

  // A2. Check OCR-detected ID number (if different from typed)
  if (
    hasDetectedCandidate &&
    normalizeRegistryIdNumber(cleanDetectedId) !== normalizeRegistryIdNumber(cleanTypedId)
  ) {
    const ocrCheck = await checkIdAlreadyRegistered({
      idType,
      idNumber: cleanDetectedId,
      currentUserId,
      isVerified,
      localApplications,
      requireBrandNew,
    });
    if (ocrCheck.isBlocked) {
      return {
        ...ocrCheck,
        matchedBy: 'detected_id',
      };
    }
  }

  // A3. Check zero-PII global phone registry (/registeredPhones/{phoneKey})
  if (hasPhoneCandidate && currentUserId && isVerified) {
    try {
      const phoneSnap = await getDoc(doc(db, 'registeredPhones', phoneKey));
      if (phoneSnap.exists()) {
        const rec = phoneSnap.data() as RegisteredPhoneRecord;
        if (requireBrandNew || rec.ownerUserId !== currentUserId) {
          return {
            checked: true,
            isDuplicate: true,
            isBlocked: true,
            reasonCode: 'duplicate_phone',
            message: DUPLICATE_CLIENT_ALERT,
            existingApplicationId: rec.lastApplicationId,
            existingStatus: rec.status,
            idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
            matchedBy: 'phone',
          };
        }
        if (
          rec.status === 'Ankou' ||
          rec.status === 'Apwouve' ||
          rec.status === '🎉 Kalifye pou Prè'
        ) {
          return {
            checked: true,
            isDuplicate: true,
            isBlocked: true,
            reasonCode: 'duplicate_phone',
            message: `${DUPLICATE_CLIENT_ALERT} (Dosye ${rec.lastApplicationId} · ${rec.status})`,
            existingApplicationId: rec.lastApplicationId,
            existingStatus: rec.status,
            idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
            matchedBy: 'phone',
          };
        }
      }
    } catch {
      // Fallback gracefully if transient network error
    }
  }

  // A4. Office Agent deep database scan across kliyan_yo (users) and loanApplications
  if (isOfficeAgent && currentUserId && isVerified) {
    if (hasPhoneCandidate) {
      try {
        const matchedUsers = await searchClientsByQuery(phone);
        const conflictingUser = matchedUsers.find(
          (u) => requireBrandNew || u.uid !== currentUserId
        );
        if (conflictingUser) {
          return {
            checked: true,
            isDuplicate: true,
            isBlocked: true,
            reasonCode: 'duplicate_phone',
            message: DUPLICATE_CLIENT_ALERT,
            idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
            matchedBy: 'kliyan_yo',
          };
        }

        const appPhoneSnap = await getDocs(
          query(collection(db, 'loanApplications'), where('phoneNormalized', '==', phoneKey), limit(1))
        );
        if (!appPhoneSnap.empty) {
          const docData = appPhoneSnap.docs[0].data() as LoanApplication;
          if (requireBrandNew || docData.userId !== currentUserId) {
            return {
              checked: true,
              isDuplicate: true,
              isBlocked: true,
              reasonCode: 'duplicate_phone',
              message: DUPLICATE_CLIENT_ALERT,
              existingApplicationId: docData.id,
              existingStatus: docData.status,
              idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
              matchedBy: 'phone',
            };
          }
        }
      } catch {
        // Ignore non-fatal query fallback
      }
    }

    const idCandidates = Array.from(
      new Set([cleanTypedId, cleanDetectedId].filter((s) => normalizeRegistryIdNumber(s).length >= 4))
    );
    for (const candidate of idCandidates) {
      try {
        const appIdSnap = await getDocs(
          query(collection(db, 'loanApplications'), where('idNumber', '==', candidate), limit(1))
        );
        if (!appIdSnap.empty) {
          const docData = appIdSnap.docs[0].data() as LoanApplication;
          if (requireBrandNew || docData.userId !== currentUserId) {
            return {
              checked: true,
              isDuplicate: true,
              isBlocked: true,
              reasonCode: 'other_user',
              message: DUPLICATE_CLIENT_ALERT,
              existingApplicationId: docData.id,
              existingStatus: docData.status,
              idKey: buildRegisteredIdKey(idType, candidate),
              matchedBy: 'id',
            };
          }
        }
      } catch {
        // Ignore query fallback errors
      }
    }
  }

  // A5. Check local loaded applications by phone as final fallback
  if (hasPhoneCandidate) {
    const phoneConflict = localApplications.find((a) => {
      const appPhone = a.phoneNormalized || normalizePhoneDigits(a.phone);
      if (appPhone !== phoneKey) return false;
      if (requireBrandNew || a.userId !== currentUserId) return true;
      return a.status === 'Ankou' || a.status === 'Apwouve' || a.status === '🎉 Kalifye pou Prè';
    });
    if (phoneConflict) {
      return {
        checked: true,
        isDuplicate: true,
        isBlocked: true,
        reasonCode: 'duplicate_phone',
        message: DUPLICATE_CLIENT_ALERT,
        existingApplicationId: phoneConflict.id,
        existingStatus: phoneConflict.status,
        idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
        matchedBy: 'phone',
      };
    }
  }

  return {
    checked: true,
    isDuplicate: false,
    isBlocked: false,
    reasonCode: 'ok',
    message:
      '✅ Nouvo kliyan konfime — ni nimewo pyès idantite a ni telefòn nan poko enskri nan sistèm nan.',
    idKey: buildRegisteredIdKey(idType, cleanTypedId || cleanDetectedId),
  };
}

export interface TransactionCodeCheckResult {
  checked: boolean;
  available: boolean;
  txKey: string;
  message: string;
}

export async function checkTransactionCodeAvailability(params: {
  transactionCode: string;
  isVerified?: boolean;
  localApplications: LoanApplication[];
}): Promise<TransactionCodeCheckResult> {
  const cleanRaw = (params.transactionCode || '').trim();
  const norm = normalizeTransactionCode(cleanRaw);
  const txKey = buildRegisteredTransactionKey(cleanRaw);

  if (cleanRaw.length < 6 || norm.length < 6 || !txKey) {
    return {
      checked: false,
      available: false,
      txKey: '',
      message:
        '⚠️ Nimewo ID Tranzaksyon (kòd SMS) la dwe gen omwen 6 karaktè (lèt oswa chif).',
    };
  }

  const localDuplicate = params.localApplications.find(
    (a) => normalizeTransactionCode(a.transactionCode || '') === norm
  );
  if (localDuplicate) {
    return {
      checked: true,
      available: false,
      txKey,
      message: DUPLICATE_TRANSACTION_ALERT,
    };
  }

  if (params.isVerified) {
    try {
      const snap = await getDoc(doc(db, 'registeredTransactionCodes', txKey));
      if (snap.exists()) {
        return {
          checked: true,
          available: false,
          txKey,
          message: DUPLICATE_TRANSACTION_ALERT,
        };
      }
    } catch {
      // Fall back to local check if offline/transient; transaction still enforces uniqueness on submit
    }
  }

  return {
    checked: true,
    available: true,
    txKey,
    message: '',
  };
}

export async function submitLoanApplicationWithIdCheck(
  payload: LoanApplication,
  detectedIdNumber?: string
): Promise<void> {
  const typedKey = buildRegisteredIdKey(payload.idType, payload.idNumber);
  if (!typedKey) {
    throw new Error(`Tanpri antre yon nimewo ${payload.idType} ki valid (omwen 4 karaktè).`);
  }

  const txKey = buildRegisteredTransactionKey(payload.transactionCode);
  if (!txKey || payload.transactionCode.trim().length < 6) {
    throw new Error(
      '⚠️ Tanpri antre Nimewo ID Tranzaksyon (kòd konfimasyon SMS) la (minimòm 6 karaktè).'
    );
  }

  const detectedKey = detectedIdNumber
    ? buildRegisteredIdKey(payload.idType, detectedIdNumber)
    : '';
  const shouldAlsoCheckDetected = Boolean(detectedKey && detectedKey !== typedKey);
  const phoneKey = buildRegisteredPhoneKey(payload.phone);

  const typedRef = doc(db, 'registeredIds', typedKey);
  const detectedRef = shouldAlsoCheckDetected ? doc(db, 'registeredIds', detectedKey) : null;
  const phoneRef = phoneKey ? doc(db, 'registeredPhones', phoneKey) : null;
  const txCodeRef = doc(db, 'registeredTransactionCodes', txKey);
  const blIdKey = buildBlacklistIdKey(payload.idNumber);
  const blDetectedKey = detectedIdNumber ? buildBlacklistIdKey(detectedIdNumber) : '';
  const blPhoneKey = buildBlacklistPhoneKey(payload.phone);
  const blIdRef = blIdKey ? doc(db, 'blacklistLookup', blIdKey) : null;
  const blDetectedRef = blDetectedKey && blDetectedKey !== blIdKey ? doc(db, 'blacklistLookup', blDetectedKey) : null;
  const blPhoneRef = blPhoneKey ? doc(db, 'blacklistLookup', blPhoneKey) : null;
  const userRef = doc(db, 'users', payload.userId);
  const appRef = doc(db, 'loanApplications', payload.id);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    await runTransaction(db, async (tx) => {
      const [
        typedSnap,
        detectedSnap,
        phoneSnap,
        txCodeSnap,
        caissesSnap,
        blIdSnap,
        blDetSnap,
        blPhoneSnap,
        userSnap,
      ] = await Promise.all([
        tx.get(typedRef),
        detectedRef ? tx.get(detectedRef) : Promise.resolve(null),
        phoneRef ? tx.get(phoneRef) : Promise.resolve(null),
        tx.get(txCodeRef),
        tx.get(caissesRef),
        blIdRef ? tx.get(blIdRef) : Promise.resolve(null),
        blDetectedRef ? tx.get(blDetectedRef) : Promise.resolve(null),
        blPhoneRef ? tx.get(blPhoneRef) : Promise.resolve(null),
        tx.get(userRef),
      ]);

      if (txCodeSnap.exists()) {
        throw new Error(DUPLICATE_TRANSACTION_ALERT);
      }

      const userStatus = userSnap.exists() ? (userSnap.data() as { clientStatus?: string }).clientStatus : '';
      const isBlId = blIdSnap && blIdSnap.exists() && (blIdSnap.data() as BlacklistLookupEntry).active;
      const isBlDet = blDetSnap && blDetSnap.exists() && (blDetSnap.data() as BlacklistLookupEntry).active;
      const isBlPhone = blPhoneSnap && blPhoneSnap.exists() && (blPhoneSnap.data() as BlacklistLookupEntry).active;
      if (userStatus === '🔴 Lis Nwa' || isBlId || isBlDet || isBlPhone) {
        throw new Error(
          '🚫 Kont ou bloke sou Lis Nwa (Blacklist) a akoz yon prè ki poko peye, kidonk ou pa elijib pou yon nouvo prè pou moman an. Tanpri pran randevou nan biwo a pou regilarize sitiyasyon w.'
        );
      }

      if (detectedSnap && detectedSnap.exists()) {
        const dRec = detectedSnap.data() as RegisteredIdRecord;
        if (
          dRec.ownerUserId !== payload.userId ||
          dRec.status === 'Ankou' ||
          dRec.status === 'Apwouve' ||
          dRec.status === '🎉 Kalifye pou Prè'
        ) {
          throw new Error(DUPLICATE_CLIENT_ALERT);
        }
      }

      if (typedSnap.exists()) {
        const rec = typedSnap.data() as RegisteredIdRecord;
        if (
          rec.ownerUserId !== payload.userId ||
          rec.status === 'Ankou' ||
          rec.status === 'Apwouve' ||
          rec.status === '🎉 Kalifye pou Prè'
        ) {
          throw new Error(DUPLICATE_CLIENT_ALERT);
        }

        tx.update(typedRef, {
          idType: payload.idType,
          maskedNumber: maskIdNumber(payload.idNumber),
          lastApplicationId: payload.id,
          status: 'Ankou',
          updatedAt: serverTimestamp(),
        });
      } else {
        const regDoc: RegisteredIdRecord = {
          idKey: typedKey,
          idType: payload.idType,
          maskedNumber: maskIdNumber(payload.idNumber),
          ownerUserId: payload.userId,
          lastApplicationId: payload.id,
          status: 'Ankou',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(typedRef, regDoc);
      }

      if (phoneRef && phoneKey) {
        if (phoneSnap && phoneSnap.exists()) {
          const pRec = phoneSnap.data() as RegisteredPhoneRecord;
          if (
            pRec.ownerUserId !== payload.userId ||
            pRec.status === 'Ankou' ||
            pRec.status === 'Apwouve' ||
            pRec.status === '🎉 Kalifye pou Prè'
          ) {
            throw new Error(DUPLICATE_CLIENT_ALERT);
          }

          tx.update(phoneRef, {
            maskedPhone: maskPhoneNumber(payload.phone),
            lastApplicationId: payload.id,
            status: 'Ankou',
            updatedAt: serverTimestamp(),
          });
        } else {
          const phoneDoc: RegisteredPhoneRecord = {
            phoneKey,
            maskedPhone: maskPhoneNumber(payload.phone),
            ownerUserId: payload.userId,
            lastApplicationId: payload.id,
            status: 'Ankou',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(phoneRef, phoneDoc);
        }
      }

      const txRecord: RegisteredTransactionCodeRecord = {
        txKey,
        paymentMethod: payload.paymentMethod,
        maskedCode: maskTransactionCode(payload.transactionCode),
        ownerUserId: payload.userId,
        lastApplicationId: payload.id,
        createdAt: serverTimestamp(),
      };
      tx.set(txCodeRef, txRecord);
      tx.set(appRef, payload);
      writeCaissesDeltaInTx(tx, caissesSnap, {
        caissePreDelta: REGISTRATION_BASE_FEE,
        caisseAsiransDelta: REGISTRATION_INSURANCE_FEE,
        loanRegistrationsDelta: 1,
      });
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.startsWith('🚫') ||
        err.message.startsWith('🚨') ||
        err.message.startsWith('⚠️'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `loanApplications/${payload.id}`);
    throw err;
  }
}

export async function syncRegisteredIdForLoanApp(
  app: LoanApplication,
  nextStatus: LoanStatus
): Promise<void> {
  const idKey = buildRegisteredIdKey(app.idType, app.idNumber);
  if (idKey) {
    const ref = doc(db, 'registeredIds', idKey);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          lastApplicationId: app.id,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          idKey,
          idType: app.idType,
          maskedNumber: maskIdNumber(app.idNumber),
          ownerUserId: app.userId,
          lastApplicationId: app.id,
          status: nextStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal background sync for admin
    }
  }

  const phoneKey = buildRegisteredPhoneKey(app.phone);
  if (phoneKey) {
    const phoneRef = doc(db, 'registeredPhones', phoneKey);
    try {
      const snap = await getDoc(phoneRef);
      if (snap.exists()) {
        await updateDoc(phoneRef, {
          lastApplicationId: app.id,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(phoneRef, {
          phoneKey,
          maskedPhone: maskPhoneNumber(app.phone),
          ownerUserId: app.userId,
          lastApplicationId: app.id,
          status: nextStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal background sync for admin
    }
  }
}

export async function releaseRegisteredIdOnDelete(
  deletedApp: LoanApplication,
  remainingApps: LoanApplication[]
): Promise<void> {
  const idKey = buildRegisteredIdKey(deletedApp.idType, deletedApp.idNumber);
  if (idKey) {
    const ref = doc(db, 'registeredIds', idKey);
    const replacement = remainingApps
      .filter(
        (a) =>
          a.id !== deletedApp.id &&
          buildRegisteredIdKey(a.idType, a.idNumber) === idKey
      )
      .sort(
        (a, b) =>
          (getAppTimestampMs(b.updatedAt) || getAppTimestampMs(b.createdAt)) -
          (getAppTimestampMs(a.updatedAt) || getAppTimestampMs(a.createdAt))
      )[0];

    try {
      if (replacement) {
        await setDoc(ref, {
          idKey,
          idType: replacement.idType,
          maskedNumber: maskIdNumber(replacement.idNumber),
          ownerUserId: replacement.userId,
          lastApplicationId: replacement.id,
          status: replacement.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(ref);
      }
    } catch {
      // Non-fatal cleanup
    }
  }

  const phoneKey = buildRegisteredPhoneKey(deletedApp.phone);
  if (phoneKey) {
    const phoneRef = doc(db, 'registeredPhones', phoneKey);
    const replacementPhone = remainingApps
      .filter(
        (a) =>
          a.id !== deletedApp.id &&
          buildRegisteredPhoneKey(a.phone) === phoneKey
      )
      .sort(
        (a, b) =>
          (getAppTimestampMs(b.updatedAt) || getAppTimestampMs(b.createdAt)) -
          (getAppTimestampMs(a.updatedAt) || getAppTimestampMs(a.createdAt))
      )[0];

    try {
      if (replacementPhone) {
        await setDoc(phoneRef, {
          phoneKey,
          maskedPhone: maskPhoneNumber(replacementPhone.phone),
          ownerUserId: replacementPhone.userId,
          lastApplicationId: replacementPhone.id,
          status: replacementPhone.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(phoneRef);
      }
    } catch {
      // Non-fatal cleanup
    }
  }
}

export async function backfillRegisteredIdsForAdmin(apps: LoanApplication[]): Promise<void> {
  const latestByKey = new Map<string, LoanApplication>();
  const latestByPhone = new Map<string, LoanApplication>();

  for (const app of apps) {
    const key = buildRegisteredIdKey(app.idType, app.idNumber);
    if (key) {
      const prev = latestByKey.get(key);
      if (!prev) {
        latestByKey.set(key, app);
      } else {
        const prevMs = getAppTimestampMs(prev.updatedAt) || getAppTimestampMs(prev.createdAt);
        const curMs = getAppTimestampMs(app.updatedAt) || getAppTimestampMs(app.createdAt);
        if (curMs > prevMs) latestByKey.set(key, app);
      }
    }

    const pKey = buildRegisteredPhoneKey(app.phone);
    if (pKey) {
      const prevP = latestByPhone.get(pKey);
      if (!prevP) {
        latestByPhone.set(pKey, app);
      } else {
        const prevMs = getAppTimestampMs(prevP.updatedAt) || getAppTimestampMs(prevP.createdAt);
        const curMs = getAppTimestampMs(app.updatedAt) || getAppTimestampMs(app.createdAt);
        if (curMs > prevMs) latestByPhone.set(pKey, app);
      }
    }
  }

  for (const [idKey, app] of latestByKey.entries()) {
    try {
      const ref = doc(db, 'registeredIds', idKey);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          idKey,
          idType: app.idType,
          maskedNumber: maskIdNumber(app.idNumber),
          ownerUserId: app.userId,
          lastApplicationId: app.id,
          status: app.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Continue syncing remaining keys
    }
  }

  for (const [phoneKey, app] of latestByPhone.entries()) {
    try {
      const ref = doc(db, 'registeredPhones', phoneKey);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          phoneKey,
          maskedPhone: maskPhoneNumber(app.phone),
          ownerUserId: app.userId,
          lastApplicationId: app.id,
          status: app.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Continue syncing remaining phones
    }
  }
}
