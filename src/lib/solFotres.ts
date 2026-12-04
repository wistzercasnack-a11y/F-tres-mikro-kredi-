import {
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { checkBlacklistStatusForClient } from './blacklist';
import { triggerJackpotContributionSafe } from './fotresGames';
import { saveOrUpdateClientIdArchiveEntry } from './idArchive';
import {
  sanitizeAddressInput,
  sanitizePhoneInput,
  sanitizeTextInput,
} from './security';
import {
  buildBlacklistIdKey,
  buildBlacklistPhoneKey,
  generateClientCode,
  generateSafeId,
  getAppTimestampMs,
  getHaitiTimeInfo,
  isAdminEmail,
  normalizePhoneDigits,
  normalizeRegistryIdNumber,
  SOL_PLANS,
  type BlacklistEntry,
  type BlacklistLookupEntry,
  type IdVerificationStatus,
  type SolMembership,
  type SolPayment,
  type SolPlanDefinition,
  type SolPlanId,
  type SolSeatLock,
} from '../types/fotres';

export function getSolPlanById(planId: SolPlanId): SolPlanDefinition {
  return SOL_PLANS.find((p) => p.id === planId) || SOL_PLANS[0];
}

export function buildSolMembershipDocId(
  planId: SolPlanId,
  seatNumber: number,
  groupNumber = 1
): string {
  return `sol_${planId}_g${groupNumber}_s${seatNumber}`;
}

export function getTakenSeatsForPlan(
  memberships: SolMembership[],
  planId: SolPlanId,
  groupNumber = 1,
  seatLocks: SolSeatLock[] = []
): Set<number> {
  const taken = new Set<number>();
  // Silent Seat #1 reservation (never labeled publicly)
  taken.add(1);
  for (const lock of seatLocks) {
    if (lock.taken && lock.planId === planId && (lock.groupNumber || 1) === groupNumber) {
      taken.add(Number(lock.seatNumber));
    }
  }
  for (const m of memberships) {
    if (m.planId === planId && (m.groupNumber || 1) === groupNumber) {
      taken.add(Number(m.seatNumber));
    }
  }
  return taken;
}

export function computeSolLateDays(
  membership: SolMembership,
  nowMs = Date.now()
): {
  expectedDays: number;
  lateDays: number;
  isSeverelyLate: boolean;
} {
  const joinedMs =
    Number(membership.joinedAtMs || 0) ||
    getAppTimestampMs(membership.createdAt) ||
    nowMs;
  const elapsedDays = Math.max(
    1,
    Math.floor((nowMs - joinedMs) / (24 * 60 * 60 * 1000)) + 1
  );
  const daysPaid = Math.max(0, Number(membership.daysPaidCount || 0));
  const lateDays = Math.max(0, elapsedDays - daysPaid - 1);
  return {
    expectedDays: elapsedDays,
    lateDays,
    isSeverelyLate: lateDays >= 2,
  };
}

export async function enrollInSolFotresAtomic(params: {
  planId: SolPlanId;
  seatNumber: number;
  userId?: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  businessAddress: string;
  guarantorName: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber: string;
  idPhotoPreview: string;
  facePhotoPreview: string;
  idVerificationStatus?: IdVerificationStatus;
  faceVerified: boolean;
  enrolledByType: 'Kliyan Sou Sit' | 'Ajan Biwo';
  enrolledByName: string;
  enrolledByAgentCode?: string;
  activeBlacklistEntries?: BlacklistEntry[];
}): Promise<SolMembership> {
  if (!auth.currentUser?.emailVerified) {
    throw new Error('Ou dwe konekte ak kont verifye w la pou w enskri nan Sòl Fòtres la.');
  }

  const plan = getSolPlanById(params.planId);
  const seat = Math.round(Number(params.seatNumber));
  if (!Number.isFinite(seat) || seat === 1) {
    throw new Error('Plas #1 sa a deja okipe / rezève. Tanpri chwazi yon plas ki lib ant #2 ak #15.');
  }
  if (seat < 2 || seat > plan.seatsCount) {
    throw new Error(`Chwazi yon nimewo plas ki valid ant 2 ak ${plan.seatsCount}.`);
  }

  const fullName = sanitizeTextInput(params.fullName, 100);
  const phone = sanitizePhoneInput(params.phone);
  const phoneNormalized = normalizePhoneDigits(phone);
  const businessAddress = sanitizeAddressInput(params.businessAddress);
  const guarantorName = sanitizeTextInput(params.guarantorName, 100);
  const idNumber = sanitizeTextInput(params.idNumber, 60);

  if (fullName.length < 3) {
    throw new Error('Tanpri antre non konplè kliyan an.');
  }
  if (phoneNormalized.length < 7) {
    throw new Error('Tanpri antre yon nimewo telefòn ki valid.');
  }
  if (businessAddress.length < 4) {
    throw new Error('Tanpri antre adrès biznis kliyan an.');
  }
  if (guarantorName.length < 3) {
    throw new Error('Tanpri antre non konplè avalizè (garantè) a.');
  }
  if (idNumber.length < 4) {
    throw new Error(`Tanpri antre nimewo ${params.idType} kliyan an.`);
  }
  if (!params.idPhotoPreview || params.idPhotoPreview.length < 40) {
    throw new Error('Tanpri telechaje foto pyès idantite a.');
  }
  if (!params.facePhotoPreview || params.facePhotoPreview.length < 40 || !params.faceVerified) {
    throw new Error('Foto figi kliyan an dwe verifye ak pyès idantite a anvan enskripsyon an.');
  }

  const blCheck = await checkBlacklistStatusForClient({
    activeBlacklistEntries: params.activeBlacklistEntries || [],
    idNumber,
    phone,
    isVerified: true,
  });
  if (blCheck.isBlacklisted) {
    throw new Error(
      `🚫 Moun sa a bloke sou Lis Nwa Biwo a (${blCheck.reasonSummary}). Li pa kapab antre nan Sòl Fòtres la.`
    );
  }

  const resolvedUid = (params.userId || auth.currentUser.uid).trim().slice(0, 128);
  const resolvedCode = (params.clientCode || generateClientCode(resolvedUid)).slice(0, 24);
  const docId = buildSolMembershipDocId(plan.id, seat, 1);
  const membershipRef = doc(db, 'solMemberships', docId);
  const seatLockRef = doc(db, 'solSeatLocks', docId);
  const haiti = getHaitiTimeInfo();
  const nowMs = Date.now();

  const payload: SolMembership = {
    id: docId,
    planId: plan.id,
    groupNumber: 1,
    seatNumber: seat,
    dailyAmountGoud: plan.dailyAmountGoud,
    netPayoutGoud: plan.netPayoutGoud,
    userId: resolvedUid,
    clientCode: resolvedCode,
    fullName,
    phone,
    phoneNormalized,
    businessAddress,
    guarantorName,
    idType: params.idType,
    idNumber,
    idPhotoPreview: params.idPhotoPreview.slice(0, 350000),
    facePhotoPreview: params.facePhotoPreview.slice(0, 350000),
    idVerificationStatus: params.idVerificationStatus || 'Bon',
    faceVerified: true,
    daysPaidCount: 0,
    totalPaidGoud: 0,
    lastPaymentDateKey: '',
    lastPaymentAtLabel: 'Poko kòmanse peye',
    enrolledByType: params.enrolledByType,
    enrolledByName:
      params.enrolledByType === 'Ajan Biwo'
        ? sanitizeTextInput(params.enrolledByAgentCode || 'AJAN-OTORIZE', 40)
        : sanitizeTextInput(params.enrolledByName, 100) || fullName,
    enrolledByAgentCode: sanitizeTextInput(params.enrolledByAgentCode || '', 40),
    status: 'Aktif',
    joinedDateKey: haiti.dateKey,
    joinedAtMs: nowMs,
  };

  try {
    await runTransaction(db, async (tx) => {
      const [existingSeatSnap, existingSnap] = await Promise.all([
        tx.get(seatLockRef),
        tx.get(membershipRef),
      ]);
      if (existingSeatSnap.exists() || existingSnap.exists()) {
        throw new Error(
          `Plas #${seat} nan ${plan.label} deja pran ! Tanpri chwazi yon lòt nimewo plas ki lib.`
        );
      }
      tx.set(membershipRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(seatLockRef, {
        id: docId,
        planId: plan.id,
        groupNumber: 1,
        seatNumber: seat,
        taken: true,
        updatedAt: serverTimestamp(),
      });
    });

    void saveOrUpdateClientIdArchiveEntry({
      userId: resolvedUid,
      clientCode: resolvedCode,
      fullName,
      phone,
      idType: params.idType,
      idNumber,
      idVerificationStatus: params.idVerificationStatus || 'Bon',
      idVerificationNote: `Enskripsyon Sòl Fòtres (${plan.label} · Plas #${seat})`,
      idPhotoPreview: params.idPhotoPreview,
      selfiePhotoPreview: params.facePhotoPreview,
      faceVerified: true,
      faceMatchSummary: 'Verifye pou Sòl Fòtres (Gratis Pou Antre)',
      sourceModule: 'Sòl Fòtres',
      sourceRecordId: docId,
    });

    return payload;
  } catch (err) {
    if (err instanceof Error && (err.message.includes('deja pran') || err.message.startsWith('🚫'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `solMemberships/${docId}`);
    throw err;
  }
}

export async function recordSolDailyPaymentAtomic(params: {
  membership: SolMembership;
  paymentMethod: 'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash';
  agentCode: string;
}): Promise<SolPayment> {
  const paymentId = generateSafeId('solpay');
  const paymentRef = doc(db, 'solPayments', paymentId);
  const membershipRef = doc(db, 'solMemberships', params.membership.id);
  const haiti = getHaitiTimeInfo();
  const paidAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const amount = Math.max(1, Number(params.membership.dailyAmountGoud || 100));
  const cleanCode = sanitizeTextInput(params.agentCode, 40) || 'AJAN-BIWO';

  const paymentPayload: SolPayment = {
    id: paymentId,
    membershipId: params.membership.id,
    planId: params.membership.planId,
    seatNumber: params.membership.seatNumber,
    userId: params.membership.userId,
    fullName: params.membership.fullName,
    phone: params.membership.phone,
    amountGoud: amount,
    paymentMethod: params.paymentMethod,
    dateKey: haiti.dateKey,
    paidAtLabel,
    recordedBy: cleanCode,
    recordedByCode: cleanCode,
  };

  try {
    await runTransaction(db, async (tx) => {
      const mSnap = await tx.get(membershipRef);
      if (!mSnap.exists()) {
        throw new Error('Manm Sòl sa a pa egziste ankò.');
      }
      const cur = mSnap.data() as SolMembership;
      const nextDaysPaid = Number(cur.daysPaidCount || 0) + 1;
      const nextTotalPaid = Math.round((Number(cur.totalPaidGoud || 0) + amount) * 100) / 100;

      tx.update(membershipRef, {
        daysPaidCount: nextDaysPaid,
        totalPaidGoud: nextTotalPaid,
        lastPaymentDateKey: haiti.dateKey,
        lastPaymentAtLabel: paidAtLabel,
        updatedAt: serverTimestamp(),
      });

      tx.set(paymentRef, {
        ...paymentPayload,
        createdAt: serverTimestamp(),
      });
    });
    void triggerJackpotContributionSafe({
      entryRefId: `jp_sol_${paymentId}`,
      userId: params.membership.userId,
      clientCode: params.membership.clientCode,
      fullName: params.membership.fullName,
      phone: params.membership.phone,
      amountGoud: amount,
      sourceService: 'Sòl Fòtres',
    });
    return paymentPayload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `solPayments/${paymentId}`);
    throw err;
  }
}

export async function adminMarkSeat1DailyPaymentAtomic(params: {
  planId: SolPlanId;
}): Promise<{ daysPaidCount: number; totalPaidGoud: number }> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Sèl Direksyon Administrasyon an ki ka make pèman plas #1 an.');
  }
  const plan = getSolPlanById(params.planId);
  const seat1Id = buildSolMembershipDocId(plan.id, 1, 1);
  const seat1Ref = doc(db, 'solSeatLocks', seat1Id);
  const paymentId = generateSafeId('solpay1');
  const paymentRef = doc(db, 'solPayments', paymentId);
  const haiti = getHaitiTimeInfo();
  const paidAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(seat1Ref);
      const prevData = snap.exists()
        ? (snap.data() as { daysPaidCount?: number; totalPaidGoud?: number })
        : {};
      const nextDays = Number(prevData.daysPaidCount || 0) + 1;
      const nextTotal = Math.round((Number(prevData.totalPaidGoud || 0) + plan.dailyAmountGoud) * 100) / 100;

      tx.set(
        seat1Ref,
        {
          id: seat1Id,
          planId: plan.id,
          groupNumber: 1,
          seatNumber: 1,
          taken: true,
          daysPaidCount: nextDays,
          totalPaidGoud: nextTotal,
          lastPaymentDateKey: haiti.dateKey,
          lastPaymentAtLabel: paidAtLabel,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(paymentRef, {
        id: paymentId,
        membershipId: seat1Id,
        planId: plan.id,
        seatNumber: 1,
        userId: 'internal_seat_1',
        fullName: `Plas #1 (${plan.label})`,
        phone: '-',
        amountGoud: plan.dailyAmountGoud,
        paymentMethod: 'Biwo Delmas 24',
        dateKey: haiti.dateKey,
        paidAtLabel,
        recordedBy: 'DIREKSYON',
        recordedByCode: 'ADMIN',
        createdAt: serverTimestamp(),
      });

      return { daysPaidCount: nextDays, totalPaidGoud: nextTotal };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `solSeatLocks/${seat1Id}`);
    throw err;
  }
}

export async function removeSolDefaulterAndFreeSeatAtomic(params: {
  membership: SolMembership;
  adminName: string;
  lateDays: number;
}): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Sèl Direksyon Administrasyon an ki gen dwa siprime yon kliyan malonèt epi mete l sou Lis Nwa.');
  }

  const m = params.membership;
  const membershipRef = doc(db, 'solMemberships', m.id);
  const seatLockRef = doc(db, 'solSeatLocks', m.id);
  const entryId = m.userId
    ? `bl_u_${m.userId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120)
    : generateSafeId('bl');
  const entryRef = doc(db, 'blacklistEntries', entryId);
  const idKey = buildBlacklistIdKey(m.idNumber);
  const phoneKey = buildBlacklistPhoneKey(m.phone);
  const idLookupRef = idKey ? doc(db, 'blacklistLookup', idKey) : null;
  const phoneLookupRef = phoneKey ? doc(db, 'blacklistLookup', phoneKey) : null;
  const userRef = m.userId ? doc(db, 'users', m.userId) : null;

  const reason = `Reta grav Sòl Fòtres (${m.planId} · Plas #${m.seatNumber} · ${params.lateDays} jou san peye). Plas la libere otomatikman.`;

  try {
    await runTransaction(db, async (tx) => {
      const [mSnap, seatSnap, blSnap, userSnap] = await Promise.all([
        tx.get(membershipRef),
        tx.get(seatLockRef),
        tx.get(entryRef),
        userRef ? tx.get(userRef) : Promise.resolve(null),
      ]);

      if (mSnap.exists()) {
        tx.delete(membershipRef);
      }
      if (seatSnap.exists()) {
        tx.delete(seatLockRef);
      }

      if (blSnap.exists()) {
        tx.update(entryRef, {
          status: 'Aktif',
          reason: reason.slice(0, 500),
          resolvedAtLabel: '',
          resolvedByName: '',
          updatedAt: serverTimestamp(),
        });
      } else {
        const blPayload: BlacklistEntry = {
          id: entryId,
          userId: m.userId,
          clientCode: m.clientCode,
          fullName: m.fullName,
          idNumber: m.idNumber,
          idNumberNormalized: normalizeRegistryIdNumber(m.idNumber),
          phone: m.phone,
          phoneNormalized: m.phoneNormalized,
          debtAmountGoud: Math.max(0, params.lateDays * m.dailyAmountGoud),
          reason: reason.slice(0, 500),
          source: 'otomatik_reta',
          status: 'Aktif',
          addedByName: sanitizeTextInput(params.adminName, 100) || 'Administrasyon Fòtres',
          addedByCode: 'SOL-DISIPLIN',
        };
        tx.set(entryRef, {
          ...blPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const reasonSummary = reason.slice(0, 180);
      if (idLookupRef && idKey) {
        const lookup: BlacklistLookupEntry = {
          lookupKey: idKey,
          entryId,
          kind: 'id',
          active: true,
          debtAmountGoud: Math.max(0, params.lateDays * m.dailyAmountGoud),
          reasonSummary,
        };
        tx.set(idLookupRef, {
          ...lookup,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (phoneLookupRef && phoneKey) {
        const lookup: BlacklistLookupEntry = {
          lookupKey: phoneKey,
          entryId,
          kind: 'phone',
          active: true,
          debtAmountGoud: Math.max(0, params.lateDays * m.dailyAmountGoud),
          reasonSummary,
        };
        tx.set(phoneLookupRef, {
          ...lookup,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (userSnap && userSnap.exists() && userRef) {
        tx.update(userRef, {
          clientStatus: '🔴 Lis Nwa',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `solMemberships/${m.id}`);
    throw err;
  }
}
