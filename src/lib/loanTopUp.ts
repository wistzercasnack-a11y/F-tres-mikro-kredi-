import {
  doc,
  increment,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { writeCaissesDeltaInTx } from './financialCounters';
import { sanitizeTextInput } from './security';
import {
  formatGoudDecimal,
  generateClientCode,
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  isAdminEmail,
  LOAN_INTEREST_RATE,
  LOAN_TOPUP_MAX_AMOUNT_GOUD,
  LOAN_TOPUP_MIN_AMOUNT_GOUD,
  LOAN_TOPUP_MIN_PAID_PERCENT,
  type DigitalReceipt,
  type LoanApplication,
  type LoanTopUpRequest,
  type LoyaltyProfile,
} from '../types/fotres';

export async function submitLoanTopUpRequestAtomic(params: {
  loan: LoanApplication;
  paidAmountAtRequestGoud: number;
  paidPercentAtRequest: number;
  hasLateStatus: boolean;
  existingRequests: LoanTopUpRequest[];
  requestedAmountGoud: number;
  preferredBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  clientNote?: string;
}): Promise<LoanTopUpRequest> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont verifye w la pou w mande yon Ralonj Kapital.');
  }
  if (params.loan.userId !== currentUser.uid) {
    throw new Error('Ou ka mande Ralonj sèlman pou pwòp prè pa w la.');
  }
  if (params.loan.status !== 'Apwouve') {
    throw new Error('Ou dwe gen yon prè aktif ki apwouve pou w mande Ralonj Kapital.');
  }
  if (params.hasLateStatus) {
    throw new Error(
      'Demann Ralonj bloke paske gen yon reta sou kont lan. Ou dwe peye san reta pou w kalifye.'
    );
  }
  if (params.paidPercentAtRequest < LOAN_TOPUP_MIN_PAID_PERCENT) {
    throw new Error(
      `Ou dwe fin peye omwen ${LOAN_TOPUP_MIN_PAID_PERCENT}% nan prè aktif ou a anvan w mande Ralonj.`
    );
  }

  const duplicatePending = params.existingRequests.find(
    (r) =>
      r.loanApplicationId === params.loan.id &&
      (r.status === 'Ankou' || r.status === 'Apwouve')
  );
  if (duplicatePending) {
    throw new Error(
      duplicatePending.status === 'Apwouve'
        ? 'Ou deja gen yon Ralonj ki apwouve! Pase nan biwo a pou w touche l.'
        : 'Ou deja gen yon demann Ralonj ki ap tann validasyon Administrasyon an.'
    );
  }

  const requestedAmountGoud = Math.round(Number(params.requestedAmountGoud) || 0);
  if (
    requestedAmountGoud < LOAN_TOPUP_MIN_AMOUNT_GOUD ||
    requestedAmountGoud > LOAN_TOPUP_MAX_AMOUNT_GOUD
  ) {
    throw new Error(
      `Montan Ralonj Kapital (Top-Up) la dwe ant ${LOAN_TOPUP_MIN_AMOUNT_GOUD.toLocaleString('en-US')} Goud ak ${LOAN_TOPUP_MAX_AMOUNT_GOUD.toLocaleString('en-US')} Goud.`
    );
  }

  const h = getHaitiTimeInfo();
  const topUpId = generateSafeId('topup');
  const topUpTotalRepaymentGoud =
    Math.round(requestedAmountGoud * (1 + LOAN_INTEREST_RATE) * 100) / 100;

  const payload: LoanTopUpRequest = {
    id: topUpId,
    userId: currentUser.uid,
    clientCode: (params.loan.clientCode || generateClientCode(currentUser.uid)).slice(0, 24),
    clientName: sanitizeTextInput(params.loan.fullName, 100) || 'Kliyan Fòtres',
    clientPhone: sanitizeTextInput(params.loan.phone, 30),
    loanApplicationId: params.loan.id,
    loanReferenceCode: (params.loan.loanReferenceCode || params.loan.id).slice(0, 60),
    originalLoanAmountGoud: Math.max(0, Number(params.loan.amount || 0)),
    originalTotalRepaymentGoud: Math.max(0, Number(params.loan.totalRepayment || 0)),
    paidAmountAtRequestGoud: Math.max(
      0,
      Math.round(Number(params.paidAmountAtRequestGoud || 0) * 100) / 100
    ),
    paidPercentAtRequest: Math.min(100, Math.round(Number(params.paidPercentAtRequest) * 10) / 10),
    requestedAmountGoud,
    topUpTotalRepaymentGoud,
    preferredBranch: params.preferredBranch,
    clientNote: sanitizeTextInput(params.clientNote || '', 300),
    status: 'Ankou',
    disbursementBranch: '',
    disbursementDate: '',
    disbursementTime: '',
    adminNote: '',
    approvedBy: '',
    approvedAtLabel: '',
    handedOutByAgentCode: '',
    handedOutAtLabel: '',
    receiptNumber: '',
    createdAtLabel: `${h.dateLabel} · ${h.timeLabel}`.slice(0, 60),
  };

  try {
    await runTransaction(db, async (tx) => {
      tx.set(doc(db, 'loanTopUpRequests', topUpId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `loanTopUpRequests/${topUpId}`);
    throw err;
  }
}

export async function reviewLoanTopUpByAdminAtomic(params: {
  request: LoanTopUpRequest;
  decision: 'Apwouve' | 'Rejte';
  disbursementBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  disbursementDate: string;
  disbursementTime: string;
  adminNote?: string;
}): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error(
      'Sekirite Strik : Se sèl Direksyon Administrasyon an (Espas Admin) ki gen dwa apwouve oswa rejte yon Ralonj Kapital (Top-Up).'
    );
  }

  const reqRef = doc(db, 'loanTopUpRequests', params.request.id);
  const h = getHaitiTimeInfo();
  const atLabel = `${h.dateLabel} · ${h.timeLabel}`.slice(0, 60);

  if (params.decision === 'Apwouve') {
    const cleanDate = params.disbursementDate.trim().slice(0, 20);
    const cleanTime = params.disbursementTime.trim().slice(0, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !cleanTime) {
      throw new Error('Tanpri fikse dat ak lè kliyan an ka vin pran Ralonj lan nan biwo a.');
    }
  }

  const finalAdminNote =
    sanitizeTextInput(params.adminNote || '', 300) ||
    (params.decision === 'Apwouve'
      ? `✅ Ralonj ${formatGoudDecimal(params.request.requestedAmountGoud)} Goud apwouve! Pase nan ${params.disbursementBranch} jou ki ${params.disbursementDate} a ${params.disbursementTime}.`
      : 'Demann Ralonj la pa t ka aksepte kounye a. Kontakte Administrasyon an.');

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists()) {
        throw new Error('Demann Ralonj sa a pa egziste ankò.');
      }
      const current = snap.data() as LoanTopUpRequest;
      if (current.status !== 'Ankou') {
        throw new Error(`Demann sa a deja trete (${current.status}).`);
      }

      tx.update(reqRef, {
        status: params.decision,
        disbursementBranch: params.decision === 'Apwouve' ? params.disbursementBranch : '',
        disbursementDate:
          params.decision === 'Apwouve' ? params.disbursementDate.trim().slice(0, 20) : '',
        disbursementTime:
          params.decision === 'Apwouve' ? params.disbursementTime.trim().slice(0, 20) : '',
        adminNote: finalAdminNote,
        approvedBy: 'Direksyon Administrasyon',
        approvedAtLabel: atLabel,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loanTopUpRequests/${params.request.id}`);
    throw err;
  }
}

export async function disburseApprovedLoanTopUpAtomic(params: {
  request: LoanTopUpRequest;
  agentName: string;
  agentCode: string;
  branch: 'Biwo Delmas 24' | 'Biwo Solino';
}): Promise<{ receipt: DigitalReceipt; receiptNumber: string }> {
  const topUpRef = doc(db, 'loanTopUpRequests', params.request.id);
  const loanRef = doc(db, 'loanApplications', params.request.loanApplicationId);
  const userRef = doc(db, 'users', params.request.userId);
  const loyaltyRef = doc(db, 'loyaltyProfiles', params.request.userId);
  const caissesRef = doc(db, 'publicMeta', 'caisses');

  const h = getHaitiTimeInfo();
  const handedOutAtLabel = `${h.dateLabel} · ${h.timeLabel}`.slice(0, 60);
  const receiptNumber = generateReceiptNumber();
  const receiptId = generateSafeId('rcpt');
  const receiptRef = doc(db, 'digitalReceipts', receiptId);

  const cleanAgentCode = sanitizeTextInput(params.agentCode, 40) || 'AJAN-BIWO';
  const cleanAgentName = sanitizeTextInput(params.agentName || cleanAgentCode, 100) || cleanAgentCode;

  let finalBalance = 0;
  let finalLoyaltyPoints = 0;

  try {
    await runTransaction(db, async (tx) => {
      const [topUpSnap, loanSnap, userSnap, loyaltySnap, caissesSnap] = await Promise.all([
        tx.get(topUpRef),
        tx.get(loanRef),
        tx.get(userRef),
        tx.get(loyaltyRef),
        tx.get(caissesRef),
      ]);

      if (!topUpSnap.exists()) {
        throw new Error('Demann Ralonj sa a pa jwenn.');
      }
      const currentReq = topUpSnap.data() as LoanTopUpRequest;
      if (currentReq.status !== 'Apwouve') {
        throw new Error(
          currentReq.status === 'Ankou'
            ? 'Sekirite Strik : Demann Ralonj sa a poko apwouve pa Administrasyon an. Gichè Ajan an pa gen dwa remèt lajan an anvan apwobasyon Admin.'
            : `Demann sa a deja nan estati "${currentReq.status}".`
        );
      }
      if (!loanSnap.exists()) {
        throw new Error('Dosye prè aktif kliyan an pa jwenn.');
      }

      const currentLoan = loanSnap.data() as LoanApplication;
      const topUpPrincipal = Math.round(Number(currentReq.requestedAmountGoud || 0));
      const topUpRepay =
        Math.round(Number(currentReq.topUpTotalRepaymentGoud || topUpPrincipal * (1 + LOAN_INTEREST_RATE)) * 100) /
        100;

      const newLoanAmount = Math.round((Number(currentLoan.amount || 0) + topUpPrincipal) * 100) / 100;
      const newTotalRepay =
        Math.round((Number(currentLoan.totalRepayment || 0) + topUpRepay) * 100) / 100;
      const loanMonths = Math.max(1, Math.round(Number(currentLoan.months || 1)));
      const newMonthlyPayment = Math.ceil(newTotalRepay / loanMonths);

      if (userSnap.exists()) {
        const curWallet = Number(userSnap.data().walletBalance || 0);
        finalBalance = Math.round((curWallet + topUpRepay) * 100) / 100;
        tx.update(userRef, {
          walletBalance: finalBalance,
          totalLoanDisbursed: increment(topUpPrincipal),
          updatedAt: serverTimestamp(),
        });
      } else {
        finalBalance = topUpRepay;
      }

      if (loyaltySnap.exists()) {
        finalLoyaltyPoints = Number((loyaltySnap.data() as LoyaltyProfile).points || 0);
      }

      const existingNote = (currentLoan.adminNote || '').trim();
      const topUpTag = `🚀 Ralonj Top-Up +${formatGoudDecimal(topUpPrincipal)} G (${receiptNumber} · ${handedOutAtLabel})`;
      const mergedNote = `${existingNote ? `${existingNote} | ` : ''}${topUpTag}`.slice(0, 500);

      tx.update(loanRef, {
        amount: newLoanAmount,
        totalRepayment: newTotalRepay,
        monthlyPayment: newMonthlyPayment,
        adminNote: mergedNote,
        updatedAt: serverTimestamp(),
      });

      tx.update(topUpRef, {
        status: 'Remèt',
        handedOutByAgentCode: cleanAgentCode,
        handedOutAtLabel,
        receiptNumber,
        updatedAt: serverTimestamp(),
      });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        totalDisbursedDelta: topUpPrincipal,
      });

      const receiptPayload: DigitalReceipt = {
        id: receiptId,
        receiptNumber,
        userId: currentReq.userId,
        clientCode: currentReq.clientCode,
        clientName: currentReq.clientName,
        clientPhone: currentReq.clientPhone,
        operationType: 'Ralonj Kapital (Top-Up)',
        amount: topUpPrincipal,
        newBalance: finalBalance,
        loyaltyPoints: finalLoyaltyPoints,
        agentName: cleanAgentName,
        agentCode: cleanAgentCode,
        branch: params.branch,
        dateLabel: h.dateLabel,
        timeLabel: h.timeLabel,
        notes: `Ralonj Kapital (+${formatGoudDecimal(topUpPrincipal)} G + 30% enterè = ${formatGoudDecimal(topUpRepay)} G pou remèt) sou prè ${currentReq.loanReferenceCode}`,
      };

      tx.set(receiptRef, {
        ...receiptPayload,
        createdAt: serverTimestamp(),
      });
    });

    const receipt: DigitalReceipt = {
      id: receiptId,
      receiptNumber,
      userId: params.request.userId,
      clientCode: params.request.clientCode,
      clientName: params.request.clientName,
      clientPhone: params.request.clientPhone,
      operationType: 'Ralonj Kapital (Top-Up)',
      amount: params.request.requestedAmountGoud,
      newBalance: finalBalance,
      loyaltyPoints: finalLoyaltyPoints,
      agentName: cleanAgentName,
      agentCode: cleanAgentCode,
      branch: params.branch,
      dateLabel: h.dateLabel,
      timeLabel: h.timeLabel,
      notes: `Ralonj Kapital (+${formatGoudDecimal(params.request.requestedAmountGoud)} G) sou prè ${params.request.loanReferenceCode}`,
    };

    return { receipt, receiptNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loanTopUpRequests/${params.request.id}`);
    throw err;
  }
}
