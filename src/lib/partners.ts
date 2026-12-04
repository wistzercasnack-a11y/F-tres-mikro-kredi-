import {
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { writeCaissesDeltaInTx } from './financialCounters';
import { verifyPbkdf2Hash } from './security';
import {
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatGoudDecimal,
  generateDebitCardNumber,
  generatePartnerCodeFromSeq,
  generateReceiptNumber,
  generateSafeId,
  generateTxnNumber,
  getHaitiTimeInfo,
  hashDebitCardPin,
  normalizePhoneDigits,
  parseDebitCardQrPayload,
  type DebitCardTerminalIndex,
  type DebitCardTransaction,
  type DigitalReceipt,
  type PartnerBusiness,
  type PartnerBusinessType,
  type PartnerDirectoryEntry,
  type PartnerStatus,
} from '../types/fotres';

export async function createPartnerBusinessAtomic(params: {
  businessName: string;
  businessType: PartnerBusinessType;
  ownerFullName: string;
  whatsappPhone: string;
  addressZone: string;
  ownerIdPhotoPreview: string;
  ownerSignatureDataUrl: string;
  agentName: string;
  agentCode: string;
  agentBranch: 'Biwo Solino' | 'Biwo Delmas 24';
}): Promise<PartnerBusiness> {
  const cleanName = params.businessName.trim();
  const cleanOwner = params.ownerFullName.trim();
  const digits = normalizePhoneDigits(params.whatsappPhone);
  const cleanAddr = params.addressZone.trim();

  if (cleanName.length < 2 || cleanOwner.length < 2 || digits.length < 7 || cleanAddr.length < 2) {
    throw new Error('Tanpri ranpli tout enfòmasyon biznis la ak nimewo WhatsApp mèt boutik la.');
  }
  if (!params.ownerIdPhotoPreview || params.ownerIdPhotoPreview.length < 20) {
    throw new Error('Tanpri ajoute foto Kat Idantite (CIN) mèt boutik la.');
  }
  if (!params.ownerSignatureDataUrl || params.ownerSignatureDataUrl.length < 20) {
    throw new Error('Tanpri pran siyati taktil mèt boutik la sou ekran an.');
  }

  const counterRef = doc(db, 'publicMeta', 'partners');
  const haiti = getHaitiTimeInfo();
  const openedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const yr = Number(haiti.dateKey.slice(0, 4)) || 2026;

  try {
    return await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const currentNum = counterSnap.exists()
        ? Math.max(1, Number(counterSnap.data().nextNumber || 1))
        : 1;
      const partnerCode = generatePartnerCodeFromSeq(currentNum, yr);

      const businessRef = doc(db, 'partnerBusinesses', partnerCode);
      const directoryRef = doc(db, 'partnerDirectory', partnerCode);

      const businessDoc: PartnerBusiness = {
        partnerCode,
        businessName: cleanName.slice(0, 120),
        businessType: params.businessType,
        ownerFullName: cleanOwner.slice(0, 100),
        whatsappPhone: params.whatsappPhone.trim().slice(0, 30),
        phoneNormalized: digits.slice(0, 20),
        addressZone: cleanAddr.slice(0, 200),
        ownerIdPhotoPreview: params.ownerIdPhotoPreview.slice(0, 350000),
        ownerSignatureDataUrl: params.ownerSignatureDataUrl.slice(0, 200000),
        balanceGoud: 0,
        totalSalesCount: 0,
        totalSalesVolumeGoud: 0,
        totalPaidOutGoud: 0,
        status: 'Aktif',
        openedByAgentName: params.agentName.slice(0, 100),
        openedByAgentCode: params.agentCode.slice(0, 40),
        openedByAgentBranch: params.agentBranch.slice(0, 80),
        openedAtLabel,
      };

      const directoryDoc: PartnerDirectoryEntry = {
        partnerCode,
        businessName: businessDoc.businessName,
        businessType: businessDoc.businessType,
        ownerDisplayName: businessDoc.ownerFullName,
        addressZone: businessDoc.addressZone,
        status: 'Aktif',
        balanceGoud: 0,
        totalSalesCount: 0,
        totalSalesVolumeGoud: 0,
        totalPaidOutGoud: 0,
      };

      tx.set(counterRef, {
        nextNumber: currentNum + 1,
        updatedAt: serverTimestamp(),
      });
      tx.set(businessRef, {
        ...businessDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(directoryRef, {
        ...directoryDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return businessDoc;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'partnerBusinesses');
    throw err;
  }
}

export async function lookupPartnerDirectoryByCode(
  rawCode: string
): Promise<PartnerDirectoryEntry | null> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!/^PAT-\d{4}-\d{3,}$/.test(cleanCode)) {
    return null;
  }
  const ref = doc(db, 'partnerDirectory', cleanCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as PartnerDirectoryEntry;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `partnerDirectory/${cleanCode}`);
    throw err;
  }
}

export async function lookupDebitCardTerminalForPartner(
  rawScanOrCardNumber: string
): Promise<DebitCardTerminalIndex | null> {
  const parsed = parseDebitCardQrPayload(rawScanOrCardNumber);
  let cardNumberNormalized = parsed.cardNumberNormalized;
  if (!cardNumberNormalized && parsed.uid) {
    cardNumberNormalized = generateDebitCardNumber(parsed.uid).cardNumberNormalized;
  }
  if (!cardNumberNormalized || !/^\d{16}$/.test(cardNumberNormalized)) {
    return null;
  }

  const termRef = doc(db, 'debitCardTerminals', cardNumberNormalized);
  try {
    const snap = await getDoc(termRef);
    if (!snap.exists()) return null;
    return snap.data() as DebitCardTerminalIndex;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `debitCardTerminals/${cardNumberNormalized}`);
    throw err;
  }
}

