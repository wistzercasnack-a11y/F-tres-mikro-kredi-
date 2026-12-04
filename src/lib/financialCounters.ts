import {
  deleteDoc,
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  type DocumentSnapshot,
  type Transaction,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, retryOnOffline } from './firebase';
import { triggerJackpotContributionSafe } from './fotresGames';
import {
  buildDebitCardQrPayload,
  buildRegisteredIdKey,
  buildRegisteredPhoneKey,
  calculateCustomSavingsPlan,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  DUPLICATE_CLIENT_ALERT,
  EMPTY_CAISSES_COUNTERS,
  formatGoud,
  formatGoudDecimal,
  generateClientCode,
  generateDebitCardNumber,
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  maskIdNumber,
  maskPhoneNumber,
  normalizePhoneDigits,
  REGISTRATION_BASE_FEE,
  REGISTRATION_INSURANCE_FEE,
  REPAYMENT_INSURANCE_RATE,
  TOTAL_KANNE_CASES,
  type BlockedSavingsReservation,
  type CaissesCounters,
  type DebitCardRecord,
  type DebitCardTerminalIndex,
  type DigitalReceipt,
  type InsuranceClaim,
  type KanneSabotay,
  type LoanApplication,
  type LoanPayment,
  type LoanStatus,
  type RegisteredIdRecord,
  type RegisteredPhoneRecord,
  type TournamentRegistration,
  type UserProfile,
} from '../types/fotres';

export const CAISSES_DOC_PATH = 'publicMeta/caisses';

export function buildCaissesCountersFromSnapshot(
  snap: DocumentSnapshot | null | undefined
): CaissesCounters {
  if (!snap || !snap.exists()) {
    return { ...EMPTY_CAISSES_COUNTERS };
  }
  const d = snap.data() as Partial<CaissesCounters>;
  return {
    caissePreTotalGoud: Number(d.caissePreTotalGoud ?? 0),
    caisseAsiransTotalGoud: Number(d.caisseAsiransTotalGoud ?? 0),
    caisseEpayTournoiTotalGoud: Number(d.caisseEpayTournoiTotalGoud ?? 0),
    totalClientsCount: Number(d.totalClientsCount ?? 0),
    loanRegistrationsCount: Number(d.loanRegistrationsCount ?? 0),
    approvedLoansCount: Number(d.approvedLoansCount ?? 0),
    totalDisbursedGoud: Number(d.totalDisbursedGoud ?? 0),
    totalRepaymentsGoud: Number(d.totalRepaymentsGoud ?? 0),
    blockedSavingsCount: Number(d.blockedSavingsCount ?? 0),
    blockedSavingsAmountGoud: Number(d.blockedSavingsAmountGoud ?? 0),
    insuranceClaimsCount: Number(d.insuranceClaimsCount ?? 0),
    updatedAt: d.updatedAt,
  };
}

export function writeCaissesDeltaInTx(
  tx: Transaction,
  caissesSnap: DocumentSnapshot,
  deltas: {
    caissePreDelta?: number;
    caisseAsiransDelta?: number;
    caisseEpayTournoiDelta?: number;
    totalClientsDelta?: number;
    loanRegistrationsDelta?: number;
    approvedLoansDelta?: number;
    totalDisbursedDelta?: number;
    totalRepaymentsDelta?: number;
    blockedSavingsCountDelta?: number;
    blockedSavingsAmountDelta?: number;
    insuranceClaimsDelta?: number;
  }
) {
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const current = buildCaissesCountersFromSnapshot(caissesSnap);
  const next: CaissesCounters = {
    caissePreTotalGoud: Math.max(
      0,
      Math.round((current.caissePreTotalGoud + (deltas.caissePreDelta || 0)) * 100) / 100
    ),
    caisseAsiransTotalGoud: Math.max(
      0,
      Math.round((current.caisseAsiransTotalGoud + (deltas.caisseAsiransDelta || 0)) * 100) / 100
    ),
    caisseEpayTournoiTotalGoud: Math.max(
      0,
      Math.round(
        (current.caisseEpayTournoiTotalGoud + (deltas.caisseEpayTournoiDelta || 0)) * 100
      ) / 100
    ),
    totalClientsCount: Math.max(0, Math.round(current.totalClientsCount + (deltas.totalClientsDelta || 0))),
    loanRegistrationsCount: Math.max(
      0,
      Math.round(current.loanRegistrationsCount + (deltas.loanRegistrationsDelta || 0))
    ),
    approvedLoansCount: Math.max(
      0,
      Math.round(current.approvedLoansCount + (deltas.approvedLoansDelta || 0))
    ),
    totalDisbursedGoud: Math.max(
      0,
      Math.round((current.totalDisbursedGoud + (deltas.totalDisbursedDelta || 0)) * 100) / 100
    ),
    totalRepaymentsGoud: Math.max(
      0,
      Math.round((current.totalRepaymentsGoud + (deltas.totalRepaymentsDelta || 0)) * 100) / 100
    ),
    blockedSavingsCount: Math.max(
      0,
      Math.round(current.blockedSavingsCount + (deltas.blockedSavingsCountDelta || 0))
    ),
    blockedSavingsAmountGoud: Math.max(
      0,
      Math.round(
        (current.blockedSavingsAmountGoud + (deltas.blockedSavingsAmountDelta || 0)) * 100
      ) / 100
    ),
    insuranceClaimsCount: Math.max(
      0,
      Math.round(current.insuranceClaimsCount + (deltas.insuranceClaimsDelta || 0))
    ),
    updatedAt: serverTimestamp(),
  };

  if (caissesSnap.exists()) {
    tx.update(caissesRef, next as unknown as Record<string, unknown>);
  } else {
    tx.set(caissesRef, next);
  }
}

