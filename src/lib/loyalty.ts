import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isTransientOfflineOrNetworkError,
  OperationType,
  retryOnOffline,
} from './firebase';
import {
  generateSafeId,
  LOYALTY_DEMANDS_THRESHOLD,
  LOYALTY_TARGET_POINTS,
  type LoyaltyOperation,
  type LoyaltyOperationType,
  type LoyaltyProfile,
} from '../types/fotres';
import { triggerJackpotContributionSafe } from './fotresGames';

export class LoyaltyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LoyaltyValidationError';
  }
}

export interface EnqueueLoyaltyParams {
  userId: string;
  userName: string;
  phone: string;
  operationType: LoyaltyOperationType;
  sourceRefId: string;
  paymentMethod: LoyaltyOperation['paymentMethod'];
  transactionCode: string;
  receiptPhotoPreview?: string;
  amount: number;
  agentNote?: string;
}

export async function ensureLoyaltyProfile(userId: string, displayName: string): Promise<void> {
  if (!userId) return;
  const cleanName = (displayName || 'Kliyan Fòtres').trim().slice(0, 100) || 'Kliyan Fòtres';
  const ref = doc(db, 'loyaltyProfiles', userId);
  try {
    const snap = await retryOnOffline(() => getDoc(ref), 3);
    if (!snap.exists()) {
      const initialProfile: LoyaltyProfile = {
        userId,
        displayName: cleanName,
        points: 0,
        demandsAccumulated: 0,
        prizeQualified: false,
        updatedAt: serverTimestamp(),
      };
      await retryOnOffline(() => setDoc(ref, initialProfile), 2);
    } else {
      const existing = snap.data() as LoyaltyProfile;
      if (existing.displayName !== cleanName && cleanName.length >= 1) {
        await retryOnOffline(
          () =>
            updateDoc(ref, {
              displayName: cleanName,
              updatedAt: serverTimestamp(),
            }),
          2
        );
      }
    }
  } catch (err) {
    if (isTransientOfflineOrNetworkError(err)) {
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, `loyaltyProfiles/${userId}`);
  }
}

export async function enqueueLoyaltyOperation(params: EnqueueLoyaltyParams): Promise<string> {
  const opId = generateSafeId('fid');
  const payload: LoyaltyOperation = {
    id: opId,
    userId: params.userId,
    userName: (params.userName || 'Kliyan Fòtres').trim().slice(0, 100) || 'Kliyan Fòtres',
    phone: (params.phone || '').trim().slice(0, 30),
    operationType: params.operationType,
    sourceRefId: (params.sourceRefId || opId).trim().slice(0, 128),
    paymentMethod: params.paymentMethod,
    transactionCode: (params.transactionCode || '').trim().slice(0, 80),
    receiptPhotoPreview: (params.receiptPhotoPreview || '').slice(0, 350000),
    amount: Math.max(0, Math.round(Number(params.amount || 0) * 100) / 100),
    status: '⏳ Ap tann Verifikasyon Kòb',
    agentNote: (params.agentNote || '').trim().slice(0, 300),
    verifiedByAgent: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'loyaltyOperations', opId), payload);
    return opId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `loyaltyOperations/${opId}`);
    return opId;
  }
}

