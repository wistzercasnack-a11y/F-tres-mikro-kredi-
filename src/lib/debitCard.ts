import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { writeCaissesDeltaInTx } from './financialCounters';
import { hashSecretPbkdf2, verifyPbkdf2Hash } from './security';
import {
  buildDebitCardQrPayload,
  DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE,
  DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD,
  formatGoudDecimal,
  generateClientCode,
  generateDebitCardNumber,
  generateReceiptNumber,
  generateSafeId,
  generateTxnNumber,
  getHaitiTimeInfo,
  hashDebitCardPin,
  isDebitCardActivated,
  parseDebitCardQrPayload,
  type DebitCardRecord,
  type DebitCardTerminalIndex,
  type DebitCardTransaction,
  type DebitCardTransactionMode,
  type DigitalReceipt,
  type KanneSabotay,
} from '../types/fotres';

export async function syncDebitCardTerminalIndex(
  card: DebitCardRecord,
  kanneList?: KanneSabotay[]
): Promise<void> {
  if (!card?.cardNumberNormalized) return;
  const activeKanne =
    kanneList?.find((k) => k.status !== 'Retire' && Number(k.currentBalance || 0) > 0) ||
    kanneList?.find((k) => k.status !== 'Retire') ||
    kanneList?.[0] ||
    null;
  const totalBalance = kanneList
    ? kanneList.reduce((sum, k) => sum + Math.max(0, Number(k.currentBalance || 0)), 0)
    : 0;
  const availableBalance = activeKanne
    ? Math.max(0, Number(activeKanne.currentBalance || 0))
    : totalBalance;

  const termRef = doc(db, 'debitCardTerminals', card.cardNumberNormalized);
  try {
    const existingSnap = await getDoc(termRef);
    const prev = existingSnap.exists() ? (existingSnap.data() as DebitCardTerminalIndex) : null;
    const payload: DebitCardTerminalIndex = {
      cardNumberNormalized: card.cardNumberNormalized,
      cardId: card.id,
      userId: card.userId,
      last4: card.last4,
      clientCode: card.clientCode,
      holderName: (card.holderName || 'Kliyan Fòtres').slice(0, 100),
      status: card.status,
      activationDepositValidated: Boolean(card.activationDepositValidated),
      initialDepositAmount: Number(card.initialDepositAmount || 0),
      hasPin: Boolean(card.hasPin),
      pinHash: card.pinHash || '',
      activeKanneId: activeKanne?.id || prev?.activeKanneId || '',
      activeKanneTitle: (activeKanne?.title || prev?.activeKanneTitle || 'Kanè Sabotay').slice(0, 100),
      availableBalanceGoud: activeKanne ? availableBalance : Number(prev?.availableBalanceGoud || 0),
      updatedAt: serverTimestamp(),
    };
    await setDoc(termRef, payload, { merge: true });
  } catch {
    // Non-fatal background sync for POS lookup
  }
}