export async function executePartnerCashierPaymentAtomic(params: {
  partnerCode: string;
  terminalCard: DebitCardTerminalIndex;
  amount: number;
  pin4: string;
}): Promise<{
  txn: DebitCardTransaction;
  receipt: DigitalReceipt;
  updatedPartnerBalance: number;
  clientNewBalance: number;
}> {
  const cleanPartnerCode = params.partnerCode.trim().toUpperCase();
  const cleanPin = params.pin4.trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('Kliyan an dwe antre yon Kòd PIN 4 chif ki valid.');
  }

  const amt = Math.round(Number(params.amount) * 100) / 100;
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new Error('Antre montan acha a an Goud (pi gwo pase 0).');
  }

  const legacyPinHash = await hashDebitCardPin(params.terminalCard.userId, cleanPin);
  const pbkdf2PinValid = await verifyPbkdf2Hash(
    `${params.terminalCard.userId.trim()}:${cleanPin}`,
    params.terminalCard.pinHash || '',
    async () => legacyPinHash
  );
  const haiti = getHaitiTimeInfo();
  const txnId = generateSafeId('txn');
  const txnNumber = generateTxnNumber();
  const receiptId = generateSafeId('rcpt');
  const receiptNumber = generateReceiptNumber();

  const partnerDirRef = doc(db, 'partnerDirectory', cleanPartnerCode);
  const terminalRef = doc(db, 'debitCardTerminals', params.terminalCard.cardNumberNormalized);
  const txnRef = doc(db, 'debitTransactions', txnId);
  const receiptRef = doc(db, 'digitalReceipts', receiptId);

  try {
    return await runTransaction(db, async (tx) => {
      const [partnerSnap, termSnap] = await Promise.all([
        tx.get(partnerDirRef),
        tx.get(terminalRef),
      ]);

      if (!partnerSnap.exists()) {
        throw new Error(`Kòd Patnè "${cleanPartnerCode}" pa egziste.`);
      }
      const partner = partnerSnap.data() as PartnerDirectoryEntry;
      if (partner.status !== 'Aktif') {
        throw new Error('🔒 Kont Patnè Biznis sa a sispann tanporèman. Kontakte Administrasyon Fòtres.');
      }

      if (!termSnap.exists()) {
        throw new Error('Kat Debi kliyan an pa jwenn nan sistèm kesye a.');
      }
      const liveTerm = termSnap.data() as DebitCardTerminalIndex;

      if (liveTerm.status === 'Ap Tann Depo 500G' || !liveTerm.activationDepositValidated) {
        if (liveTerm.initialDepositAmount < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD) {
          throw new Error(`🚨 ${DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}`);
        }
      }
      if (liveTerm.status !== 'Aktif') {
        throw new Error('🚨 Kat Debi kliyan an pa aktif oswa li bloke.');
      }
      if (!liveTerm.hasPin || !liveTerm.pinHash) {
        throw new Error('🚨 Kliyan an poko kreye Kòd PIN 4 chif li sou telefòn li.');
      }
      const matchesLiveHash =
        liveTerm.pinHash === params.terminalCard.pinHash
          ? pbkdf2PinValid
          : liveTerm.pinHash === legacyPinHash;
      if (!matchesLiveHash) {
        throw new Error('🚨 Kòd PIN 4 chif kliyan an pa kòrèk !');
      }
      if (!liveTerm.activeKanneId) {
        throw new Error('Kliyan an pa gen yon Kanè Sabotay aktif ki lye ak kat la.');
      }

      const previousBalance = Number(liveTerm.availableBalanceGoud || 0);
      if (amt > previousBalance) {
        throw new Error(
          `🚨 Balans Kat Debi kliyan an pa sifi (${formatGoudDecimal(previousBalance)} Goud disponib sèlman).`
        );
      }

      const clientNewBalance = Math.max(0, Math.round((previousBalance - amt) * 100) / 100);
      const updatedPartnerBalance = Math.round((Number(partner.balanceGoud || 0) + amt) * 100) / 100;
      const nextSalesCount = Number(partner.totalSalesCount || 0) + 1;
      const nextSalesVol = Math.round((Number(partner.totalSalesVolumeGoud || 0) + amt) * 100) / 100;

      const kanneRef = doc(db, 'kanneSabotay', liveTerm.activeKanneId);

      tx.update(kanneRef, {
        currentBalance: increment(-amt),
        lastPartnerCode: cleanPartnerCode,
        lastReceiptNumber: receiptNumber,
        lastAgentName: `${partner.businessName} (${cleanPartnerCode})`.slice(0, 100),
        updatedAt: serverTimestamp(),
      });

      tx.update(terminalRef, {
        availableBalanceGoud: clientNewBalance,
        updatedAt: serverTimestamp(),
      });

      tx.update(partnerDirRef, {
        balanceGoud: updatedPartnerBalance,
        totalSalesCount: nextSalesCount,
        totalSalesVolumeGoud: nextSalesVol,
        updatedAt: serverTimestamp(),
      });

      const txnPayload: DebitCardTransaction = {
        id: txnId,
        txnNumber,
        cardId: liveTerm.cardId,
        cardLast4: liveTerm.last4,
        userId: liveTerm.userId,
        clientCode: liveTerm.clientCode,
        clientName: liveTerm.holderName,
        clientPhone: '',
        kanneId: liveTerm.activeKanneId,
        kanneTitle: liveTerm.activeKanneTitle || 'Kanè Sabotay',
        mode: 'Peman Boutik Patnè',
        merchantName: partner.businessName.slice(0, 120),
        partnerCode: cleanPartnerCode,
        amount: amt,
        previousBalance,
        newBalance: clientNewBalance,
        agentName: partner.businessName.slice(0, 100),
        agentCode: cleanPartnerCode,
        branch: partner.addressZone.slice(0, 80),
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        createdAt: serverTimestamp(),
      };

      const receiptPayload: DigitalReceipt = {
        id: receiptId,
        receiptNumber,
        userId: liveTerm.userId,
        clientCode: liveTerm.clientCode,
        clientName: liveTerm.holderName,
        clientPhone: '',
        operationType: 'Peman Boutik (Kat Debi)',
        amount: amt,
        newBalance: clientNewBalance,
        loyaltyPoints: 0,
        agentName: partner.businessName.slice(0, 100),
        agentCode: cleanPartnerCode,
        branch: partner.addressZone.slice(0, 80),
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: `${txnNumber} · Peman Kat •••• ${liveTerm.last4} nan ${partner.businessName} (${cleanPartnerCode})`,
      };

      tx.set(txnRef, txnPayload);
      tx.set(receiptRef, {
        ...receiptPayload,
        createdAt: serverTimestamp(),
      });

      return {
        txn: txnPayload,
        receipt: receiptPayload,
        updatedPartnerBalance,
        clientNewBalance,
      };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.startsWith('🚨') ||
        err.message.startsWith('🔒') ||
        err.message.includes('Kat Debi') ||
        err.message.includes('Patnè') ||
        err.message.includes('500.00 Goud') ||
        err.message.includes('PIN'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `debitTransactions/${txnId}`);
    throw err;
  }
}

export async function payoutPartnerCashByAdmin(
  partnerCode: string
): Promise<{ paidAmount: number; paidAtLabel: string }> {
  const cleanCode = partnerCode.trim().toUpperCase();
  const businessRef = doc(db, 'partnerBusinesses', cleanCode);
  const dirRef = doc(db, 'partnerDirectory', cleanCode);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const haiti = getHaitiTimeInfo();
  const paidAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);

  try {
    return await runTransaction(db, async (tx) => {
      const [bizSnap, dirSnap, caissesSnap] = await Promise.all([
        tx.get(businessRef),
        tx.get(dirRef),
        tx.get(caissesRef),
      ]);

      const dirData = dirSnap.exists() ? (dirSnap.data() as PartnerDirectoryEntry) : null;
      const bizData = bizSnap.exists() ? (bizSnap.data() as PartnerBusiness) : null;
      const payable = Math.max(
        Number(dirData?.balanceGoud || 0),
        Number(bizData?.balanceGoud || 0)
      );
      if (payable <= 0) {
        throw new Error('Patnè sa a pa gen okenn balans kach pou l touche kounye a (0.00 Goud).');
      }

      const nextPaidOutTotal =
        Math.round(
          ((Number(dirData?.totalPaidOutGoud || bizData?.totalPaidOutGoud || 0)) + payable) * 100
        ) / 100;

      if (dirSnap.exists()) {
        tx.update(dirRef, {
          balanceGoud: 0,
          totalPaidOutGoud: nextPaidOutTotal,
          lastPaidOutAmount: payable,
          lastPaidOutAtLabel: paidAtLabel,
          updatedAt: serverTimestamp(),
        });
      }
      if (bizSnap.exists()) {
        tx.update(businessRef, {
          balanceGoud: 0,
          totalSalesCount: Number(dirData?.totalSalesCount ?? bizData?.totalSalesCount ?? 0),
          totalSalesVolumeGoud: Number(
            dirData?.totalSalesVolumeGoud ?? bizData?.totalSalesVolumeGoud ?? 0
          ),
          totalPaidOutGoud: nextPaidOutTotal,
          lastPaidOutAmount: payable,
          lastPaidOutAtLabel: paidAtLabel,
          updatedAt: serverTimestamp(),
        });
      }

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caisseEpayTournoiDelta: -payable,
      });

      return { paidAmount: payable, paidAtLabel };
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('0.00 Goud')) throw err;
    handleFirestoreError(err, OperationType.UPDATE, `partnerBusinesses/${cleanCode}`);
    throw err;
  }
}