export async function recordNewClientAtomic(newProfile: UserProfile): Promise<void> {
  const userRef = doc(db, 'users', newProfile.uid);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    await retryOnOffline(
      () =>
        runTransaction(db, async (tx) => {
          const userSnap = await tx.get(userRef);
          if (userSnap.exists()) return;
          const caissesSnap = await tx.get(caissesRef);
          tx.set(userRef, newProfile);
          writeCaissesDeltaInTx(tx, caissesSnap, { totalClientsDelta: 1 });
        }),
      2
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${newProfile.uid}`);
  }
}

export async function recordBlockedSavingsAtomic(
  payload: BlockedSavingsReservation
): Promise<void> {
  const resRef = doc(db, 'blockedSavings', payload.id);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    await runTransaction(db, async (tx) => {
      const caissesSnap = await tx.get(caissesRef);
      tx.set(resRef, payload);
      writeCaissesDeltaInTx(tx, caissesSnap, {
        blockedSavingsCountDelta: 1,
        blockedSavingsAmountDelta: payload.amount,
        caisseEpayTournoiDelta: payload.amount,
      });
    });
    if (payload.amount > 0) {
      void triggerJackpotContributionSafe({
        entryRefId: `jp_bs_${payload.id}`,
        userId: payload.userId,
        clientCode: payload.clientCode,
        fullName: payload.fullName,
        phone: payload.phone,
        amountGoud: payload.amount,
        sourceService: 'Epay Bloke',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `blockedSavings/${payload.id}`);
  }
}

export async function recordInsuranceClaimAtomic(payload: InsuranceClaim): Promise<void> {
  const claimRef = doc(db, 'insuranceClaims', payload.id);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    await runTransaction(db, async (tx) => {
      const caissesSnap = await tx.get(caissesRef);
      tx.set(claimRef, payload);
      writeCaissesDeltaInTx(tx, caissesSnap, {
        insuranceClaimsDelta: 1,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `insuranceClaims/${payload.id}`);
  }
}

export async function recordTournamentRegistrationAtomic(
  payload: TournamentRegistration
): Promise<void> {
  const regRef = doc(db, 'tournamentRegistrations', payload.id);
  const tourneyMetaRef = doc(db, 'publicMeta', 'tournament');
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    await runTransaction(db, async (tx) => {
      const [tourneySnap, caissesSnap] = await Promise.all([
        tx.get(tourneyMetaRef),
        tx.get(caissesRef),
      ]);

      const currentSeats = tourneySnap.exists()
        ? Number(tourneySnap.data().registeredCount ?? 0)
        : 0;
      if (currentSeats >= 400) {
        throw new Error('Konkou Tournoi du Savoir la deja atenn limit 400 patisipan yo.');
      }

      tx.set(regRef, payload);
      if (tourneySnap.exists()) {
        tx.update(tourneyMetaRef, {
          registeredCount: currentSeats + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(tourneyMetaRef, {
          registeredCount: 1,
          maxCapacity: 400,
          updatedAt: serverTimestamp(),
        });
      }

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caisseEpayTournoiDelta: Number(payload.feeAmount || 500),
      });
    });
    void triggerJackpotContributionSafe({
      entryRefId: `jp_tr_${payload.id}`,
      userId: payload.userId,
      fullName: `${payload.firstName} ${payload.lastName}`.trim(),
      phone: payload.phone,
      amountGoud: Number(payload.feeAmount || 500),
      sourceService: 'Tournoi du Savoir',
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('400 patisipan')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `tournamentRegistrations/${payload.id}`);
  }
}

export async function recordAdminPaymentAtomic(params: {
  targetUser: UserProfile;
  category: LoanPayment['category'];
  amount: number;
  method: LoanPayment['method'];
  note: string;
  dateKey: string;
  periodSlot: LoanPayment['periodSlot'];
  recordedBy: string;
  addTwoPercentInsurance: boolean;
}): Promise<{ paymentId: string; insurancePaymentId?: string; insAmount?: number }> {
  const paymentId = generateSafeId('pay');
  const paymentRef = doc(db, 'loanPayments', paymentId);
  const userRef = doc(db, 'users', params.targetUser.uid);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const amt = Math.round(Math.max(0.5, params.amount) * 100) / 100;

  const shouldAddIns = params.category === 'Peman Prè' && params.addTwoPercentInsurance;
  const insAmount = shouldAddIns
    ? Math.max(1, Math.round(amt * REPAYMENT_INSURANCE_RATE * 100) / 100)
    : 0;
  const insPaymentId = shouldAddIns ? generateSafeId('ins') : undefined;
  const insRef = insPaymentId ? doc(db, 'loanPayments', insPaymentId) : null;

  try {
    await runTransaction(db, async (tx) => {
      const [userSnap, caissesSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(caissesRef),
      ]);

      const paymentPayload: LoanPayment = {
        id: paymentId,
        userId: params.targetUser.uid,
        userName: params.targetUser.displayName.slice(0, 100),
        userEmail: params.targetUser.email.slice(0, 120),
        category: params.category,
        amount: amt,
        method: params.method,
        note: params.note.trim().slice(0, 300),
        dateKey: params.dateKey,
        periodSlot: params.periodSlot,
        recordedBy: params.recordedBy.slice(0, 120),
        createdAt: serverTimestamp(),
      };
      tx.set(paymentRef, paymentPayload);

      if (params.category === 'Peman Prè' && userSnap.exists()) {
        const curWallet = Number(userSnap.data().walletBalance || 0);
        tx.update(userRef, {
          totalPaymentsMade: increment(amt),
          walletBalance: Math.max(0, Math.round((curWallet - amt) * 100) / 100),
          updatedAt: serverTimestamp(),
        });
      }

      if (shouldAddIns && insRef && insPaymentId) {
        const insPayload: LoanPayment = {
          id: insPaymentId,
          userId: params.targetUser.uid,
          userName: params.targetUser.displayName.slice(0, 100),
          userEmail: params.targetUser.email.slice(0, 120),
          category: 'Asirans 2%',
          amount: insAmount,
          method: params.method,
          note: `2% Kès Asirans Ti Machann sou vèsman ${formatGoud(amt)} G`,
          dateKey: params.dateKey,
          periodSlot: params.periodSlot,
          recordedBy: params.recordedBy.slice(0, 120),
          createdAt: serverTimestamp(),
        };
        tx.set(insRef, insPayload);
      }

      let caissePreDelta = 0;
      let caisseAsiransDelta = 0;
      let caisseEpayTournoiDelta = 0;
      let totalRepaymentsDelta = 0;

      if (params.category === 'Peman Prè') {
        caissePreDelta += amt;
        totalRepaymentsDelta += amt;
        caisseAsiransDelta += insAmount;
      } else if (params.category === 'Asirans 2%') {
        caisseAsiransDelta += amt;
      } else if (params.category === 'Tournoi 500 G') {
        caisseEpayTournoiDelta += amt;
      } else if (params.category === 'Enskripsyon 157.50 G') {
        caissePreDelta += REGISTRATION_BASE_FEE;
        caisseAsiransDelta += REGISTRATION_INSURANCE_FEE;
      } else {
        caissePreDelta += amt;
      }

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caissePreDelta,
        caisseAsiransDelta,
        caisseEpayTournoiDelta,
        totalRepaymentsDelta,
      });
    });

    void triggerJackpotContributionSafe({
      entryRefId: `jp_pay_${paymentId}`,
      userId: params.targetUser.uid,
      clientCode: params.targetUser.clientCode,
      fullName: params.targetUser.displayName,
      phone: params.targetUser.phone,
      amountGoud: amt,
      sourceService: params.category,
    });

    return { paymentId, insurancePaymentId: insPaymentId, insAmount };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `loanPayments/${paymentId}`);
    return { paymentId };
  }
}

export async function updateLoanStatusAtomic(params: {
  app: LoanApplication;
  nextStatus: LoanStatus;
  adminNote: string;
  evaluator: string;
  nextFailedAtMs: number;
  workflowStage?: import('../types/fotres').LoanWorkflowStage;
  fieldSupervisionStatus?: 'Ankou' | 'Valide';
  fieldSupervisorName?: string;
  fieldSupervisionNote?: string;
  fieldSupervisionAtLabel?: string;
  disbursementDate?: string;
  disbursementTime?: string;
  disbursementBranch?: 'Biwo Delmas 24' | 'Biwo Solino' | '';
  adminApprovedBy?: string;
  adminApprovalAtLabel?: string;
}): Promise<{ newlyApproved: boolean }> {
  const appRef = doc(db, 'loanApplications', params.app.id);
  const userRef = doc(db, 'users', params.app.userId);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  try {
    return await runTransaction(db, async (tx) => {
      const [appSnap, userSnap, caissesSnap] = await Promise.all([
        tx.get(appRef),
        tx.get(userRef),
        tx.get(caissesRef),
      ]);

      if (!appSnap.exists()) {
        throw new Error('Dosye prè sa a pa egziste ankò.');
      }

      const currentApp = appSnap.data() as LoanApplication;
      const newlyApproved = params.nextStatus === 'Apwouve' && currentApp.status !== 'Apwouve';

      const derivedStage =
        params.workflowStage ||
        (params.nextStatus === 'Apwouve'
          ? 'pre_apwouve_pou_retire'
          : params.nextStatus === '🎉 Kalifye pou Prè'
            ? currentApp.fieldSupervisionStatus === 'Valide'
              ? 'verifikasyon_administrasyon'
              : 'sipevizyon_ankete_teren'
            : params.nextStatus === '⏳ Pa Pase Tès la (Bloke 15 Jou)'
              ? 'echwe_tes_bloke'
              : params.nextStatus === 'Pa Kalifye'
                ? 'rejet_final'
                : 'tann_tes_evalyasyon');

      const updatePayload: Record<string, unknown> = {
        status: params.nextStatus,
        workflowStage: derivedStage,
        adminNote: params.adminNote.slice(0, 500),
        testFailedAtMs: params.nextFailedAtMs,
        testEvaluatedBy: params.evaluator.slice(0, 100),
        updatedAt: serverTimestamp(),
      };

      if (params.fieldSupervisionStatus !== undefined) {
        updatePayload.fieldSupervisionStatus = params.fieldSupervisionStatus;
      }
      if (params.fieldSupervisorName !== undefined) {
        updatePayload.fieldSupervisorName = params.fieldSupervisorName.slice(0, 100);
      }
      if (params.fieldSupervisionNote !== undefined) {
        updatePayload.fieldSupervisionNote = params.fieldSupervisionNote.slice(0, 400);
      }
      if (params.fieldSupervisionAtLabel !== undefined) {
        updatePayload.fieldSupervisionAtLabel = params.fieldSupervisionAtLabel.slice(0, 60);
      }
      if (params.disbursementDate !== undefined) {
        updatePayload.disbursementDate = params.disbursementDate.slice(0, 20);
      }
      if (params.disbursementTime !== undefined) {
        updatePayload.disbursementTime = params.disbursementTime.slice(0, 20);
      }
      if (params.disbursementBranch !== undefined) {
        updatePayload.disbursementBranch = params.disbursementBranch;
      }
      if (params.adminApprovedBy !== undefined) {
        updatePayload.adminApprovedBy = params.adminApprovedBy.slice(0, 100);
      }
      if (params.adminApprovalAtLabel !== undefined) {
        updatePayload.adminApprovalAtLabel = params.adminApprovalAtLabel.slice(0, 60);
      }

      tx.update(appRef, updatePayload);

      if (newlyApproved) {
        if (userSnap.exists()) {
          tx.update(userRef, {
            totalLoanDisbursed: increment(currentApp.amount),
            walletBalance: increment(currentApp.totalRepayment),
            updatedAt: serverTimestamp(),
          });
        }
        writeCaissesDeltaInTx(tx, caissesSnap, {
          approvedLoansDelta: 1,
          totalDisbursedDelta: currentApp.amount,
        });
      }

      return { newlyApproved };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loanApplications/${params.app.id}`);
    return { newlyApproved: false };
  }
}

