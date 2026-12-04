import {
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { writeCaissesDeltaInTx } from './financialCounters';
import {
  buildDebitCardQrPayload,
  formatGoudDecimal,
  generateClientCode,
  generateDebitCardNumber,
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  JEN_YO_ANVAN_BONUS_GOUD,
  JEN_YO_ANVAN_MAX_SEATS,
  JEN_YO_ANVAN_MIN_DEPOSIT_GOUD,
  normalizePhoneDigits,
  TOTAL_KANNE_CASES,
  type DebitCardRecord,
  type DebitCardTerminalIndex,
  type DigitalReceipt,
  type JenYoAnvanEntry,
  type KanneSabotay,
  type UserProfile,
} from '../types/fotres';

export async function enrollJenYoAnvanOnlineAtomic(params: {
  userId: string;
  userEmail: string;
  fullName: string;
  age: number;
  whatsappPhone: string;
  zone: string;
  existingKanne?: KanneSabotay | null;
}): Promise<JenYoAnvanEntry> {
  const cleanName = params.fullName.trim().slice(0, 100);
  const cleanPhone = params.whatsappPhone.trim().slice(0, 30);
  const phoneNormalized = normalizePhoneDigits(cleanPhone);
  const cleanZone = params.zone.trim().slice(0, 60);
  const safeAge = Math.round(Number(params.age));

  if (cleanName.length < 2) {
    throw new Error('Tanpri antre non konplè w.');
  }
  if (!Number.isFinite(safeAge) || safeAge < 12 || safeAge > 45) {
    throw new Error('Laj la dwe ant 12 ak 45 an pou pwogram JÈN YO ANVAN an.');
  }
  if (phoneNormalized.length < 7) {
    throw new Error('Tanpri antre yon nimewo telefòn WhatsApp ki valid (omwen 8 chif).');
  }

  const clientCode = generateClientCode(params.userId);
  const metaRef = doc(db, 'publicMeta', 'jenYoAnvan');
  const entryRef = doc(db, 'jenYoAnvan', params.userId);
  const userRef = doc(db, 'users', params.userId);
  const candidateKanneId = params.existingKanne?.id || generateSafeId('kan');
  const kanneRef = doc(db, 'kanneSabotay', candidateKanneId);

  try {
    return await runTransaction(db, async (tx) => {
      const [metaSnap, entrySnap, userSnap, kanneSnap] = await Promise.all([
        tx.get(metaRef),
        tx.get(entryRef),
        tx.get(userRef),
        tx.get(kanneRef),
      ]);

      if (entrySnap.exists()) {
        throw new Error('Ou deja enskri nan pwogram « JÈN YO ANVAN » an!');
      }

      const currentCount = metaSnap.exists()
        ? Number(metaSnap.data().registeredCount || 0)
        : 0;
      if (currentCount >= JEN_YO_ANVAN_MAX_SEATS) {
        throw new Error('Tout 20 plas yo fin pran!');
      }

      if (!userSnap.exists()) {
        const newProfile: UserProfile = {
          uid: params.userId,
          clientCode,
          displayName: cleanName,
          email: (params.userEmail || `${params.userId}@fotres.local`).slice(0, 120),
          phone: cleanPhone,
          phoneNormalized,
          zone: cleanZone,
          walletBalance: 0,
          totalLoanDisbursed: 0,
          totalPaymentsMade: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(userRef, newProfile);
      } else {
        tx.update(userRef, {
          displayName: cleanName,
          phone: cleanPhone,
          phoneNormalized,
          zone: cleanZone,
          updatedAt: serverTimestamp(),
        });
      }

      let linkedKanneId = candidateKanneId;
      let linkedKanneTitle = 'Ti Kanè JÈN YO ANVAN';
      let kanneBalanceSnapshot = 0;

      if (kanneSnap.exists() && kanneSnap.data().userId === params.userId) {
        const kData = kanneSnap.data() as KanneSabotay;
        linkedKanneId = kanneSnap.id;
        linkedKanneTitle = (kData.title || 'Ti Kanè Sabotay').slice(0, 100);
        kanneBalanceSnapshot = Math.max(0, Number(kData.currentBalance || 0));
      } else {
        const newKanne: KanneSabotay = {
          id: linkedKanneId,
          userId: params.userId,
          clientCode,
          userName: cleanName,
          phone: cleanPhone,
          phoneNormalized,
          title: linkedKanneTitle,
          handAmount: 100,
          totalCases: TOTAL_KANNE_CASES,
          filledCases: 0,
          currentBalance: 0,
          targetTotal: 100 * TOTAL_KANNE_CASES,
          managementFeesDeducted: 0,
          feeMilestonesPaid: 0,
          caseDatesJson: '{}',
          status: 'Aktif',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(kanneRef, newKanne);
      }

      const entry: JenYoAnvanEntry = {
        id: params.userId,
        userId: params.userId,
        clientCode,
        fullName: cleanName,
        age: safeAge,
        whatsappPhone: cleanPhone,
        phoneNormalized,
        zone: cleanZone,
        kanneId: linkedKanneId,
        kanneTitle: linkedKanneTitle,
        kanneBalanceSnapshot,
        enrollmentSource: 'Sit Entènèt',
        bonusStatus: 'Ap rasanble',
        bonusMethod: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(entryRef, entry);
      tx.set(metaRef, {
        registeredCount: currentCount + 1,
        maxCapacity: JEN_YO_ANVAN_MAX_SEATS,
        updatedAt: serverTimestamp(),
      });

      return entry;
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Tout 20 plas') ||
        err.message.includes('deja enskri') ||
        err.message.startsWith('Tanpri') ||
        err.message.startsWith('Laj la'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `jenYoAnvan/${params.userId}`);
    throw err;
  }
}

export async function enrollJenYoAnvanByAgentAtomic(params: {
  fullName: string;
  age: number;
  whatsappPhone: string;
  zone: string;
  agentName: string;
  agentCode: string;
  existingClient?: UserProfile | null;
  existingKanne?: KanneSabotay | null;
}): Promise<{ entry: JenYoAnvanEntry; kanneId: string; userId: string }> {
  const cleanName = params.fullName.trim().slice(0, 100);
  const cleanPhone = params.whatsappPhone.trim().slice(0, 30);
  const phoneNormalized = normalizePhoneDigits(cleanPhone);
  const cleanZone = params.zone.trim().slice(0, 60);
  const safeAge = Math.round(Number(params.age));

  if (cleanName.length < 2) {
    throw new Error('Tanpri antre non konplè jèn nan.');
  }
  if (!Number.isFinite(safeAge) || safeAge < 12 || safeAge > 45) {
    throw new Error('Laj jèn nan dwe ant 12 ak 45 an.');
  }
  if (phoneNormalized.length < 7) {
    throw new Error('Tanpri antre yon nimewo telefòn WhatsApp valid (8 chif).');
  }

  const targetUid = params.existingClient?.uid || generateSafeId('walkin_jya');
  const clientCode =
    params.existingClient?.clientCode || generateClientCode(targetUid);
  const metaRef = doc(db, 'publicMeta', 'jenYoAnvan');
  const entryRef = doc(db, 'jenYoAnvan', targetUid);
  const userRef = doc(db, 'users', targetUid);
  const caissesRef = doc(db, 'publicMeta', 'caisses');
  const candidateKanneId = params.existingKanne?.id || generateSafeId('kan');
  const kanneRef = doc(db, 'kanneSabotay', candidateKanneId);

  try {
    return await runTransaction(db, async (tx) => {
      const [metaSnap, entrySnap, userSnap, kanneSnap, caissesSnap] =
        await Promise.all([
          tx.get(metaRef),
          tx.get(entryRef),
          tx.get(userRef),
          tx.get(kanneRef),
          tx.get(caissesRef),
        ]);

      if (entrySnap.exists()) {
        throw new Error('Jèn sa a deja enskri nan pwogram « JÈN YO ANVAN » an!');
      }

      const currentCount = metaSnap.exists()
        ? Number(metaSnap.data().registeredCount || 0)
        : 0;
      if (currentCount >= JEN_YO_ANVAN_MAX_SEATS) {
        throw new Error('Tout 20 plas yo fin pran!');
      }

      let isNewUser = false;
      if (!userSnap.exists()) {
        isNewUser = true;
        const profile: UserProfile = {
          uid: targetUid,
          clientCode,
          displayName: cleanName,
          email: `${clientCode.toLowerCase()}@biwo.fotres.ht`,
          phone: cleanPhone,
          phoneNormalized,
          zone: cleanZone,
          clientStatus: '🟢 Fidèl',
          walletBalance: 0,
          totalLoanDisbursed: 0,
          totalPaymentsMade: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(userRef, profile);
      }

      let linkedKanneId = candidateKanneId;
      let linkedKanneTitle = 'Ti Kanè JÈN YO ANVAN';
      let kanneBalanceSnapshot = 0;

      if (kanneSnap.exists() && kanneSnap.data().userId === targetUid) {
        const kData = kanneSnap.data() as KanneSabotay;
        linkedKanneId = kanneSnap.id;
        linkedKanneTitle = (kData.title || 'Ti Kanè Sabotay').slice(0, 100);
        kanneBalanceSnapshot = Math.max(0, Number(kData.currentBalance || 0));
      } else {
        const newKanne: KanneSabotay = {
          id: linkedKanneId,
          userId: targetUid,
          clientCode,
          userName: cleanName,
          phone: cleanPhone,
          phoneNormalized,
          title: linkedKanneTitle,
          handAmount: 100,
          totalCases: TOTAL_KANNE_CASES,
          filledCases: 0,
          currentBalance: 0,
          targetTotal: 100 * TOTAL_KANNE_CASES,
          managementFeesDeducted: 0,
          feeMilestonesPaid: 0,
          caseDatesJson: '{}',
          openedByAgentName: params.agentName.slice(0, 100),
          openedByAgentCode: params.agentCode.slice(0, 40),
          lastAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
          status: 'Aktif',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(kanneRef, newKanne);
      }

      const entry: JenYoAnvanEntry = {
        id: targetUid,
        userId: targetUid,
        clientCode,
        fullName: cleanName,
        age: safeAge,
        whatsappPhone: cleanPhone,
        phoneNormalized,
        zone: cleanZone,
        kanneId: linkedKanneId,
        kanneTitle: linkedKanneTitle,
        kanneBalanceSnapshot,
        enrollmentSource: 'Gichè Biwo',
        enrolledByAgentName: params.agentName.slice(0, 100),
        enrolledByAgentCode: params.agentCode.slice(0, 40),
        bonusStatus: 'Ap rasanble',
        bonusMethod: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(entryRef, entry);
      tx.set(metaRef, {
        registeredCount: currentCount + 1,
        maxCapacity: JEN_YO_ANVAN_MAX_SEATS,
        updatedAt: serverTimestamp(),
      });

      if (isNewUser) {
        writeCaissesDeltaInTx(tx, caissesSnap, {
          totalClientsDelta: 1,
        });
      }

      return { entry, kanneId: linkedKanneId, userId: targetUid };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Tout 20 plas') ||
        err.message.includes('deja enskri') ||
        err.message.startsWith('Tanpri') ||
        err.message.startsWith('Laj jèn'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `jenYoAnvan/${targetUid}`);
    throw err;
  }
}

export async function validateAndPayJenYoAnvanBonusAtomic(params: {
  entry: JenYoAnvanEntry;
  method: 'Kach nan Biwo' | 'Kat Debi Fòtres';
  agentName: string;
  agentCode: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
}): Promise<DigitalReceipt> {
  const entryRef = doc(db, 'jenYoAnvan', params.entry.id);
  const kanneRef = doc(db, 'kanneSabotay', params.entry.kanneId);
  const loyaltyRef = doc(db, 'loyaltyProfiles', params.entry.userId);
  const cardRef = doc(db, 'debitCards', params.entry.userId);
  const { cardNumber, cardNumberNormalized, last4 } = generateDebitCardNumber(
    params.entry.userId
  );
  const terminalRef = doc(db, 'debitCardTerminals', cardNumberNormalized);
  const receiptId = generateSafeId('rcpt');
  const receiptNumber = generateReceiptNumber();
  const receiptRef = doc(db, 'digitalReceipts', receiptId);
  const haiti = getHaitiTimeInfo();
  const stampLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [entrySnap, kanneSnap, loyaltySnap, cardSnap, terminalSnap] =
        await Promise.all([
          tx.get(entryRef),
          tx.get(kanneRef),
          tx.get(loyaltyRef),
          tx.get(cardRef),
          tx.get(terminalRef),
        ]);

      if (!entrySnap.exists()) {
        throw new Error('Dosye JÈN YO ANVAN sa a pa jwenn nan baz done a.');
      }
      const liveEntry = entrySnap.data() as JenYoAnvanEntry;
      if (liveEntry.bonusStatus === 'Bonus Remèt') {
        throw new Error('Bonus 1,000.00 Goud la deja remèt pou jèn sa a!');
      }

      if (!kanneSnap.exists()) {
        throw new Error('Ti Kanè Sabotay jèn nan pa jwenn.');
      }
      const liveKanne = kanneSnap.data() as KanneSabotay;
      const liveBalance = Number(liveKanne.currentBalance || 0);
      if (liveBalance <= JEN_YO_ANVAN_MIN_DEPOSIT_GOUD) {
        throw new Error(
          `Balans Ti Kanè a se ${formatGoudDecimal(liveBalance)} Goud. Fòk li depase 2,000.00 Goud (> 2,000.00 Goud obligatwa) anvan bonus la ka remèt.`
        );
      }

      const loyaltyPoints = loyaltySnap.exists()
        ? Number(loyaltySnap.data().points || 0)
        : 0;

      let finalBalance = liveBalance;

      if (params.method === 'Kat Debi Fòtres') {
        finalBalance = Math.round((liveBalance + JEN_YO_ANVAN_BONUS_GOUD) * 100) / 100;
        tx.update(kanneRef, {
          currentBalance: finalBalance,
          lastReceiptNumber: receiptNumber,
          lastAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
          updatedAt: serverTimestamp(),
        });

        const qrPayload = buildDebitCardQrPayload(
          params.entry.userId,
          last4,
          liveEntry.clientCode,
          cardNumberNormalized
        );
        const prevCard = cardSnap.exists() ? (cardSnap.data() as DebitCardRecord) : null;
        const cardStatus: DebitCardRecord['status'] =
          prevCard?.status === 'Bloke' ? 'Bloke' : 'Aktif';

        if (!prevCard) {
          const newCard: DebitCardRecord = {
            id: params.entry.userId,
            userId: params.entry.userId,
            clientCode: liveEntry.clientCode,
            holderName: liveEntry.fullName,
            phone: liveEntry.whatsappPhone,
            cardNumber,
            cardNumberNormalized,
            last4,
            qrPayload,
            pinHash: '',
            hasPin: false,
            status: cardStatus,
            activationDepositValidated: true,
            initialDepositAmount: finalBalance,
            activatedByAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
            activatedAtLabel: stampLabel,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(cardRef, newCard);
        } else if (prevCard.status === 'Ap Tann Depo 500G') {
          tx.update(cardRef, {
            status: 'Aktif',
            activationDepositValidated: true,
            initialDepositAmount: Math.max(Number(prevCard.initialDepositAmount || 0), finalBalance),
            activatedByAgentName: `${params.agentName} (${params.agentCode})`.slice(0, 100),
            activatedAtLabel: stampLabel,
            updatedAt: serverTimestamp(),
          });
        }

        const prevTerm = terminalSnap.exists()
          ? (terminalSnap.data() as DebitCardTerminalIndex)
          : null;
        const termPayload: DebitCardTerminalIndex = {
          cardNumberNormalized,
          cardId: params.entry.userId,
          userId: params.entry.userId,
          last4,
          clientCode: liveEntry.clientCode,
          holderName: liveEntry.fullName,
          status: cardStatus,
          activationDepositValidated: true,
          initialDepositAmount: Math.max(Number(prevTerm?.initialDepositAmount || 0), finalBalance),
          hasPin: Boolean(prevCard?.hasPin || prevTerm?.hasPin),
          pinHash: prevCard?.pinHash || prevTerm?.pinHash || '',
          activeKanneId: liveKanne.id,
          activeKanneTitle: liveKanne.title.slice(0, 100),
          availableBalanceGoud: finalBalance,
          updatedAt: serverTimestamp(),
        };
        tx.set(terminalRef, termPayload, { merge: true });
      }

      tx.update(entryRef, {
        kanneBalanceSnapshot: finalBalance,
        bonusStatus: 'Bonus Remèt',
        bonusMethod: params.method,
        bonusReceiptNumber: receiptNumber,
        bonusPaidAtLabel: stampLabel,
        bonusPaidByAgentName: params.agentName.slice(0, 100),
        bonusPaidByAgentCode: params.agentCode.slice(0, 40),
        updatedAt: serverTimestamp(),
      });

      const receipt: DigitalReceipt = {
        id: receiptId,
        receiptNumber,
        userId: liveEntry.userId,
        clientCode: liveEntry.clientCode,
        clientName: liveEntry.fullName,
        clientPhone: liveEntry.whatsappPhone,
        operationType: 'Bonus JÈN YO ANVAN 1,000G',
        amount: JEN_YO_ANVAN_BONUS_GOUD,
        newBalance: finalBalance,
        loyaltyPoints,
        agentName: params.agentName.slice(0, 100),
        agentCode: params.agentCode.slice(0, 40),
        branch: params.branch,
        dateLabel: haiti.dateLabel,
        timeLabel: haiti.timeLabel,
        notes: `Pwogram JÈN YO ANVAN : Bonus 1,000.00 Goud remèt (${params.method}) · Balans Ti Kanè te ${formatGoudDecimal(liveBalance)} G (> 2,000.00 G).`,
      };

      tx.set(receiptRef, {
        ...receipt,
        createdAt: serverTimestamp(),
      });

      return receipt;
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('deja remèt') ||
        err.message.includes('2,000.00 Goud') ||
        err.message.includes('pa jwenn'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `jenYoAnvan/${params.entry.id}`);
    throw err;
  }
}

export async function deleteJenYoAnvanByAdminAtomic(entryId: string): Promise<void> {
  const entryRef = doc(db, 'jenYoAnvan', entryId);
  const metaRef = doc(db, 'publicMeta', 'jenYoAnvan');

  try {
    await runTransaction(db, async (tx) => {
      const [entrySnap, metaSnap] = await Promise.all([
        tx.get(entryRef),
        tx.get(metaRef),
      ]);
      if (!entrySnap.exists()) return;
      tx.delete(entryRef);
      const currentCount = metaSnap.exists()
        ? Number(metaSnap.data().registeredCount || 0)
        : 0;
      tx.set(metaRef, {
        registeredCount: Math.max(0, currentCount - 1),
        maxCapacity: JEN_YO_ANVAN_MAX_SEATS,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `jenYoAnvan/${entryId}`);
    throw err;
  }
}
