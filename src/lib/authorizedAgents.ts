import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import { clearAgentLocalStorage } from './agentManagement';
import { sanitizePhoneInput, sanitizeTextInput } from './security';
import {
  getHaitiTimeInfo,
  isAdminEmail,
  normalizePhoneDigits,
  type AgentContract,
  type AgentPresenceRecord,
  type AuthorizedAgent,
  type AuthorizedAgentRole,
  type BlockedAgentRecord,
} from '../types/fotres';

export function normalizeAgentEmail(raw: string): string {
  return (raw || '').trim().toLowerCase().slice(0, 140);
}

export function normalizeAgentCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
}

export function buildAuthorizedAgentDocId(email: string): string {
  const clean = normalizeAgentEmail(email).replace(/[^a-z0-9]/g, '_');
  return `agent_${clean || Date.now()}`.slice(0, 120);
}

export function buildBlockedAgentDocId(email?: string | null, agentCode?: string | null, uid?: string | null): string {
  const cleanEmail = normalizeAgentEmail(email || '').replace(/[^a-z0-9]/g, '_');
  if (cleanEmail) return `blk_e_${cleanEmail}`.slice(0, 120);
  const cleanCode = normalizeAgentCode(agentCode || '').replace(/[^A-Z0-9]/g, '_');
  if (cleanCode) return `blk_c_${cleanCode}`.slice(0, 120);
  const cleanUid = (uid || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `blk_u_${cleanUid || Date.now()}`.slice(0, 120);
}

export function findActiveAuthorizedAgentByEmail(
  email: string | null | undefined,
  agents: AuthorizedAgent[]
): AuthorizedAgent | null {
  const norm = normalizeAgentEmail(email || '');
  if (!norm) return null;
  return agents.find((a) => a.active && normalizeAgentEmail(a.email) === norm) || null;
}

export function findBlockedAgentMatch(params: {
  email?: string | null;
  agentCode?: string | null;
  blockedAgents: BlockedAgentRecord[];
}): BlockedAgentRecord | null {
  const normEmail = normalizeAgentEmail(params.email || '');
  const normCode = normalizeAgentCode(params.agentCode || '');
  return (
    params.blockedAgents.find((b) => {
      if (!b.active) return false;
      const bEmail = normalizeAgentEmail(b.emailNormalized || b.email);
      const bCode = normalizeAgentCode(b.agentCode);
      if (normEmail && bEmail && bEmail === normEmail) return true;
      if (normCode && bCode && bCode === normCode) return true;
      return false;
    }) || null
  );
}

export async function authorizeAgentInFirestore(params: {
  fullName: string;
  email: string;
  agentCode: string;
  zone: string;
  role: AuthorizedAgentRole;
  phone?: string;
}): Promise<AuthorizedAgent> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa otorize yon ajan.');
  }

  const fullName = sanitizeTextInput(params.fullName, 100);
  const email = normalizeAgentEmail(params.email);
  const agentCode = normalizeAgentCode(params.agentCode);
  const zone = sanitizeTextInput(params.zone, 80);
  const phone = sanitizePhoneInput(params.phone || '');
  const phoneNormalized = normalizePhoneDigits(phone);

  if (fullName.length < 3) {
    throw new Error('Tanpri antre non konplè ajan an.');
  }
  if (!email.includes('@') || !email.includes('.')) {
    throw new Error('Tanpri antre yon adrès Gmail valab pou ajan an.');
  }
  if (agentCode.length < 3) {
    throw new Error('Tanpri antre yon Kòd Ajan valab (egz: KESYE-01 oswa ANKETE-01).');
  }
  if (!zone) {
    throw new Error('Tanpri chwazi zòn travay ajan an.');
  }

  const haiti = getHaitiTimeInfo();
  const docId = buildAuthorizedAgentDocId(email);
  const payload: AuthorizedAgent = {
    id: docId,
    fullName,
    email,
    emailNormalized: email,
    agentCode,
    zone,
    role: params.role,
    phone,
    phoneNormalized,
    active: true,
    addedByEmail: normalizeAgentEmail(auth.currentUser.email || ''),
    createdAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'authorizedAgents', docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'blockedAgents', buildBlockedAgentDocId(email)));
    batch.delete(doc(db, 'blockedAgents', buildBlockedAgentDocId('', agentCode)));
    await batch.commit();
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `authorizedAgents/${docId}`);
    throw err;
  }
}