export async function recordDigitalReceiptAtomic(receipt: import('../types/fotres').DigitalReceipt): Promise<void> {
  const receiptRef = doc(db, 'digitalReceipts', receipt.id);
  try {
    await runTransaction(db, async (tx) => {
      tx.set(receiptRef, {
        ...receipt,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `digitalReceipts/${receipt.id}`);
  }
}

export async function recordOfficeWalkInRegistrationAtomic(params: {
  clientProfile: UserProfile;
  loanApp: LoanApplication;
  detectedIdNumber?: string;
  agentName: string;
  agentCode: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  receipt: import('../types/fotres').DigitalReceipt;
}): Promise<void> {
  const typedIdKey = buildRegisteredIdKey(params.loanApp.idType, params.loanApp.idNumber);
  const detectedIdKey = params.detectedIdNumber
    ? buildRegisteredIdKey(params.loanApp.idType, params.detectedIdNumber)
    : '';
  const phoneKey = buildRegisteredPhoneKey(params.clientProfile.phone);

  if (!typedIdKey) {
    throw new Error(`Tanpri antre yon nimewo ${params.loanApp.idType} ki valid (omwen 4 karaktè).`);
  }

  const userRef = doc(db, 'users', params.clientProfile.uid);
  const appRef = doc(db, 'loanApplications', params.loanApp.id);
  const loyaltyRef = doc(db, 'loyaltyProfiles', params.clientProfile.uid);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const receiptRef = doc(db, 'digitalReceipts', params.receipt.id);
  const typedIdRef = doc(db, 'registeredIds', typedIdKey);
  const detectedIdRef =
    detectedIdKey && detectedIdKey !== typedIdKey
      ? doc(db, 'registeredIds', detectedIdKey)
      : null;
  const phoneRef = phoneKey ? doc(db, 'registeredPhones', phoneKey) : null;
  const payId = generateSafeId('pay');
  const payRef = doc(db, 'loanPayments', payId);

  try {
    await runTransaction(db, async (tx) => {
      const [userSnap, loyaltySnap, caissesSnap, typedIdSnap, detectedIdSnap, phoneSnap] =
        await Promise.all([
          tx.get(userRef),
          tx.get(loyaltyRef),
          tx.get(caissesRef),
          tx.get(typedIdRef),
          detectedIdRef ? tx.get(detectedIdRef) : Promise.resolve(null),
          phoneRef ? tx.get(phoneRef) : Promise.resolve(null),
        ]);

      if (
        typedIdSnap.exists() ||
        (detectedIdSnap && detectedIdSnap.exists()) ||
        (phoneSnap && phoneSnap.exists())
      ) {
        throw new Error(DUPLICATE_CLIENT_ALERT);
      }

      const isNewClient = !userSnap.exists();
      if (isNewClient) {
        tx.set(userRef, {
          ...params.clientProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const regIdDoc: RegisteredIdRecord = {
        idKey: typedIdKey,
        idType: params.loanApp.idType,
        maskedNumber: maskIdNumber(params.loanApp.idNumber),
        ownerUserId: params.clientProfile.uid,
        lastApplicationId: params.loanApp.id,
        status: 'Ankou',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(typedIdRef, regIdDoc);

      if (phoneRef && phoneKey) {
        const regPhoneDoc: RegisteredPhoneRecord = {
          phoneKey,
          maskedPhone: maskPhoneNumber(params.clientProfile.phone),
          ownerUserId: params.clientProfile.uid,
          lastApplicationId: params.loanApp.id,
          status: 'Ankou',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(phoneRef, regPhoneDoc);
      }

      tx.set(appRef, {
        ...params.loanApp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!loyaltySnap.exists()) {
        tx.set(loyaltyRef, {
          userId: params.clientProfile.uid,
          displayName: params.clientProfile.displayName.slice(0, 100),
          points: 0,
          demandsAccumulated: 0,
          prizeQualified: false,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(payRef, {
        id: payId,
        userId: params.clientProfile.uid,
        userName: params.clientProfile.displayName.slice(0, 100),
        userEmail: params.clientProfile.email.slice(0, 120),
        category: 'Enskripsyon 157.50 G',
        amount: 157.5,
        method: params.branch,
        note: `Enskripsyon Kach nan Biwo (${params.agentName} · ${params.agentCode})`,
        dateKey: params.receipt.dateLabel.slice(0, 10).match(/^\d{4}-/)
          ? params.receipt.dateLabel.slice(0, 10)
          : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Port-au-Prince' }).format(new Date()),
        periodSlot: '08:00 - 16:00',
        recordedBy: `${params.agentName} (${params.agentCode})`,
        createdAt: serverTimestamp(),
      });

      tx.set(receiptRef, {
        ...params.receipt,
        createdAt: serverTimestamp(),
      });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        totalClientsDelta: isNewClient ? 1 : 0,
        loanRegistrationsDelta: 1,
        caissePreDelta: REGISTRATION_BASE_FEE,
        caisseAsiransDelta: REGISTRATION_INSURANCE_FEE,
      });
    });
    void triggerJackpotContributionSafe({
      entryRefId: `jp_wi_${params.loanApp.id}`,
      userId: params.clientProfile.uid,
      clientCode: params.clientProfile.clientCode,
      fullName: params.clientProfile.displayName,
      phone: params.clientProfile.phone,
      amountGoud: 157.5,
      sourceService: 'Enskripsyon Gichè Biwo',
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.startsWith('🚨') || err.message.startsWith('🚫') || err.message.startsWith('Tanpri'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `loanApplications/${params.loanApp.id}`);
  }
}

export async function recordKanneSabotayTransactionAtomic(params: {
  kanneId: string;
  mode: 'deposit' | 'withdrawal';
  casesCount: number;
  amount: number;
  agentName: string;
  agentCode: string;
  depositTimestampLabel?: string;
  receipt: DigitalReceipt;
}): Promise<{
  newBalance: number;
  newFilledCases: number;
  feeDeductedNow: number;
  totalFeesDeducted: number;
  crossedMilestones: number[];
}> {
  const kanneRef = doc(db, 'kanneSabotay', params.kanneId);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const receiptRef = doc(db, 'digitalReceipts', params.receipt.id);
  const cardRef = params.receipt.userId ? doc(db, 'debitCards', params.receipt.userId) : null;
  const termNums = params.receipt.userId ? generateDebitCardNumber(params.receipt.userId) : null;
  const terminalRef = termNums ? doc(db, 'debitCardTerminals', termNums.cardNumberNormalized) : null;
  const jyaRef = params.receipt.userId ? doc(db, 'jenYoAnvan', params.receipt.userId) : null;

  try {
    return await runTransaction(db, async (tx) => {
      const [kanneSnap, caissesSnap, cardSnap, terminalSnap, jyaSnap] = await Promise.all([
        tx.get(kanneRef),
        tx.get(caissesRef),
        cardRef ? tx.get(cardRef) : Promise.resolve(null),
        terminalRef ? tx.get(terminalRef) : Promise.resolve(null),
        jyaRef ? tx.get(jyaRef) : Promise.resolve(null),
      ]);
      if (!kanneSnap.exists()) {
        throw new Error('Kanè Sabotay sa a pa egziste.');
      }
      const current = kanneSnap.data() as KanneSabotay;
      const prevBalance = Number(current.currentBalance || 0);
      const prevFilled = Number(current.filledCases || 0);
      let nextBalance = prevBalance;
      let nextFilled = prevFilled;
      let nextStatus = current.status;
      let caisseEpayDelta = 0;
      let caissePreFeeDelta = 0;

      const targetCases = Math.max(1, Number(current.totalCases || TOTAL_KANNE_CASES));
      const feeInterval = 20;
      const feeAmount = 50;

      const nextTotalCases = targetCases;
      const nextTargetTotal =
        Number(current.targetTotal || 0) > 0
          ? Number(current.targetTotal)
          : Math.round(Number(current.handAmount || 0) * targetCases * 100) / 100;
      let nextFeesDeducted = Number(current.managementFeesDeducted || 0);
      let nextMilestonesPaid = Number(
        current.feeMilestonesPaid ?? Math.floor(prevFilled / feeInterval)
      );
      let feeDeductedNow = 0;
      const crossedMilestones: number[] = [];

      let caseDatesMap: Record<string, string> = {};
      try {
        if (current.caseDatesJson) {
          const parsed = JSON.parse(current.caseDatesJson) as Record<string, string>;
          if (parsed && typeof parsed === 'object') {
            caseDatesMap = { ...parsed };
          }
        }
      } catch {
        caseDatesMap = {};
      }

      const stampLabel = (
        params.depositTimestampLabel ||
        `${params.receipt.dateLabel} · ${params.receipt.timeLabel}`
      ).slice(0, 60);
      const compactStamp = stampLabel.replace(/\/\d{4}/g, '').slice(0, 22);

      if (params.mode === 'deposit') {
        const addedCases = Math.max(1, Math.round(params.casesCount));
        nextFilled = Math.min(targetCases, prevFilled + addedCases);

        for (let c = prevFilled + 1; c <= nextFilled; c += 1) {
          caseDatesMap[String(c)] = compactStamp;
        }

        const totalMilestonesReached = Math.floor(nextFilled / feeInterval);
        if (totalMilestonesReached > nextMilestonesPaid) {
          for (let m = nextMilestonesPaid + 1; m <= totalMilestonesReached; m += 1) {
            crossedMilestones.push(m * feeInterval);
          }
          const newlyCrossed = totalMilestonesReached - nextMilestonesPaid;
          feeDeductedNow = newlyCrossed * feeAmount;
          nextMilestonesPaid = totalMilestonesReached;
          nextFeesDeducted = Math.round((nextFeesDeducted + feeDeductedNow) * 100) / 100;
        }

        nextBalance = Math.max(
          0,
          Math.round((prevBalance + params.amount - feeDeductedNow) * 100) / 100
        );
        if (nextFilled >= targetCases) {
          nextStatus = 'Konplete';
        } else if (nextStatus === 'Konplete') {
          nextStatus = 'Aktif';
        }
        caisseEpayDelta = Math.round((params.amount - feeDeductedNow) * 100) / 100;
        caissePreFeeDelta = feeDeductedNow;
      } else {
        if (params.amount > prevBalance) {
          throw new Error('Montan retrè a pi gwo pase balans ki nan Kanè Sabotay la.');
        }
        nextBalance = Math.max(0, Math.round((prevBalance - params.amount) * 100) / 100);
        if (nextBalance === 0) {
          nextStatus = 'Retire';
        }
        caisseEpayDelta = -params.amount;
      }

      const serializedDates = JSON.stringify(caseDatesMap).slice(0, 24900);
      const feeSuffix =
        feeDeductedNow > 0
          ? ` · Frè jesyon palye 20 jou (Kaz ${crossedMilestones.map((m) => `#${m}`).join(', ')}): -${feeDeductedNow} Goud`
          : '';
      const finalReceiptNotes = `${params.receipt.notes || ''}${feeSuffix}`.slice(0, 300);

      tx.update(kanneRef, {
        totalCases: nextTotalCases,
        targetTotal: nextTargetTotal,
        currentBalance: nextBalance,
        filledCases: nextFilled,
        managementFeesDeducted: nextFeesDeducted,
        feeMilestonesPaid: nextMilestonesPaid,
        caseDatesJson: serializedDates,
        lastDepositAtLabel: params.mode === 'deposit' ? stampLabel : current.lastDepositAtLabel || stampLabel,
        lastReceiptNumber: params.receipt.receiptNumber.slice(0, 30),
        status: nextStatus,
        lastAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
        updatedAt: serverTimestamp(),
      });

      // Automatically unlock client's Debit Card once validated balance reaches >= 500.00 Goud
      if (cardRef && cardSnap?.exists()) {
        const cardData = cardSnap.data() as DebitCardRecord;
        const shouldActivateCard =
          params.mode === 'deposit' &&
          nextBalance >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD &&
          cardData.status === 'Ap Tann Depo 500G';
        if (shouldActivateCard) {
          tx.update(cardRef, {
            status: 'Aktif',
            activationDepositValidated: true,
            initialDepositAmount: Math.max(Number(cardData.initialDepositAmount || 0), nextBalance),
            activatedByAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
            activatedAtLabel: stampLabel,
            updatedAt: serverTimestamp(),
          });
        }
        if (terminalRef && terminalSnap?.exists()) {
          tx.update(terminalRef, {
            activeKanneId: params.kanneId,
            activeKanneTitle: current.title.slice(0, 100),
            availableBalanceGoud: nextBalance,
            ...(shouldActivateCard
              ? {
                  status: 'Aktif',
                  activationDepositValidated: true,
                  initialDepositAmount: Math.max(Number(cardData.initialDepositAmount || 0), nextBalance),
                }
              : {}),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (jyaRef && jyaSnap?.exists()) {
        tx.update(jyaRef, {
          kanneBalanceSnapshot: nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(receiptRef, {
        ...params.receipt,
        notes: finalReceiptNotes,
        newBalance: nextBalance,
        createdAt: serverTimestamp(),
      });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caisseEpayTournoiDelta: caisseEpayDelta,
        caissePreDelta: caissePreFeeDelta,
      });

      return {
        newBalance: nextBalance,
        newFilledCases: nextFilled,
        feeDeductedNow,
        totalFeesDeducted: nextFeesDeducted,
        crossedMilestones,
      };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Kanè')) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `kanneSabotay/${params.kanneId}`);
    return {
      newBalance: 0,
      newFilledCases: 0,
      feeDeductedNow: 0,
      totalFeesDeducted: 0,
      crossedMilestones: [],
    };
  }
}

export async function createAgentPersonalizedKanneAtomic(params: {
  fullName: string;
  phone: string;
  cinNumber: string;
  idPhotoPreview: string;
  clientSignatureDataUrl: string;
  title: string;
  dailyAmount: number;
  days: number;
  initialDepositGoud: number;
  agentName: string;
  agentCode: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  zone?: string;
  existingClient?: UserProfile | null;
}): Promise<{
  kanne: KanneSabotay;
  clientProfile: UserProfile;
  receipt: DigitalReceipt;
  debitCardActivated: boolean;
}> {
  const digits = normalizePhoneDigits(params.phone);
  if (params.fullName.trim().length < 2 || digits.length < 7) {
    throw new Error('Tanpri antre non konplè kliyan an ak yon nimewo telefòn valab.');
  }
  const cleanCin = params.cinNumber.trim();
  if (cleanCin.length < 4 || !params.idPhotoPreview) {
    throw new Error('Tanpri antre nimewo Kat Idantite (CIN) kliyan an epi mete foto kat la.');
  }
  if (!params.clientSignatureDataUrl) {
    throw new Error('Tanpri pran siyati taktil kliyan an sou ekran an.');
  }

  const plan = calculateCustomSavingsPlan(params.dailyAmount, params.days);
  if (plan.dailyAmount <= 0 || plan.days < 1) {
    throw new Error('Antre yon montan pa jou ak yon kantite jou ki valab.');
  }

  const rawInitial = Math.max(0, Math.round((Number(params.initialDepositGoud) || 0) * 100) / 100);
  const initialCases =
    rawInitial > 0 ? Math.min(plan.days, Math.max(1, Math.round(rawInitial / plan.dailyAmount))) : 0;

  const targetUid =
    params.existingClient?.uid || `walkin_${digits}_${Date.now().toString(36)}`.slice(0, 120);
  const clientCode = params.existingClient?.clientCode || generateClientCode(targetUid);
  const kanneId = generateSafeId('kanne');
  const receiptId = generateSafeId('rcpt');
  const receiptNumber = generateReceiptNumber();
  const haiti = getHaitiTimeInfo();
  const stampLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`;
  const compactStamp = stampLabel.replace(/\/\d{4}/g, '').slice(0, 22);

  const feeInterval = 20;
  const feeAmount = 50;
  const milestonesReached = Math.floor(initialCases / feeInterval);
  const feeDeductedNow = milestonesReached * feeAmount;
  const netBalance = Math.max(0, Math.round((rawInitial - feeDeductedNow) * 100) / 100);

  const caseDatesMap: Record<string, string> = {};
  for (let c = 1; c <= initialCases; c += 1) {
    caseDatesMap[String(c)] = compactStamp;
  }

  const kanneTitle =
    params.title.trim().slice(0, 100) ||
    `Plan Pèsonalize ${formatGoudDecimal(plan.dailyAmount)} G × ${plan.days} Jou`;

  const clientProfile: UserProfile = {
    uid: targetUid,
    clientCode,
    displayName: params.existingClient?.displayName || params.fullName.trim().slice(0, 100),
    email: params.existingClient?.email || `${clientCode.toLowerCase()}@fotres.local`,
    phone: params.phone.trim().slice(0, 30),
    phoneNormalized: digits,
    zone: params.existingClient?.zone || params.zone || (params.branch === 'Biwo Solino' ? 'Solino' : 'Delmas 24'),
    clientStatus: params.existingClient?.clientStatus || '🟢 Fidèl',
    walletBalance: Number(params.existingClient?.walletBalance || 0),
    totalLoanDisbursed: Number(params.existingClient?.totalLoanDisbursed || 0),
    totalPaymentsMade: Number(params.existingClient?.totalPaymentsMade || 0),
  };

  const kanneDoc: KanneSabotay = {
    id: kanneId,
    userId: targetUid,
    clientCode,
    userName: clientProfile.displayName,
    phone: clientProfile.phone,
    phoneNormalized: digits,
    title: kanneTitle,
    handAmount: plan.dailyAmount,
    totalCases: plan.days,
    filledCases: initialCases,
    currentBalance: netBalance,
    targetTotal: plan.totalAmount,
    managementFeesDeducted: feeDeductedNow,
    feeMilestonesPaid: milestonesReached,
    caseDatesJson: JSON.stringify(caseDatesMap).slice(0, 24900),
    lastDepositAtLabel: stampLabel,
    lastReceiptNumber: receiptNumber,
    lastAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
    clientCinNumber: cleanCin.slice(0, 60),
    idPhotoPreview: params.idPhotoPreview.slice(0, 350000),
    clientSignatureDataUrl: params.clientSignatureDataUrl.slice(0, 200000),
    maturityDateLabel: plan.releaseDateLabel,
    maturityAtMs: plan.releaseAtMs,
    openedByAgentName: params.agentName.slice(0, 100),
    openedByAgentCode: params.agentCode.slice(0, 40),
    status: initialCases >= plan.days ? 'Konplete' : 'Aktif',
  };

  const debitCardActivated = netBalance >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD;
  const { cardNumber, cardNumberNormalized, last4 } = generateDebitCardNumber(targetUid);
  const qrPayload = buildDebitCardQrPayload(targetUid, last4, clientCode, cardNumberNormalized);

  const receiptDoc: DigitalReceipt = {
    id: receiptId,
    receiptNumber,
    userId: targetUid,
    clientCode,
    clientName: clientProfile.displayName,
    clientPhone: clientProfile.phone,
    operationType: 'Depo Kanè Sabotay',
    amount: rawInitial,
    newBalance: netBalance,
    loyaltyPoints: 0,
    agentName: params.agentName.slice(0, 100),
    agentCode: params.agentCode.slice(0, 40),
    branch: params.branch,
    dateLabel: haiti.dateLabel,
    timeLabel: haiti.timeLabel,
    notes: `Kanè Pèsonalize "${kanneTitle}" (${formatGoudDecimal(plan.dailyAmount)} G/jou × ${plan.days} jou · Total plan: ${formatGoudDecimal(plan.totalAmount)} G · Liberasyon: ${plan.releaseDateLabel})`,
  };

  const userRef = doc(db, 'users', targetUid);
  const kanneRef = doc(db, 'kanneSabotay', kanneId);
  const receiptRef = doc(db, 'digitalReceipts', receiptId);
  const cardRef = doc(db, 'debitCards', targetUid);
  const terminalRef = doc(db, 'debitCardTerminals', cardNumberNormalized);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const loyaltyRef = doc(db, 'loyaltyProfiles', targetUid);

  try {
    await runTransaction(db, async (tx) => {
      const [userSnap, caissesSnap, cardSnap, loyaltySnap] = await Promise.all([
        tx.get(userRef),
        tx.get(caissesRef),
        tx.get(cardRef),
        tx.get(loyaltyRef),
      ]);

      const loyaltyPoints = loyaltySnap.exists() ? Number(loyaltySnap.data().points || 0) : 0;
      receiptDoc.loyaltyPoints = loyaltyPoints;

      let isNewUser = false;
      if (!userSnap.exists()) {
        isNewUser = true;
        tx.set(userRef, {
          ...clientProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(kanneRef, {
        ...kanneDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(receiptRef, {
        ...receiptDoc,
        createdAt: serverTimestamp(),
      });

      const prevCard = cardSnap.exists() ? (cardSnap.data() as DebitCardRecord) : null;
      const shouldActivate =
        debitCardActivated ||
        Boolean(prevCard?.activationDepositValidated) ||
        prevCard?.status === 'Aktif';
      const cardStatus: DebitCardRecord['status'] =
        prevCard?.status === 'Bloke'
          ? 'Bloke'
          : shouldActivate
            ? 'Aktif'
            : 'Ap Tann Depo 500G';

      if (!prevCard) {
        const newCard: DebitCardRecord = {
          id: targetUid,
          userId: targetUid,
          clientCode,
          holderName: clientProfile.displayName,
          phone: clientProfile.phone,
          cardNumber,
          cardNumberNormalized,
          last4,
          qrPayload,
          pinHash: '',
          hasPin: false,
          status: cardStatus,
          activationDepositValidated: shouldActivate,
          initialDepositAmount: netBalance,
          ...(shouldActivate
            ? {
                activatedByAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
                activatedAtLabel: stampLabel,
              }
            : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(cardRef, newCard);
      } else if (debitCardActivated && prevCard.status === 'Ap Tann Depo 500G') {
        tx.update(cardRef, {
          status: 'Aktif',
          activationDepositValidated: true,
          initialDepositAmount: Math.max(Number(prevCard.initialDepositAmount || 0), netBalance),
          activatedByAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
          activatedAtLabel: stampLabel,
          updatedAt: serverTimestamp(),
        });
      }

      const termPayload: DebitCardTerminalIndex = {
        cardNumberNormalized,
        cardId: targetUid,
        userId: targetUid,
        last4,
        clientCode,
        holderName: clientProfile.displayName,
        status: cardStatus,
        activationDepositValidated: shouldActivate,
        initialDepositAmount: Math.max(Number(prevCard?.initialDepositAmount || 0), netBalance),
        hasPin: Boolean(prevCard?.hasPin),
        pinHash: prevCard?.pinHash || '',
        activeKanneId: kanneId,
        activeKanneTitle: kanneTitle,
        availableBalanceGoud: netBalance,
        updatedAt: serverTimestamp(),
      };
      tx.set(terminalRef, termPayload, { merge: true });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caisseEpayTournoiDelta: netBalance,
        caissePreDelta: feeDeductedNow,
        totalClientsDelta: isNewUser ? 1 : 0,
      });
    });

    return {
      kanne: kanneDoc,
      clientProfile,
      receipt: receiptDoc,
      debitCardActivated,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `kanneSabotay/${kanneId}`);
    throw err;
  }
}

export async function deleteKanneSabotayByStaff(kanneId: string): Promise<void> {
  const kanneRef = doc(db, 'kanneSabotay', kanneId);
  try {
    await deleteDoc(kanneRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `kanneSabotay/${kanneId}`);
    throw err;
  }
}

export async function recordOfficeLoanRepaymentAtomic(params: {
  targetUser: UserProfile;
  amount: number;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  note: string;
  dateKey: string;
  periodSlot: import('../types/fotres').PeriodSlot;
  agentName: string;
  agentCode: string;
  awardLoyaltyPoint: boolean;
  receipt: import('../types/fotres').DigitalReceipt;
}): Promise<{ newWalletBalance: number; newLoyaltyPoints: number }> {
  const paymentId = generateSafeId('pay');
  const insPaymentId = generateSafeId('ins');
  const paymentRef = doc(db, 'loanPayments', paymentId);
  const insRef = doc(db, 'loanPayments', insPaymentId);
  const userRef = doc(db, 'users', params.targetUser.uid);
  const loyaltyRef = doc(db, 'loyaltyProfiles', params.targetUser.uid);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const receiptRef = doc(db, 'digitalReceipts', params.receipt.id);

  const amt = Math.round(Math.max(1, params.amount) * 100) / 100;
  const insAmount = Math.max(1, Math.round(amt * REPAYMENT_INSURANCE_RATE * 100) / 100);

  try {
    const res = await runTransaction(db, async (tx) => {
      const [userSnap, loyaltySnap, caissesSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(loyaltyRef),
        tx.get(caissesRef),
      ]);

      const curWallet = userSnap.exists() ? Number(userSnap.data().walletBalance || 0) : 0;
      const newWalletBalance = Math.max(0, Math.round((curWallet - amt) * 100) / 100);

      tx.set(paymentRef, {
        id: paymentId,
        userId: params.targetUser.uid,
        userName: params.targetUser.displayName.slice(0, 100),
        userEmail: params.targetUser.email.slice(0, 120),
        category: 'Peman Prè',
        amount: amt,
        method: params.branch,
        note: `${params.note} · Resi ${params.receipt.receiptNumber}`.slice(0, 300),
        dateKey: params.dateKey,
        periodSlot: params.periodSlot,
        recordedBy: `${params.agentName} (${params.agentCode})`.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      tx.set(insRef, {
        id: insPaymentId,
        userId: params.targetUser.uid,
        userName: params.targetUser.displayName.slice(0, 100),
        userEmail: params.targetUser.email.slice(0, 120),
        category: 'Asirans 2%',
        amount: insAmount,
        method: params.branch,
        note: `2% Kès Asirans Ti Machann sou vèsman ${formatGoud(amt)} G`,
        dateKey: params.dateKey,
        periodSlot: params.periodSlot,
        recordedBy: `${params.agentName} (${params.agentCode})`.slice(0, 120),
        createdAt: serverTimestamp(),
      });

      if (userSnap.exists()) {
        tx.update(userRef, {
          totalPaymentsMade: increment(amt),
          walletBalance: newWalletBalance,
          updatedAt: serverTimestamp(),
        });
      }

      const curPoints = loyaltySnap.exists() ? Number(loyaltySnap.data().points || 0) : 0;
      const curDemands = loyaltySnap.exists()
        ? Number(loyaltySnap.data().demandsAccumulated || 0)
        : 0;
      const nextPoints = params.awardLoyaltyPoint ? Math.min(1000, curPoints + 1) : curPoints;
      const nextQualified = nextPoints >= 30;

      if (loyaltySnap.exists()) {
        tx.update(loyaltyRef, {
          points: nextPoints,
          prizeQualified: nextQualified,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(loyaltyRef, {
          userId: params.targetUser.uid,
          displayName: params.targetUser.displayName.slice(0, 100),
          points: nextPoints,
          demandsAccumulated: curDemands,
          prizeQualified: nextQualified,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(receiptRef, {
        ...params.receipt,
        newBalance: newWalletBalance,
        loyaltyPoints: nextPoints,
        createdAt: serverTimestamp(),
      });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caissePreDelta: amt,
        caisseAsiransDelta: insAmount,
        totalRepaymentsDelta: amt,
      });

      return { newWalletBalance, newLoyaltyPoints: nextPoints };
    });

    void triggerJackpotContributionSafe({
      entryRefId: `jp_rep_${paymentId}`,
      userId: params.targetUser.uid,
      clientCode: params.targetUser.clientCode,
      fullName: params.targetUser.displayName,
      phone: params.targetUser.phone,
      amountGoud: amt,
      sourceService: 'Vèsman Prè Biwo',
    });

    return res;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `loanPayments/${paymentId}`);
    return { newWalletBalance: 0, newLoyaltyPoints: 0 };
  }
}