export async function ensureClientDebitCard(params: {
  uid: string;
  clientCode?: string;
  holderName: string;
  phone: string;
  kanneList?: KanneSabotay[];
  isStaffProvision?: boolean;
}): Promise<DebitCardRecord> {
  const cardRef = doc(db, 'debitCards', params.uid);
  const clientCode = params.clientCode || generateClientCode(params.uid);
  const { cardNumber, cardNumberNormalized, last4 } = generateDebitCardNumber(params.uid);
  const qrPayload = buildDebitCardQrPayload(params.uid, last4, clientCode, cardNumberNormalized);

  try {
    const snap = await getDoc(cardRef);
    if (snap.exists()) {
      const existing = snap.data() as DebitCardRecord;
      void syncDebitCardTerminalIndex(existing, params.kanneList);
      return existing;
    }

    const totalBal = params.kanneList
      ? params.kanneList.reduce((s, k) => s + Math.max(0, Number(k.currentBalance || 0)), 0)
      : 0;
    const staffCanActivateNow =
      Boolean(params.isStaffProvision) && totalBal >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD;
    const haiti = getHaitiTimeInfo();

    const record: DebitCardRecord = {
      id: params.uid,
      userId: params.uid,
      clientCode,
      holderName: (params.holderName || 'Kliyan Fòtres').trim().slice(0, 100),
      phone: (params.phone || '').trim().slice(0, 30),
      cardNumber,
      cardNumberNormalized,
      last4,
      qrPayload,
      pinHash: '',
      hasPin: false,
      status: staffCanActivateNow ? 'Aktif' : 'Ap Tann Depo 500G',
      activationDepositValidated: staffCanActivateNow,
      initialDepositAmount: staffCanActivateNow ? totalBal : 0,
      ...(staffCanActivateNow
        ? {
            activatedByAgentName: 'Biwo Fòtres',
            activatedAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`,
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(cardRef, record);
    void syncDebitCardTerminalIndex(record, params.kanneList);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `debitCards/${params.uid}`);
    return {
      id: params.uid,
      userId: params.uid,
      clientCode,
      holderName: (params.holderName || 'Kliyan Fòtres').trim().slice(0, 100),
      phone: (params.phone || '').trim().slice(0, 30),
      cardNumber,
      cardNumberNormalized,
      last4,
      qrPayload,
      pinHash: '',
      hasPin: false,
      status: 'Ap Tann Depo 500G',
      activationDepositValidated: false,
      initialDepositAmount: 0,
    };
  }
}

export async function setClientDebitCardPin(params: {
  uid: string;
  clientCode?: string;
  holderName: string;
  phone: string;
  newPin4: string;
  currentPin4?: string;
  skipCurrentPinCheck?: boolean;
  kanneList?: KanneSabotay[];
}): Promise<DebitCardRecord> {
  const cleanPin = params.newPin4.trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('Kòd PIN lan dwe gen egzakteman 4 chif (egz: 4829).');
  }

  const cardRef = doc(db, 'debitCards', params.uid);
  const newPinHash = await hashSecretPbkdf2(`${params.uid.trim()}:${cleanPin}`);

  try {
    const snap = await getDoc(cardRef);
    if (!snap.exists()) {
      throw new Error(DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE);
    }
    const existing = snap.data() as DebitCardRecord;

    if (existing.status === 'Bloke') {
      throw new Error('🚨 Kat Debi sa a bloke. Kontakte biwo Fòtres la.');
    }

    const totalBal = params.kanneList
      ? params.kanneList.reduce((s, k) => s + Math.max(0, Number(k.currentBalance || 0)), 0)
      : 0;
    if (!isDebitCardActivated(existing, totalBal)) {
      throw new Error(DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE);
    }

    if (existing.hasPin && !params.skipCurrentPinCheck) {
      const curClean = (params.currentPin4 || '').trim();
      if (!/^\d{4}$/.test(curClean)) {
        throw new Error('Antre ansyen Kòd PIN 4 chif ou a anvan pou w ka chanje l.');
      }
      const curValid = await verifyPbkdf2Hash(
        `${params.uid.trim()}:${curClean}`,
        existing.pinHash,
        () => hashDebitCardPin(params.uid, curClean)
      );
      if (!curValid) {
        throw new Error('Ansyen Kòd PIN ou antre a pa kòrèk.');
      }
    }

    const updatedName = (params.holderName || existing.holderName).trim().slice(0, 100);
    const updatedPhone = (params.phone || existing.phone).trim().slice(0, 30);

    await updateDoc(cardRef, {
      holderName: updatedName,
      phone: updatedPhone,
      pinHash: newPinHash,
      hasPin: true,
      updatedAt: serverTimestamp(),
    });
    const updatedCard: DebitCardRecord = {
      ...existing,
      holderName: updatedName,
      phone: updatedPhone,
      pinHash: newPinHash,
      hasPin: true,
    };
    await syncDebitCardTerminalIndex(updatedCard, params.kanneList);
    return updatedCard;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Kòd PIN') ||
        err.message.includes('PIN') ||
        err.message.includes('500.00 Goud') ||
        err.message.includes('bloke'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `debitCards/${params.uid}`);
    throw err;
  }
}

export async function validateInitial500DepositAndActivateCardByStaff(params: {
  card: DebitCardRecord;
  staffName: string;
  kanneList?: KanneSabotay[];
  confirmedDepositGoud?: number;
}): Promise<DebitCardRecord> {
  const kanneTotal = (params.kanneList || []).reduce(
    (sum, k) => sum + Math.max(0, Number(k.currentBalance || 0)),
    0
  );
  const effectiveDeposit = Math.max(
    kanneTotal,
    Number(params.confirmedDepositGoud || 0),
    Number(params.card.initialDepositAmount || 0)
  );
  if (effectiveDeposit < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD) {
    throw new Error(
      `🚨 Kliyan an gen sèlman ${formatGoudDecimal(effectiveDeposit)} Goud kounye a. ${DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE} Anrejistre yon depo omwen 500.00 Goud nan Kanè kliyan an anvan pou w aktive kat la.`
    );
  }

  const haiti = getHaitiTimeInfo();
  const cardRef = doc(db, 'debitCards', params.card.id);
  const activatedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const staffClean = (params.staffName || 'Ajan Biwo Fòtres').trim().slice(0, 100);

  try {
    await updateDoc(cardRef, {
      status: 'Aktif',
      activationDepositValidated: true,
      initialDepositAmount: effectiveDeposit,
      activatedByAgentName: staffClean,
      activatedAtLabel,
      updatedAt: serverTimestamp(),
    });
    const nextCard: DebitCardRecord = {
      ...params.card,
      status: 'Aktif',
      activationDepositValidated: true,
      initialDepositAmount: effectiveDeposit,
      activatedByAgentName: staffClean,
      activatedAtLabel,
    };
    await syncDebitCardTerminalIndex(nextCard, params.kanneList);
    return nextCard;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `debitCards/${params.card.id}`);
    throw err;
  }
}

export async function lookupDebitCardsForAgent(rawInput: string): Promise<DebitCardRecord[]> {
  const parsed = parseDebitCardQrPayload(rawInput);

  if (parsed.uid) {
    const snap = await getDoc(doc(db, 'debitCards', parsed.uid));
    if (snap.exists()) {
      return [snap.data() as DebitCardRecord];
    }
    return [];
  }

  if (parsed.cardNumberNormalized) {
    const snap = await getDocs(
      query(
        collection(db, 'debitCards'),
        where('cardNumberNormalized', '==', parsed.cardNumberNormalized),
        limit(5)
      )
    );
    return snap.docs.map((d) => d.data() as DebitCardRecord);
  }

  if (parsed.last4) {
    const snap = await getDocs(
      query(collection(db, 'debitCards'), where('last4', '==', parsed.last4), limit(10))
    );
    return snap.docs.map((d) => d.data() as DebitCardRecord);
  }

  return [];
}

export async function recordDebitCardTransactionAtomic(params: {
  card: DebitCardRecord;
  kanne: KanneSabotay;
  pin4: string;
  amount: number;
  mode: DebitCardTransactionMode;
  merchantName: string;
  partnerCode?: string;
  agentName: string;
  agentCode: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  loyaltyPoints: number;
}): Promise<{
  txn: DebitCardTransaction;
  receipt: DigitalReceipt;
  newBalance: number;
}> {
  const cleanPin = params.pin4.trim();
  if (!/^\d{4}$/.test(cleanPin)) {
    throw new Error('Kliyan an dwe antre yon Kòd PIN 4 chif ki valid.');
  }

  const amt = Math.round(Number(params.amount) * 100) / 100;
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new Error('Antre yon montan ki pi gwo pase 0 Goud.');
  }

  const legacyPinHash = await hashDebitCardPin(params.card.userId, cleanPin);
  const pbkdf2PinValid = await verifyPbkdf2Hash(
    `${params.card.userId.trim()}:${cleanPin}`,
    params.card.pinHash || '',
    async () => legacyPinHash
  );
  const haiti = getHaitiTimeInfo();
  const txnId = generateSafeId('txn');
  const txnNumber = generateTxnNumber();
  const receiptId = generateSafeId('rcpt');
  const receiptNumber = generateReceiptNumber();

  const cardRef = doc(db, 'debitCards', params.card.id);
  const kanneRef = doc(db, 'kanneSabotay', params.kanne.id);
  const txnRef = doc(db, 'debitTransactions', txnId);
  const receiptRef = doc(db, 'digitalReceipts', receiptId);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const terminalRef = params.card.cardNumberNormalized
    ? doc(db, 'debitCardTerminals', params.card.cardNumberNormalized)
    : null;

  try {
    return await runTransaction(db, async (tx) => {
      const [cardSnap, kanneSnap, caissesSnap, terminalSnap] = await Promise.all([
        tx.get(cardRef),
        tx.get(kanneRef),
        tx.get(caissesRef),
        terminalRef ? tx.get(terminalRef) : Promise.resolve(null),
      ]);

      if (!cardSnap.exists()) {
        throw new Error('Kat Debi sa a pa anrejistre ankò.');
      }
      const liveCard = cardSnap.data() as DebitCardRecord;
      if (liveCard.status === 'Ap Tann Depo 500G') {
        throw new Error(`🚨 ${DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}`);
      }
      if (liveCard.status !== 'Aktif') {
        throw new Error('🚨 Kat Debi sa a bloke pou sekirite. Kontakte administrasyon an.');
      }
      if (!liveCard.hasPin || !liveCard.pinHash) {
        throw new Error(
          '🚨 Kliyan an poko kreye Kòd PIN 4 chif li. Fè kliyan an kreye PIN li anvan l itilize kat la.'
        );
      }
      const matchesLiveHash =
        liveCard.pinHash === params.card.pinHash
          ? pbkdf2PinValid
          : liveCard.pinHash === legacyPinHash;
      if (!matchesLiveHash) {
        throw new Error('🚨 Kòd PIN 4 chif la pa kòrèk ! Verifye PIN sekrè kliyan an.');
      }

      if (!kanneSnap.exists()) {
        throw new Error('Kanè Sabotay kliyan an pa jwenn.');
      }
      const liveKanne = kanneSnap.data() as KanneSabotay;
      if (liveKanne.userId !== liveCard.userId) {
        throw new Error('Kanè sa a pa koresponn ak mèt Kat Debi a.');
      }

      const previousBalance = Number(liveKanne.currentBalance || 0);
      if (
        liveCard.activationDepositValidated === false &&
        Number(liveCard.initialDepositAmount || 0) < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD &&
        previousBalance < DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD
      ) {
        throw new Error(`🚨 ${DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE}`);
      }
      if (amt > previousBalance) {
        throw new Error(
          `🚨 Balans Kanè "${liveKanne.title}" pa sifi (${formatGoudDecimal(previousBalance)} Goud disponib sèlman).`
        );
      }

      const newBalance = Math.max(0, Math.round((previousBalance - amt) * 100) / 100);
      const nextStatus = newBalance === 0 ? 'Retire' : liveKanne.status;

      const cleanMerchant =
        params.mode === 'Peman Boutik Patnè'
          ? (params.merchantName.trim() || 'Boutik Patnè Fòtres').slice(0, 120)
          : params.branch;

      const txnPayload: DebitCardTransaction = {
        id: txnId,
        txnNumber,
        cardId: liveCard.id,
        cardLast4: liveCard.last4,
        userId: liveCard.userId,
        clientCode: liveCard.clientCode,
        clientName: liveCard.holderName,
        clientPhone: liveCard.phone,
        kanneId: liveKanne.id,
        kanneTitle: liveKanne.title,
        mode: params.mode,
        merchantName: cleanMerchant,
        ...(params.partnerCode ? { partnerCode: params.partnerCode.slice(0, 30) } : {}),
        amount: amt,
        previousBalance,
        newBalance,
        agentName: params.agentName.slice(0, 100),
        agentCode: params.agentCode.slice(0, 40),
        branch: params.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        createdAt: serverTimestamp(),
      };

      const receiptPayload: DigitalReceipt = {
        id: receiptId,
        receiptNumber,
        userId: liveCard.userId,
        clientCode: liveCard.clientCode,
        clientName: liveCard.holderName,
        clientPhone: liveCard.phone,
        operationType:
          params.mode === 'Peman Boutik Patnè'
            ? 'Peman Boutik (Kat Debi)'
            : 'Retrè Kat Debi',
        amount: amt,
        newBalance,
        loyaltyPoints: Math.max(0, Math.round(params.loyaltyPoints || 0)),
        agentName: params.agentName.slice(0, 100),
        agentCode: params.agentCode.slice(0, 40),
        branch: params.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: `${txnNumber} · Kat •••• ${liveCard.last4} · ${cleanMerchant} · Kanè "${liveKanne.title}"`,
      };

      tx.update(kanneRef, {
        currentBalance: newBalance,
        status: nextStatus,
        lastAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
        updatedAt: serverTimestamp(),
      });

      tx.update(cardRef, {
        lastTxnNumber: txnNumber,
        lastTxnAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60),
        updatedAt: serverTimestamp(),
      });

      if (terminalRef && terminalSnap?.exists()) {
        tx.update(terminalRef, {
          activeKanneId: liveKanne.id,
          activeKanneTitle: liveKanne.title.slice(0, 100),
          availableBalanceGoud: newBalance,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(txnRef, txnPayload);
      tx.set(receiptRef, {
        ...receiptPayload,
        createdAt: serverTimestamp(),
      });

      writeCaissesDeltaInTx(tx, caissesSnap, {
        caisseEpayTournoiDelta: -amt,
      });

      return { txn: txnPayload, receipt: receiptPayload, newBalance };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.startsWith('🚨') ||
        err.message.includes('Kat Debi') ||
        err.message.includes('Kanè') ||
        err.message.includes('500.00 Goud') ||
        err.message.includes('PIN'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `debitTransactions/${txnId}`);
    throw err;
  }
}

export async function toggleDebitCardStatusByAdmin(
  card: DebitCardRecord,
  nextStatus: 'Aktif' | 'Bloke'
): Promise<void> {
  const cardRef = doc(db, 'debitCards', card.id);
  try {
    await updateDoc(cardRef, {
      status: nextStatus,
      ...(nextStatus === 'Aktif' ? { activationDepositValidated: true } : {}),
      updatedAt: serverTimestamp(),
    });
    if (card.cardNumberNormalized) {
      const termRef = doc(db, 'debitCardTerminals', card.cardNumberNormalized);
      await updateDoc(termRef, {
        status: nextStatus,
        ...(nextStatus === 'Aktif' ? { activationDepositValidated: true } : {}),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `debitCards/${card.id}`);
    throw err;
  }
}

export async function deleteDebitCardByAdmin(card: DebitCardRecord): Promise<void> {
  const cardRef = doc(db, 'debitCards', card.id);
  try {
    await deleteDoc(cardRef);
    if (card.cardNumberNormalized) {
      await deleteDoc(doc(db, 'debitCardTerminals', card.cardNumberNormalized)).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `debitCards/${card.id}`);
    throw err;
  }
}

export async function searchDebitCardsForAdmin(rawQuery: string): Promise<DebitCardRecord[]> {
  const clean = rawQuery.trim();
  if (!clean) return [];

  const digits = clean.replace(/\D/g, '');
  const upper = clean.toUpperCase();
  const seen = new Map<string, DebitCardRecord>();

  try {
    const queries = [];
    if (digits.length === 16) {
      queries.push(
        getDocs(
          query(
            collection(db, 'debitCards'),
            where('cardNumberNormalized', '==', digits),
            limit(20)
          )
        )
      );
    }
    if (digits.length === 4) {
      queries.push(
        getDocs(query(collection(db, 'debitCards'), where('last4', '==', digits), limit(30)))
      );
    }
    if (upper.startsWith('FMK-')) {
      queries.push(
        getDocs(
          query(collection(db, 'debitCards'), where('clientCode', '==', upper), limit(20))
        )
      );
    }
    if (digits.length >= 7) {
      queries.push(
        getDocs(query(collection(db, 'debitCards'), where('phone', '==', clean), limit(20)))
      );
    }

    const snapshots = await Promise.all(queries);
    snapshots.forEach((snap) => {
      snap.docs.forEach((d) => {
        const card = d.data() as DebitCardRecord;
        seen.set(card.id, card);
      });
    });

    if (seen.size === 0) {
      const recentSnap = await getDocs(
        query(collection(db, 'debitCards'), orderBy('createdAt', 'desc'), limit(100))
      );
      const qLower = clean.toLowerCase();
      recentSnap.docs.forEach((d) => {
        const card = d.data() as DebitCardRecord;
        const match =
          (card.holderName || '').toLowerCase().includes(qLower) ||
          (card.phone || '').toLowerCase().includes(qLower) ||
          (digits.length >= 4 && (card.phone || '').replace(/\D/g, '').includes(digits)) ||
          (card.cardNumber || '').toLowerCase().includes(qLower) ||
          (digits.length >= 4 && (card.cardNumberNormalized || '').includes(digits)) ||
          (card.clientCode || '').toLowerCase().includes(qLower);
        if (match) {
          seen.set(card.id, card);
        }
      });
    }

    return Array.from(seen.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'debitCards');
    return [];
  }
}

export async function fetchKanneBalancesByUserIds(
  userIds: string[]
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(new Set(userIds.map((u) => u.trim()).filter(Boolean)));
  const balances: Record<string, number> = {};
  if (uniqueIds.length === 0) return balances;

  for (let i = 0; i < uniqueIds.length; i += 10) {
    const chunk = uniqueIds.slice(i, i + 10);
    try {
      const snap = await getDocs(
        query(collection(db, 'kanneSabotay'), where('userId', 'in', chunk))
      );
      snap.docs.forEach((d) => {
        const k = d.data() as KanneSabotay;
        const uid = k.userId;
        balances[uid] = Math.round(((balances[uid] || 0) + Math.max(0, Number(k.currentBalance || 0))) * 100) / 100;
      });
    } catch {
      // Non-fatal fallback to in-memory kanneList
    }
  }
  return balances;
}