export async function verifyAndConfirmLoyaltyOperation(
  op: LoyaltyOperation,
  agentName: string,
  agentNote?: string
): Promise<{ nextPoints: number; nextDemands: number; convertedToPoint: boolean }> {
  const opRef = doc(db, 'loyaltyOperations', op.id);
  const profileRef = doc(db, 'loyaltyProfiles', op.userId);
  const cleanAgent = (agentName || 'Ajan Fòtres').trim().slice(0, 100) || 'Ajan Fòtres';
  const cleanNote = (agentNote ?? op.agentNote ?? '').trim().slice(0, 300);

  try {
    const result = await runTransaction(db, async (tx) => {
      const opSnap = await tx.get(opRef);
      if (!opSnap.exists()) {
        throw new LoyaltyValidationError('Operasyon fidelite sa a pa egziste ankò.');
      }
      const currentOp = opSnap.data() as LoyaltyOperation;
      if (currentOp.status !== '⏳ Ap tann Verifikasyon Kòb') {
        throw new LoyaltyValidationError('Operasyon sa a deja verifye.');
      }

      const profileSnap = await tx.get(profileRef);
      const currentProfile = profileSnap.exists() ? (profileSnap.data() as LoyaltyProfile) : null;
      const curPoints = Math.max(0, Math.min(1000, Math.round(Number(currentProfile?.points ?? 0))));
      const curDemands = Math.max(
        0,
        Math.min(6, Math.round(Number(currentProfile?.demandsAccumulated ?? 0)))
      );
      const displayName =
        (currentProfile?.displayName || currentOp.userName || 'Kliyan Fòtres')
          .trim()
          .slice(0, 100) || 'Kliyan Fòtres';

      let nextPoints = curPoints;
      let nextDemands = curDemands;
      let convertedToPoint = false;

      if (
        currentOp.operationType === 'paid_loan' ||
        currentOp.operationType === 'tournament_finished' ||
        currentOp.operationType === 'blocked_savings_finished'
      ) {
        nextPoints = Math.min(1000, curPoints + 1);
      } else if (currentOp.operationType === 'demand_no_loan') {
        const incremented = curDemands + 1;
        if (incremented >= LOYALTY_DEMANDS_THRESHOLD) {
          nextPoints = Math.min(1000, curPoints + 1);
          nextDemands = 0;
          convertedToPoint = true;
        } else {
          nextDemands = incremented;
        }
      }

      const prizeQualified = nextPoints >= LOYALTY_TARGET_POINTS;

      tx.update(opRef, {
        status: '✅ Kòb Konfime',
        verifiedByAgent: cleanAgent,
        agentNote: cleanNote,
        updatedAt: serverTimestamp(),
      });

      if (profileSnap.exists()) {
        tx.update(profileRef, {
          displayName,
          points: nextPoints,
          demandsAccumulated: nextDemands,
          prizeQualified,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(profileRef, {
          userId: currentOp.userId,
          displayName,
          points: nextPoints,
          demandsAccumulated: nextDemands,
          prizeQualified,
          updatedAt: serverTimestamp(),
        });
      }

      return { nextPoints, nextDemands, convertedToPoint };
    });

    if (Number(op.amount || 0) > 0) {
      void triggerJackpotContributionSafe({
        entryRefId: `jp_loy_${op.id}`,
        userId: op.userId,
        fullName: op.userName,
        phone: op.phone,
        amountGoud: Number(op.amount),
        sourceService:
          op.operationType === 'tournament_finished'
            ? 'Tournoi du Savoir'
            : op.operationType === 'blocked_savings_finished'
              ? 'Epay Bloke'
              : op.operationType === 'paid_loan'
                ? 'Vèsman Prè'
                : 'Enskripsyon 157.50G',
      });
    }

    return result;
  } catch (err) {
    if (err instanceof LoyaltyValidationError) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `loyaltyOperations/${op.id}`);
    throw err;
  }
}

export async function rejectLoyaltyOperation(
  op: LoyaltyOperation,
  agentName: string,
  agentNote?: string
): Promise<void> {
  const opRef = doc(db, 'loyaltyOperations', op.id);
  const cleanAgent = (agentName || 'Ajan Fòtres').trim().slice(0, 100) || 'Ajan Fòtres';
  const cleanNote = (agentNote ?? op.agentNote ?? '').trim().slice(0, 300);

  try {
    await updateDoc(opRef, {
      status: '❌ Rejte — Pa gen Pwen',
      verifiedByAgent: cleanAgent,
      agentNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loyaltyOperations/${op.id}`);
  }
}

export interface DeductLoyaltyPointsParams {
  userId: string;
  displayName: string;
  phone?: string;
  pointsToRemove: number;
  demandsToRemove?: number;
  agentName: string;
  reason?: string;
}

export async function deductLoyaltyPoints(
  params: DeductLoyaltyPointsParams
): Promise<{
  prevPoints: number;
  nextPoints: number;
  prevDemands: number;
  nextDemands: number;
}> {
  const profileRef = doc(db, 'loyaltyProfiles', params.userId);
  const cleanAgent = (params.agentName || 'Administrasyon Fòtres').trim().slice(0, 100) || 'Administrasyon Fòtres';
  const cleanReason =
    (params.reason || 'Koreksyon erè ajan nan administrasyon an').trim().slice(0, 220) ||
    'Koreksyon erè ajan nan administrasyon an';
  const reqPoints = Math.max(0, Math.min(1000, Math.round(Number(params.pointsToRemove || 0))));
  const reqDemands = Math.max(0, Math.min(7, Math.round(Number(params.demandsToRemove || 0))));

  if (reqPoints === 0 && reqDemands === 0) {
    throw new LoyaltyValidationError('Tanpri chwazi omwen 1 Pwen oswa 1 Demann pou retire.');
  }

  try {
    return await runTransaction(db, async (tx) => {
      const profileSnap = await tx.get(profileRef);
      if (!profileSnap.exists()) {
        throw new LoyaltyValidationError(
          'Kliyan sa a poko gen okenn kazye pwen aktif pou retire ladan l.'
        );
      }

      const currentProfile = profileSnap.data() as LoyaltyProfile;
      const curPoints = Math.max(0, Math.min(1000, Math.round(Number(currentProfile.points ?? 0))));
      const curDemands = Math.max(
        0,
        Math.min(6, Math.round(Number(currentProfile.demandsAccumulated ?? 0)))
      );

      if (curPoints === 0 && curDemands === 0) {
        throw new LoyaltyValidationError(
          'Kliyan sa a deja gen 0 Pwen ak 0 Demann — pa gen anyen pou retire.'
        );
      }

      let nextPoints = Math.max(0, curPoints - reqPoints);
      let nextDemands = curDemands;

      if (reqDemands > 0) {
        if (curDemands >= reqDemands) {
          nextDemands = curDemands - reqDemands;
        } else if (reqPoints === 0 && nextPoints > 0 && reqDemands <= curDemands + LOYALTY_DEMANDS_THRESHOLD) {
          // If the 7th demand had converted into +1 point, unwrap 1 point back into demands cleanly
          nextPoints = nextPoints - 1;
          nextDemands = curDemands + LOYALTY_DEMANDS_THRESHOLD - reqDemands;
        } else {
          nextDemands = 0;
        }
      }

      if (nextPoints === curPoints && nextDemands === curDemands) {
        throw new LoyaltyValidationError(
          'Valè pwen ak demann kliyan an pa t chanje (li deja nan 0).'
        );
      }

      const displayName =
        (currentProfile.displayName || params.displayName || 'Kliyan Fòtres')
          .trim()
          .slice(0, 100) || 'Kliyan Fòtres';
      const prizeQualified = nextPoints >= LOYALTY_TARGET_POINTS;

      tx.update(profileRef, {
        displayName,
        points: nextPoints,
        demandsAccumulated: nextDemands,
        prizeQualified,
        updatedAt: serverTimestamp(),
      });

      const auditId = generateSafeId('adj');
      const noteText = `Retire: ${curPoints}→${nextPoints} Pwen, ${curDemands}→${nextDemands} Demann · Rezon: ${cleanReason}`.slice(
        0,
        300
      );
      const auditOp: LoyaltyOperation = {
        id: auditId,
        userId: params.userId,
        userName: displayName,
        phone: (params.phone || '').trim().slice(0, 30),
        operationType: 'manual_deduction',
        sourceRefId: `admin_deduct_${Date.now()}`,
        paymentMethod: 'Biwo Delmas 24',
        transactionCode: 'KOREKSYON-AJAN',
        receiptPhotoPreview: '',
        amount: 0,
        status: '↩️ Pwen Retire (Erè Ajan)',
        agentNote: noteText,
        verifiedByAgent: cleanAgent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(doc(db, 'loyaltyOperations', auditId), auditOp);

      return {
        prevPoints: curPoints,
        nextPoints,
        prevDemands: curDemands,
        nextDemands,
      };
    });
  } catch (err) {
    if (err instanceof LoyaltyValidationError) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `loyaltyProfiles/${params.userId}`);
    throw err;
  }
}

export async function revertConfirmedLoyaltyOperation(
  op: LoyaltyOperation,
  agentName: string,
  reason?: string
): Promise<{
  prevPoints: number;
  nextPoints: number;
  prevDemands: number;
  nextDemands: number;
  unwrappedFromPoint: boolean;
}> {
  const opRef = doc(db, 'loyaltyOperations', op.id);
  const profileRef = doc(db, 'loyaltyProfiles', op.userId);
  const cleanAgent = (agentName || 'Administrasyon Fòtres').trim().slice(0, 100) || 'Administrasyon Fòtres';
  const cleanReason =
    (reason || 'Koreksyon erè ajan — operasyon konfime anile ak pwen retire').trim().slice(0, 260);

  try {
    return await runTransaction(db, async (tx) => {
      const opSnap = await tx.get(opRef);
      if (!opSnap.exists()) {
        throw new LoyaltyValidationError('Operasyon fidelite sa a pa egziste ankò.');
      }
      const currentOp = opSnap.data() as LoyaltyOperation;
      if (currentOp.status !== '✅ Kòb Konfime') {
        throw new LoyaltyValidationError(
          'Se sèlman yon operasyon ki "✅ Kòb Konfime" ou ka retire pwen sou li.'
        );
      }

      const profileSnap = await tx.get(profileRef);
      const currentProfile = profileSnap.exists() ? (profileSnap.data() as LoyaltyProfile) : null;
      const curPoints = Math.max(0, Math.min(1000, Math.round(Number(currentProfile?.points ?? 0))));
      const curDemands = Math.max(
        0,
        Math.min(6, Math.round(Number(currentProfile?.demandsAccumulated ?? 0)))
      );
      const displayName =
        (currentProfile?.displayName || currentOp.userName || 'Kliyan Fòtres')
          .trim()
          .slice(0, 100) || 'Kliyan Fòtres';

      let nextPoints = curPoints;
      let nextDemands = curDemands;
      let unwrappedFromPoint = false;

      if (currentOp.operationType === 'demand_no_loan') {
        if (curDemands > 0) {
          nextDemands = curDemands - 1;
        } else if (curPoints > 0) {
          nextPoints = curPoints - 1;
          nextDemands = LOYALTY_DEMANDS_THRESHOLD - 1;
          unwrappedFromPoint = true;
        }
      } else if (
        currentOp.operationType === 'paid_loan' ||
        currentOp.operationType === 'tournament_finished' ||
        currentOp.operationType === 'blocked_savings_finished'
      ) {
        nextPoints = Math.max(0, curPoints - 1);
      }

      const prizeQualified = nextPoints >= LOYALTY_TARGET_POINTS;
      const finalNote = `${cleanReason} (${curPoints}→${nextPoints} Pwen, ${curDemands}→${nextDemands} Demann)`.slice(
        0,
        300
      );

      tx.update(opRef, {
        status: '↩️ Pwen Retire (Erè Ajan)',
        verifiedByAgent: cleanAgent,
        agentNote: finalNote,
        updatedAt: serverTimestamp(),
      });

      if (profileSnap.exists()) {
        tx.update(profileRef, {
          displayName,
          points: nextPoints,
          demandsAccumulated: nextDemands,
          prizeQualified,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(profileRef, {
          userId: currentOp.userId,
          displayName,
          points: nextPoints,
          demandsAccumulated: nextDemands,
          prizeQualified,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        prevPoints: curPoints,
        nextPoints,
        prevDemands: curDemands,
        nextDemands,
        unwrappedFromPoint,
      };
    });
  } catch (err) {
    if (err instanceof LoyaltyValidationError) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `loyaltyOperations/${op.id}`);
    throw err;
  }
}

export async function deleteLoyaltyOperation(opId: string): Promise<void> {
  if (!opId) {
    throw new LoyaltyValidationError('ID operasyon an manke.');
  }
  try {
    await deleteDoc(doc(db, 'loyaltyOperations', opId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `loyaltyOperations/${opId}`);
  }
}

export async function deleteLoyaltyProfile(userId: string): Promise<void> {
  if (!userId) {
    throw new LoyaltyValidationError('ID kliyan an manke.');
  }
  try {
    await deleteDoc(doc(db, 'loyaltyProfiles', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `loyaltyProfiles/${userId}`);
  }
}
