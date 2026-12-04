import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { sanitizePhoneInput, sanitizeTextInput } from './security';
import {
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY,
  type DigitalReceipt,
  type SolidarityGroup,
  type SolidarityGroupCodeLookup,
  type SolidarityGroupFrequency,
  type SolidarityGroupMember,
  type SolidarityGroupWeeklyStatus,
} from '../types/fotres';

export function generateSolidarityInviteCode(seq: number): string {
  const safe = Math.max(1, Math.round(Number(seq) || 1));
  return `GRP-${String(safe).padStart(3, '0')}`;
}

export function normalizeGroupInviteCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
}

export function computeExpectedPayoutDateLabel(
  payoutOrder: number,
  frequencyLabel: SolidarityGroupFrequency = 'Chak Semèn',
  baseDateMs = Date.now()
): string {
  const intervalDays =
    frequencyLabel === 'Chak Mwa' ? 30 : frequencyLabel === 'Chak 2 Semèn' ? 14 : 7;
  const targetMs = baseDateMs + Math.max(1, payoutOrder) * intervalDays * 24 * 60 * 60 * 1000;
  return getHaitiTimeInfo(new Date(targetMs)).dateLabel;
}

export async function lookupSolidarityGroupByCode(
  rawCode: string
): Promise<SolidarityGroupCodeLookup | null> {
  const code = normalizeGroupInviteCode(rawCode);
  if (!code) return null;
  try {
    const snap = await getDoc(doc(db, 'solidarityGroupCodes', code));
    if (!snap.exists()) return null;
    return snap.data() as SolidarityGroupCodeLookup;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `solidarityGroupCodes/${code}`);
    throw err;
  }
}