export async function togglePartnerStatusByAdmin(
  partnerCode: string,
  nextStatus: PartnerStatus
): Promise<void> {
  const cleanCode = partnerCode.trim().toUpperCase();
  const businessRef = doc(db, 'partnerBusinesses', cleanCode);
  const dirRef = doc(db, 'partnerDirectory', cleanCode);

  try {
    await runTransaction(db, async (tx) => {
      const [bizSnap, dirSnap] = await Promise.all([tx.get(businessRef), tx.get(dirRef)]);
      if (dirSnap.exists()) {
        tx.update(dirRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      if (bizSnap.exists()) {
        tx.update(businessRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `partnerBusinesses/${cleanCode}`);
    throw err;
  }
}

export async function deletePartnerBusinessByAdmin(partnerCode: string): Promise<void> {
  const cleanCode = partnerCode.trim().toUpperCase();
  if (!/^PAT-\d{4}-\d{3,}$/.test(cleanCode)) {
    throw new Error('Kòd Patnè a pa valid.');
  }
  const businessRef = doc(db, 'partnerBusinesses', cleanCode);
  const dirRef = doc(db, 'partnerDirectory', cleanCode);

  try {
    await runTransaction(db, async (tx) => {
      const [bizSnap, dirSnap] = await Promise.all([tx.get(businessRef), tx.get(dirRef)]);
      if (dirSnap.exists()) {
        tx.delete(dirRef);
      }
      if (bizSnap.exists()) {
        tx.delete(businessRef);
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `partnerBusinesses/${cleanCode}`);
    throw err;
  }
}