export async function suppressAndBlockAgentAtomic(params: {
  authorizedAgent?: AuthorizedAgent | null;
  agentContract?: AgentContract | null;
  allAuthorizedAgents?: AuthorizedAgent[];
  allAgentContracts?: AgentContract[];
  reason?: string;
}): Promise<BlockedAgentRecord> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa siprime epi bloke yon ajan.');
  }

  const ag = params.authorizedAgent || null;
  const ct = params.agentContract || null;

  const email = normalizeAgentEmail(ag?.email || ct?.agentEmail || '');
  const agentCode = normalizeAgentCode(ag?.agentCode || ct?.agentCode || 'AJAN');
  const fullName = sanitizeTextInput(ag?.fullName || ct?.fullName || agentCode || 'Ajan Biwo', 100);
  const zone = sanitizeTextInput(ag?.zone || ct?.zone || ct?.branch || 'Delmas 24', 80);
  const role: AuthorizedAgentRole = ag?.role || ct?.role || 'Toulede';
  const phone = sanitizePhoneInput(ag?.phone || ct?.phone || '');
  const agentUid = (ct?.agentUid || ct?.id || '').trim();
  const haiti = getHaitiTimeInfo();
  const blockId = buildBlockedAgentDocId(email, agentCode, agentUid);

  const authIdsToDelete = new Set<string>();
  if (ag?.id) authIdsToDelete.add(ag.id);
  if (ct?.authorizedAgentDocId) authIdsToDelete.add(ct.authorizedAgentDocId);
  for (const item of params.allAuthorizedAgents || []) {
    const itemEmail = normalizeAgentEmail(item.emailNormalized || item.email);
    const itemCode = normalizeAgentCode(item.agentCode);
    if ((email && itemEmail === email) || (agentCode && itemCode === agentCode)) {
      authIdsToDelete.add(item.id);
    }
  }

  const contractUidsToDelete = new Set<string>();
  if (agentUid) contractUidsToDelete.add(agentUid);
  for (const c of params.allAgentContracts || []) {
    const cUid = (c.agentUid || c.id || '').trim();
    if (!cUid) continue;
    const cEmail = normalizeAgentEmail(c.agentEmail);
    const cCode = normalizeAgentCode(c.agentCode);
    if (
      (ag?.id && c.authorizedAgentDocId === ag.id) ||
      (email && cEmail === email) ||
      (agentCode && cCode === agentCode)
    ) {
      contractUidsToDelete.add(cUid);
    }
  }

  const blockRecord: BlockedAgentRecord = {
    id: blockId,
    email: email || `${agentCode.toLowerCase()}@bloke.fotres`,
    emailNormalized: email || `${agentCode.toLowerCase()}@bloke.fotres`,
    agentCode,
    fullName,
    zone,
    role,
    phone,
    agentUid,
    blockedByEmail: normalizeAgentEmail(auth.currentUser.email || ''),
    blockedAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`,
    reason: sanitizeTextInput(
      params.reason || 'Kont ajan sa a siprime epi bloke pa Direction Administration.',
      300
    ),
    active: true,
  };

  try {
    const batch = writeBatch(db);
    authIdsToDelete.forEach((id) => {
      batch.delete(doc(db, 'authorizedAgents', id));
    });
    contractUidsToDelete.forEach((uid) => {
      batch.delete(doc(db, 'agentContracts', uid));
      batch.delete(doc(db, 'agentPresence', uid));
      clearAgentLocalStorage(uid);
    });
    batch.set(doc(db, 'blockedAgents', blockId), {
      ...blockRecord,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return blockRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blockedAgents/${blockId}`);
    throw err;
  }
}