export async function createSolidarityGroupAtomic(params: {
  groupName: string;
  leaderName: string;
  leaderPhone?: string;
  contributionAmountGoud: number;
  frequencyLabel?: SolidarityGroupFrequency;
  maxMembers?: number;
  joinCreatorAsMember?: boolean;
}): Promise<{ group: SolidarityGroup; creatorMember: SolidarityGroupMember | null }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont verifye w la pou w kreye yon Gwoup Solidarite.');
  }

  const cleanGroupName = sanitizeTextInput(params.groupName, 100);
  const cleanLeaderName = sanitizeTextInput(params.leaderName, 100);
  const cleanPhone = sanitizePhoneInput(params.leaderPhone || '');
  const amount = Math.round(Number(params.contributionAmountGoud) || 0);
  const maxMembers = Math.max(2, Math.min(50, Math.round(Number(params.maxMembers) || 15)));
  const frequencyLabel: SolidarityGroupFrequency = params.frequencyLabel || 'Chak Semèn';
  const joinCreator = params.joinCreatorAsMember !== false;

  if (cleanGroupName.length < 2) {
    throw new Error('Tanpri antre yon non valid pou gwoup la (egzanp : Obi Sòl 15 Moun).');
  }
  if (cleanLeaderName.length < 2) {
    throw new Error('Tanpri antre non konplè Chèf Gwoup la.');
  }
  if (amount < 50 || amount > 1000000) {
    throw new Error('Montan kontribisyon an dwe ant 50 Goud ak 1,000,000 Goud.');
  }

  const h = getHaitiTimeInfo();
  const createdAtLabel = `${h.dateLabel} · ${h.timeLabel}`;
  const groupId = generateSafeId('grp');
  const counterRef = doc(db, 'publicMeta', 'solidarityGroupsCounter');
  const groupRef = doc(db, 'solidarityGroups', groupId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const currentNext = counterSnap.exists()
        ? Math.max(1, Number((counterSnap.data() as { nextNumber?: number }).nextNumber || 1))
        : 1;
      const inviteCode = generateSolidarityInviteCode(currentNext);
      const codeRef = doc(db, 'solidarityGroupCodes', inviteCode);

      tx.set(counterRef, {
        nextNumber: currentNext + 1,
        updatedAt: serverTimestamp(),
      });

      const groupPayload: SolidarityGroup = {
        id: groupId,
        inviteCode,
        groupName: cleanGroupName,
        leaderName: cleanLeaderName,
        leaderUserId: currentUser.uid,
        contributionAmountGoud: amount,
        frequencyLabel,
        maxMembers,
        memberCount: joinCreator ? 1 : 0,
        currentWeek: 1,
        guaranteeFundGoud: 0,
        lateFeePerDayGoud: SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY,
        memberUserIds: [currentUser.uid],
        status: 'Aktif',
        createdAtLabel,
      };

      const lookupPayload: SolidarityGroupCodeLookup = {
        inviteCode,
        groupId,
        groupName: cleanGroupName,
        leaderName: cleanLeaderName,
        contributionAmountGoud: amount,
        maxMembers,
        status: 'Aktif',
      };

      tx.set(groupRef, {
        ...groupPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(codeRef, {
        ...lookupPayload,
        updatedAt: serverTimestamp(),
      });

      let creatorMember: SolidarityGroupMember | null = null;
      if (joinCreator) {
        const memberId = `mem_${currentUser.uid}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
        const memberRef = doc(db, 'solidarityGroups', groupId, 'members', memberId);
        creatorMember = {
          id: memberId,
          groupId,
          userId: currentUser.uid,
          fullName: cleanLeaderName,
          phone: cleanPhone || 'Nan Biwo',
          weeklyStatus: 'An Reta',
          lastPaidWeek: 0,
          lastPaidAtLabel: 'Poko peye semèn sa a',
          lastContributionReceipt: '',
          payoutStatus: 'Poko Touche',
          payoutOrder: 1,
          expectedPayoutDate: computeExpectedPayoutDateLabel(1, frequencyLabel),
          paidOutDate: '',
          payoutAmountGoud: 0,
          payoutReceiptNumber: '',
          paidOutByAgentName: '',
          paidOutByAgentCode: '',
          joinedAtLabel: createdAtLabel,
        };
        tx.set(memberRef, {
          ...creatorMember,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return { group: groupPayload, creatorMember };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `solidarityGroups/${groupId}`);
    throw err;
  }
}

export async function joinSolidarityGroupByCodeAtomic(params: {
  inviteCode: string;
  fullName: string;
  phone: string;
  expectedPayoutDate?: string;
  userIdOverride?: string;
  isStaffAdd?: boolean;
}): Promise<{ group: SolidarityGroup; member: SolidarityGroupMember }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont verifye w la pou w antre nan yon gwoup.');
  }

  const code = normalizeGroupInviteCode(params.inviteCode);
  if (!code) {
    throw new Error('Tanpri antre Kòd Sekirite Gwoup la (egzanp : GRP-001).');
  }

  const cleanName = sanitizeTextInput(params.fullName, 100);
  const cleanPhone = sanitizePhoneInput(params.phone);
  if (cleanName.length < 2) {
    throw new Error('Tanpri ekri Non Konplè manm lan (pa gen plas anonim nan gwoup la).');
  }
  if (cleanPhone.length < 4) {
    throw new Error('Tanpri antre nimewo telefòn manm lan.');
  }

  const lookup = await lookupSolidarityGroupByCode(code);
  if (!lookup) {
    throw new Error(`Kòd gwoup "${code}" pa egziste. Verifye kòd envitasyon an ak Chèf Gwoup la.`);
  }

  const targetUserId = (params.userIdOverride || currentUser.uid).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const memberId = params.isStaffAdd
    ? generateSafeId('mem')
    : `mem_${targetUserId}`.slice(0, 120);
  const groupRef = doc(db, 'solidarityGroups', lookup.groupId);
  const memberRef = doc(db, 'solidarityGroups', lookup.groupId, 'members', memberId);
  const h = getHaitiTimeInfo();
  const joinedAtLabel = `${h.dateLabel} · ${h.timeLabel}`;

  try {
    return await runTransaction(db, async (tx) => {
      const [groupSnap, memberSnap] = await Promise.all([
        tx.get(groupRef),
        tx.get(memberRef),
      ]);

      if (!groupSnap.exists()) {
        throw new Error('Gwoup sa a pa disponib ankò.');
      }
      const group = groupSnap.data() as SolidarityGroup;
      if (group.status !== 'Aktif') {
        throw new Error('Gwoup sa a deja fini sik li.');
      }
      if (memberSnap.exists()) {
        throw new Error('Ou deja enskri kòm manm nan gwoup sa a.');
      }
      if (Number(group.memberCount || 0) >= Number(group.maxMembers || 15)) {
        throw new Error(`Gwoup "${group.groupName}" deja plen (${group.maxMembers} moun maksimòm).`);
      }

      const nextOrder = Math.max(1, Number(group.memberCount || 0) + 1);
      const expectedDate =
        sanitizeTextInput(params.expectedPayoutDate || '', 40) ||
        computeExpectedPayoutDateLabel(nextOrder, group.frequencyLabel || 'Chak Semèn');

      const memberPayload: SolidarityGroupMember = {
        id: memberId,
        groupId: group.id,
        userId: targetUserId,
        fullName: cleanName,
        phone: cleanPhone,
        weeklyStatus: 'An Reta',
        lastPaidWeek: 0,
        lastPaidAtLabel: 'Poko peye semèn sa a',
        lastContributionReceipt: '',
        payoutStatus: 'Poko Touche',
        payoutOrder: nextOrder,
        expectedPayoutDate: expectedDate,
        paidOutDate: '',
        payoutAmountGoud: 0,
        payoutReceiptNumber: '',
        paidOutByAgentName: '',
        paidOutByAgentCode: '',
        joinedAtLabel,
      };

      const existingIds = Array.isArray(group.memberUserIds) ? group.memberUserIds : [];
      const nextMemberUserIds =
        !params.isStaffAdd && !existingIds.includes(targetUserId) && existingIds.length < 50
          ? [...existingIds, targetUserId]
          : existingIds;

      const updatedGroup: SolidarityGroup = {
        ...group,
        memberCount: nextOrder,
        memberUserIds: nextMemberUserIds,
      };

      tx.update(groupRef, {
        memberCount: nextOrder,
        memberUserIds: nextMemberUserIds,
        updatedAt: serverTimestamp(),
      });

      tx.set(memberRef, {
        ...memberPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return { group: updatedGroup, member: memberPayload };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `solidarityGroups/${lookup.groupId}`);
    throw err;
  }
}

export async function recordGroupWeeklyContributionAtomic(params: {
  group: SolidarityGroup;
  member: SolidarityGroupMember;
  amountGoud: number;
  branch: string;
  agentCode: string;
  agentName: string;
  includeLateFee?: boolean;
}): Promise<{ receipt: DigitalReceipt; newWeeklyStatus: SolidarityGroupWeeklyStatus }> {
  const { group, member } = params;
  const amount = Math.round(Number(params.amountGoud) || 0);
  if (amount <= 0) {
    throw new Error('Montan peman gwoup la dwe pi gran pase 0 Goud.');
  }

  const h = getHaitiTimeInfo();
  const paidLabel = `${h.dateLabel} · ${h.timeLabel}`;
  const receiptNumber = generateReceiptNumber();
  const receiptId = generateSafeId('rec');

  const groupRef = doc(db, 'solidarityGroups', group.id);
  const memberRef = doc(db, 'solidarityGroups', group.id, 'members', member.id);
  const receiptRef = doc(db, 'digitalReceipts', receiptId);

  const nextFund = Math.max(0, Number(group.guaranteeFundGoud || 0) + amount);
  const receiptPayload: DigitalReceipt = {
    id: receiptId,
    receiptNumber,
    userId: member.userId,
    clientCode: group.inviteCode,
    clientName: member.fullName,
    clientPhone: member.phone,
    operationType: 'Pèman Sòl Gwoup',
    amount,
    newBalance: nextFund,
    loyaltyPoints: 0,
    agentName: sanitizeTextInput(params.agentName || params.agentCode, 100) || 'Ajan Biwo',
    agentCode: sanitizeTextInput(params.agentCode, 40),
    branch: sanitizeTextInput(params.branch, 80) || 'Biwo Delmas 24',
    dateLabel: h.dateLabel,
    timeLabel: h.timeLabel,
    notes: `${group.groupName} (${group.inviteCode}) · Semèn #${group.currentWeek}${params.includeLateFee ? ' · Ak amann reta 50G/j' : ''}`,
  };

  try {
    await runTransaction(db, async (tx) => {
      const [gSnap, mSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!gSnap.exists() || !mSnap.exists()) {
        throw new Error('Gwoup oswa manm sa a pa jwenn nan sistèm nan.');
      }
      const latestGroup = gSnap.data() as SolidarityGroup;
      const updatedFund = Math.max(0, Number(latestGroup.guaranteeFundGoud || 0) + amount);
      receiptPayload.newBalance = updatedFund;

      tx.update(groupRef, {
        guaranteeFundGoud: updatedFund,
        updatedAt: serverTimestamp(),
      });

      tx.update(memberRef, {
        weeklyStatus: 'Peye',
        lastPaidWeek: latestGroup.currentWeek || 1,
        lastPaidAtLabel: paidLabel,
        lastContributionReceipt: receiptNumber,
        updatedAt: serverTimestamp(),
      });

      tx.set(receiptRef, {
        ...receiptPayload,
        createdAt: serverTimestamp(),
      });
    });

    return { receipt: receiptPayload, newWeeklyStatus: 'Peye' };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `solidarityGroups/${group.id}/members/${member.id}`
    );
    throw err;
  }
}

export async function toggleGroupMemberWeeklyStatusAtomic(params: {
  groupId: string;
  memberId: string;
  weeklyStatus: SolidarityGroupWeeklyStatus;
}): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const memberRef = doc(db, 'solidarityGroups', params.groupId, 'members', params.memberId);
      const snap = await tx.get(memberRef);
      if (!snap.exists()) {
        throw new Error('Manm gwoup la pa jwenn.');
      }
      tx.update(memberRef, {
        weeklyStatus: params.weeklyStatus,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `solidarityGroups/${params.groupId}/members/${params.memberId}`
    );
    throw err;
  }
}