export async function reactivateBlockedAgentAtomic(
  blockedAgent: BlockedAgentRecord
): Promise<AuthorizedAgent> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa re-aktive yon ajan bloke.');
  }

  const email = normalizeAgentEmail(blockedAgent.emailNormalized || blockedAgent.email);
  const agentCode = normalizeAgentCode(blockedAgent.agentCode || 'AJAN-01');
  const fullName = sanitizeTextInput(blockedAgent.fullName || agentCode, 100);
  const zone = sanitizeTextInput(blockedAgent.zone || 'Delmas 24', 80);
  const role: AuthorizedAgentRole = blockedAgent.role || 'Toulede';
  const phone = sanitizePhoneInput(blockedAgent.phone || '');
  const phoneNormalized = normalizePhoneDigits(phone);
  const haiti = getHaitiTimeInfo();
  const authDocId = buildAuthorizedAgentDocId(email);

  const restored: AuthorizedAgent = {
    id: authDocId,
    fullName,
    email,
    emailNormalized: email,
    agentCode,
    zone,
    role,
    phone,
    phoneNormalized,
    active: true,
    addedByEmail: normalizeAgentEmail(auth.currentUser.email || ''),
    createdAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`,
  };

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'blockedAgents', blockedAgent.id));
    batch.set(doc(db, 'authorizedAgents', authDocId), {
      ...restored,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return restored;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `authorizedAgents/${authDocId}`);
    throw err;
  }
}

export async function revokeAgentInFirestore(agentId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa retire aksè yon ajan.');
  }
  const cleanId = (agentId || '').trim();
  if (!cleanId) return;

  try {
    await updateDoc(doc(db, 'authorizedAgents', cleanId), {
      active: false,
      updatedAt: serverTimestamp(),
    });
  } catch {
    try {
      await deleteDoc(doc(db, 'authorizedAgents', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `authorizedAgents/${cleanId}`);
      throw err;
    }
  }
}

export async function reactivateAgentInFirestore(agentId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa reyaktive yon ajan.');
  }
  const cleanId = (agentId || '').trim();
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'authorizedAgents', cleanId), {
      active: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `authorizedAgents/${cleanId}`);
    throw err;
  }
}

export async function deleteAuthorizedAgentPermanently(agentId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa efase yon ajan.');
  }
  const cleanId = (agentId || '').trim();
  if (!cleanId) return;
  try {
    await deleteDoc(doc(db, 'authorizedAgents', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `authorizedAgents/${cleanId}`);
    throw err;
  }
}

export async function deleteAgentCompletelyPermanently(params: {
  authorizedAgent?: AuthorizedAgent | null;
  agentContract?: AgentContract | null;
  blockedAgent?: BlockedAgentRecord | null;
  allAuthorizedAgents?: AuthorizedAgent[];
  allAgentContracts?: AgentContract[];
  allBlockedAgents?: BlockedAgentRecord[];
  allAgentPresences?: AgentPresenceRecord[];
}): Promise<void> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa siprime yon ajan nèt.');
  }

  const ag = params.authorizedAgent || null;
  const ct = params.agentContract || null;
  const blk = params.blockedAgent || null;

  const email = normalizeAgentEmail(ag?.emailNormalized || ag?.email || ct?.agentEmail || blk?.emailNormalized || blk?.email || '');
  const agentCode = normalizeAgentCode(ag?.agentCode || ct?.agentCode || blk?.agentCode || '');
  const directUid = (ct?.agentUid || ct?.id || blk?.agentUid || '').trim();

  const authIdsToDelete = new Set<string>();
  if (ag?.id) authIdsToDelete.add(ag.id);
  if (ct?.authorizedAgentDocId) authIdsToDelete.add(ct.authorizedAgentDocId);
  if (email) authIdsToDelete.add(buildAuthorizedAgentDocId(email));

  for (const item of params.allAuthorizedAgents || []) {
    const itemEmail = normalizeAgentEmail(item.emailNormalized || item.email);
    const itemCode = normalizeAgentCode(item.agentCode);
    if ((email && itemEmail === email) || (agentCode && itemCode === agentCode)) {
      authIdsToDelete.add(item.id);
    }
  }

  const contractUidsToDelete = new Set<string>();
  if (directUid) contractUidsToDelete.add(directUid);

  const storageUrlsToDelete = new Set<string>();
  const collectContractPhotos = (c?: AgentContract | null) => {
    if (!c) return;
    for (const url of [c.idPhotoPreview, c.selfiePhotoPreview, c.signatureDataUrl]) {
      if (url && (url.startsWith('https://firebasestorage.googleapis.com/') || url.startsWith('gs://'))) {
        storageUrlsToDelete.add(url);
      }
    }
  };
  collectContractPhotos(ct);

  for (const c of params.allAgentContracts || []) {
    const cUid = (c.agentUid || c.id || '').trim();
    const cEmail = normalizeAgentEmail(c.agentEmail);
    const cCode = normalizeAgentCode(c.agentCode);
    if (
      (ag?.id && c.authorizedAgentDocId === ag.id) ||
      (email && cEmail === email) ||
      (agentCode && cCode === agentCode) ||
      (directUid && cUid === directUid)
    ) {
      if (cUid) contractUidsToDelete.add(cUid);
      collectContractPhotos(c);
    }
  }

  const presenceUidsToDelete = new Set<string>(contractUidsToDelete);
  for (const p of params.allAgentPresences || []) {
    const pEmail = normalizeAgentEmail(p.emailNormalized);
    const pCode = normalizeAgentCode(p.agentCode);
    if (
      (email && pEmail === email) ||
      (agentCode && pCode === agentCode) ||
      (ag?.id && p.authorizedAgentDocId === ag.id)
    ) {
      if (p.uid) presenceUidsToDelete.add(p.uid);
    }
  }

  const blockedIdsToDelete = new Set<string>();
  if (blk?.id) blockedIdsToDelete.add(blk.id);
  if (email) blockedIdsToDelete.add(buildBlockedAgentDocId(email));
  if (agentCode) blockedIdsToDelete.add(buildBlockedAgentDocId('', agentCode));
  if (directUid) blockedIdsToDelete.add(buildBlockedAgentDocId('', '', directUid));

  for (const b of params.allBlockedAgents || []) {
    const bEmail = normalizeAgentEmail(b.emailNormalized || b.email);
    const bCode = normalizeAgentCode(b.agentCode);
    const bUid = (b.agentUid || '').trim();
    if (
      (email && bEmail === email) ||
      (agentCode && bCode === agentCode) ||
      (directUid && bUid === directUid)
    ) {
      blockedIdsToDelete.add(b.id);
    }
  }

  try {
    const batch = writeBatch(db);
    authIdsToDelete.forEach((id) => {
      batch.delete(doc(db, 'authorizedAgents', id));
    });
    contractUidsToDelete.forEach((uid) => {
      batch.delete(doc(db, 'agentContracts', uid));
      clearAgentLocalStorage(uid);
    });
    presenceUidsToDelete.forEach((uid) => {
      batch.delete(doc(db, 'agentPresence', uid));
      clearAgentLocalStorage(uid);
    });
    blockedIdsToDelete.forEach((id) => {
      batch.delete(doc(db, 'blockedAgents', id));
    });
    await batch.commit();

    if (storageUrlsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(storageUrlsToDelete).map((url) => deleteObject(ref(storage, url)))
      );
    }

    if (contractUidsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(contractUidsToDelete).map(async (uid) => {
          const snap = await getDocs(
            query(
              collection(db, 'adminIdArchive'),
              where('userId', '==', uid),
              where('sourceModule', '==', 'Kontra Ajan')
            )
          );
          await Promise.allSettled(
            snap.docs.map((d) => deleteDoc(doc(db, 'adminIdArchive', d.id)))
          );
        })
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `authorizedAgents/${ag?.id || email || agentCode}`);
    throw err;
  }
}