export async function startNewGroupCycleWeekAtomic(groupId: string): Promise<number> {
  const groupRef = doc(db, 'solidarityGroups', groupId);
  try {
    const nextWeek = await runTransaction(db, async (tx) => {
      const snap = await tx.get(groupRef);
      if (!snap.exists()) throw new Error('Gwoup sa a pa jwenn.');
      const g = snap.data() as SolidarityGroup;
      const w = Math.max(1, Number(g.currentWeek || 1)) + 1;
      tx.update(groupRef, {
        currentWeek: w,
        updatedAt: serverTimestamp(),
      });
      return w;
    });

    const membersSnap = await getDocs(
      query(collection(db, 'solidarityGroups', groupId, 'members'), limit(50))
    );
    if (!membersSnap.empty) {
      const batch = writeBatch(db);
      membersSnap.docs.forEach((d) => {
        batch.update(d.ref, {
          weeklyStatus: 'An Reta',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    return nextWeek;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `solidarityGroups/${groupId}`);
    throw err;
  }
}

export async function disburseGroupPayoutToMemberAtomic(params: {
  group: SolidarityGroup;
  member: SolidarityGroupMember;
  payoutAmountGoud: number;
  branch: string;
  agentCode: string;
  agentName: string;
}): Promise<{ receipt: DigitalReceipt; receiptNumber: string }> {
  const { group, member } = params;
  const payoutAmount = Math.round(Number(params.payoutAmountGoud) || 0);
  if (payoutAmount <= 0) {
    throw new Error('Montan remèt kòb gwoup la dwe pi gran pase 0 Goud.');
  }

  const h = getHaitiTimeInfo();
  const paidOutLabel = `${h.dateLabel} · ${h.timeLabel}`;
  const receiptNumber = generateReceiptNumber();
  const receiptId = generateSafeId('rec');

  const groupRef = doc(db, 'solidarityGroups', group.id);
  const memberRef = doc(db, 'solidarityGroups', group.id, 'members', member.id);
  const receiptRef = doc(db, 'digitalReceipts', receiptId);

  const cleanAgentName = sanitizeTextInput(params.agentName || params.agentCode, 100) || 'Ajan Biwo';
  const cleanAgentCode = sanitizeTextInput(params.agentCode, 40);
  const cleanBranch = sanitizeTextInput(params.branch, 80) || 'Biwo Delmas 24';

  const receiptPayload: DigitalReceipt = {
    id: receiptId,
    receiptNumber,
    userId: member.userId,
    clientCode: group.inviteCode,
    clientName: member.fullName,
    clientPhone: member.phone,
    operationType: 'Remèt Kòb Gwoup',
    amount: payoutAmount,
    newBalance: Math.max(0, Number(group.guaranteeFundGoud || 0) - payoutAmount),
    loyaltyPoints: 0,
    agentName: cleanAgentName,
    agentCode: cleanAgentCode,
    branch: cleanBranch,
    dateLabel: h.dateLabel,
    timeLabel: h.timeLabel,
    notes: `Remèt men Sòl Gwoup ${group.groupName} (${group.inviteCode}) bay ${member.fullName} · Resi ${receiptNumber}`,
  };

  try {
    await runTransaction(db, async (tx) => {
      const [gSnap, mSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
      if (!gSnap.exists() || !mSnap.exists()) {
        throw new Error('Gwoup oswa manm sa a pa jwenn nan baz done a.');
      }
      const latestMember = mSnap.data() as SolidarityGroupMember;
      if (latestMember.payoutStatus === 'Deja Touche') {
        throw new Error(`${latestMember.fullName} deja touche nan gwoup sa a (${latestMember.payoutReceiptNumber}).`);
      }

      const latestGroup = gSnap.data() as SolidarityGroup;
      const remainingFund = Math.max(0, Number(latestGroup.guaranteeFundGoud || 0) - payoutAmount);
      receiptPayload.newBalance = remainingFund;

      tx.update(groupRef, {
        guaranteeFundGoud: remainingFund,
        updatedAt: serverTimestamp(),
      });

      tx.update(memberRef, {
        payoutStatus: 'Deja Touche',
        paidOutDate: paidOutLabel,
        payoutAmountGoud: payoutAmount,
        payoutReceiptNumber: receiptNumber,
        paidOutByAgentName: cleanAgentName,
        paidOutByAgentCode: cleanAgentCode,
        updatedAt: serverTimestamp(),
      });

      tx.set(receiptRef, {
        ...receiptPayload,
        createdAt: serverTimestamp(),
      });
    });

    return { receipt: receiptPayload, receiptNumber };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `solidarityGroups/${group.id}/members/${member.id}`
    );
    throw err;
  }
}

export async function deleteSolidarityGroupAtomic(group: SolidarityGroup): Promise<void> {
  try {
    const membersSnap = await getDocs(
      query(collection(db, 'solidarityGroups', group.id, 'members'), limit(50))
    );
    const batch = writeBatch(db);
    membersSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'solidarityGroupCodes', group.inviteCode));
    batch.delete(doc(db, 'solidarityGroups', group.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `solidarityGroups/${group.id}`);
    throw err;
  }
}
