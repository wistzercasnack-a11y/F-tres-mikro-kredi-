import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getAppTimestampMs,
  isAdminEmail,
  normalizePhoneDigits,
  type BlockedSavingsReservation,
  type KanneSabotay,
  type LoanApplication,
  type LoyaltyProfile,
  type UserProfile,
} from '../types/fotres';

export const ADMIN_PAGE_SIZE_OPTIONS = [20, 25, 35, 50] as const;
export const DEFAULT_ADMIN_PAGE_SIZE = 25;
export const MAX_ADMIN_PAGE_SIZE = 50;

export type ScalableCollectionName =
  | 'users'
  | 'loanApplications'
  | 'blockedSavings'
  | 'kanneSabotay'
  | 'digitalReceipts'
  | 'loyaltyOperations'
  | 'insuranceClaims'
  | 'tournamentRegistrations'
  | 'loanPayments'
  | 'auditReceipts'
  | 'agentContracts'
  | 'adminIdArchive';

export interface ServerPageRequest {
  collectionName: ScalableCollectionName;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  searchTerm?: string;
  statusFilter?: string;
  typeFilter?: 'business_loan' | 'business_idea';
  sortDirection?: 'desc' | 'asc';
  bypassCache?: boolean;
}

export interface ServerPageResult<T> {
  items: T[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  totalMatchingCount: number | null;
  fromCache: boolean;
  usedFallbackQuery: boolean;
  queryMode: 'paginated_list' | 'search_client_code' | 'search_phone' | 'search_email' | 'search_ticket';
  latencyMs: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const QUERY_CACHE_TTL_MS = 20_000;
const COUNT_CACHE_TTL_MS = 45_000;

const queryCache = new Map<string, CacheEntry<ServerPageResult<unknown>>>();
const countCache = new Map<string, CacheEntry<number>>();

export function invalidateScalabilityCache(collectionPrefix?: string): void {
  if (!collectionPrefix) {
    queryCache.clear();
    countCache.clear();
    return;
  }
  for (const key of queryCache.keys()) {
    if (key.startsWith(collectionPrefix)) queryCache.delete(key);
  }
  for (const key of countCache.keys()) {
    if (key.startsWith(collectionPrefix)) countCache.delete(key);
  }
}

function buildPhoneSearchVariants(raw: string): string[] {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  const normalized = normalizePhoneDigits(trimmed);
  const candidates = new Set<string>();
  if (trimmed) candidates.add(trimmed);
  if (digits) candidates.add(digits);
  if (normalized) candidates.add(normalized);
  if (digits.length === 8) {
    candidates.add(`+509 ${digits.slice(0, 4)}-${digits.slice(4)}`);
    candidates.add(`+509${digits}`);
    candidates.add(`${digits.slice(0, 4)}-${digits.slice(4)}`);
  } else if (digits.length === 11 && digits.startsWith('509')) {
    const local8 = digits.slice(3);
    candidates.add(local8);
    candidates.add(`+509 ${local8.slice(0, 4)}-${local8.slice(4)}`);
    candidates.add(`+509${local8}`);
    candidates.add(`${local8.slice(0, 4)}-${local8.slice(4)}`);
  }
  return Array.from(candidates).slice(0, 10);
}

export async function fetchCollectionServerCount(
  collectionName: ScalableCollectionName,
  constraints: QueryConstraint[] = [],
  cacheKeySuffix = 'all',
  bypassCache = false
): Promise<number | null> {
  const key = `${collectionName}|count|${cacheKeySuffix}`;
  const now = Date.now();
  if (!bypassCache) {
    const hit = countCache.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.value;
    }
  }
  try {
    const q = constraints.length > 0
      ? query(collection(db, collectionName), ...constraints)
      : query(collection(db, collectionName));
    const snapshot = await getCountFromServer(q);
    const total = snapshot.data().count;
    countCache.set(key, { value: total, expiresAt: now + COUNT_CACHE_TTL_MS });
    return total;
  } catch {
    return null;
  }
}

async function resolveUidFromClientCode(clientCode: string): Promise<string | null> {
  const upper = clientCode.trim().toUpperCase();
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('clientCode', '==', upper), limit(1))
    );
    if (!snap.empty) {
      const data = snap.docs[0].data() as { uid?: string };
      return data.uid || snap.docs[0].id;
    }
  } catch {
    // Ignore if index or doc missing
  }
  return null;
}

export async function fetchServerPaginatedPage<T>(
  req: ServerPageRequest
): Promise<ServerPageResult<T>> {
  const startedAt = performance.now();
  const safePageSize = Math.max(
    1,
    Math.min(MAX_ADMIN_PAGE_SIZE, req.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE)
  );
  const sortDir = req.sortDirection ?? 'desc';
  const rawSearch = (req.searchTerm || '').trim();
  const statusFilter = (req.statusFilter || 'ALL').trim();

  const cacheKey = [
    req.collectionName,
    safePageSize,
    req.cursor?.id || 'first',
    rawSearch.toLowerCase(),
    statusFilter,
    req.typeFilter || 'all',
    sortDir,
  ].join('|');

  if (!req.bypassCache) {
    const cached = queryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...(cached.value as ServerPageResult<T>),
        fromCache: true,
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      };
    }
  }

  const colRef = collection(db, req.collectionName);
  const baseConstraints: QueryConstraint[] = [];
  let queryMode: ServerPageResult<T>['queryMode'] = 'paginated_list';

  if (req.typeFilter && req.collectionName === 'loanApplications') {
    baseConstraints.push(where('type', '==', req.typeFilter));
  }
  if (statusFilter && statusFilter !== 'ALL' && req.collectionName !== 'users') {
    if (req.collectionName === 'adminIdArchive') {
      baseConstraints.push(where('idType', '==', statusFilter));
    } else {
      baseConstraints.push(where('status', '==', statusFilter));
    }
  }

  // Instant search routing across indexed fields (FMK-..., phone, email, ticketCode)
  if (rawSearch) {
    const upper = rawSearch.toUpperCase();
    const digitsOnly = rawSearch.replace(/\D/g, '');

    if (upper.startsWith('FMK-')) {
      queryMode = 'search_client_code';
      if (
        req.collectionName === 'users' ||
        req.collectionName === 'loanApplications' ||
        req.collectionName === 'blockedSavings' ||
        req.collectionName === 'kanneSabotay' ||
        req.collectionName === 'digitalReceipts' ||
        req.collectionName === 'adminIdArchive'
      ) {
        baseConstraints.push(where('clientCode', '==', upper));
      } else {
        const resolvedUid = await resolveUidFromClientCode(upper);
        if (resolvedUid) {
          baseConstraints.push(where('userId', '==', resolvedUid));
        } else {
          return {
            items: [],
            lastCursor: null,
            hasMore: false,
            totalMatchingCount: 0,
            fromCache: false,
            usedFallbackQuery: false,
            queryMode,
            latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
          };
        }
      }
    } else if (upper.startsWith('TDS-')) {
      queryMode = 'search_ticket';
      baseConstraints.push(where('ticketCode', '==', upper));
    } else if (rawSearch.includes('@')) {
      queryMode = 'search_email';
      const emailField =
        req.collectionName === 'users'
          ? 'email'
          : req.collectionName === 'loanApplications' ||
              req.collectionName === 'insuranceClaims' ||
              req.collectionName === 'loanPayments'
            ? 'userEmail'
            : 'email';
      baseConstraints.push(where(emailField, '==', rawSearch.toLowerCase()));
    } else if (digitsOnly.length >= 4) {
      queryMode = 'search_phone';
      const variants = buildPhoneSearchVariants(rawSearch);
      const supportsNormalized =
        req.collectionName === 'users' ||
        req.collectionName === 'loanApplications' ||
        req.collectionName === 'blockedSavings' ||
        req.collectionName === 'kanneSabotay' ||
        req.collectionName === 'adminIdArchive';

      if (supportsNormalized) {
        const norm = normalizePhoneDigits(rawSearch);
        if (norm) {
          baseConstraints.push(where('phoneNormalized', '==', norm));
        } else {
          baseConstraints.push(where('phone', 'in', variants));
        }
      } else {
        const phoneField = req.collectionName === 'digitalReceipts' ? 'clientPhone' : 'phone';
        baseConstraints.push(where(phoneField, 'in', variants));
      }
    } else {
      // Fallback exact UID / doc id prefix lookup or clientCode exact
      queryMode = 'search_client_code';
      if (req.collectionName === 'users') {
        baseConstraints.push(where('uid', '==', rawSearch));
      } else {
        baseConstraints.push(where('userId', '==', rawSearch));
      }
    }
  }

  let usedFallbackQuery = false;
  let docsSnap;

  const executePagedQuery = async (withOrderBy: boolean) => {
    const constraints: QueryConstraint[] = [...baseConstraints];
    if (withOrderBy) {
      constraints.push(orderBy('createdAt', sortDir));
    }
    if (req.cursor) {
      constraints.push(startAfter(req.cursor));
    }
    // Request pageSize + 1 to know accurately if another page exists without loading the DB
    constraints.push(limit(safePageSize + 1));
    return getDocs(query(colRef, ...constraints));
  };

  try {
    docsSnap = await executePagedQuery(true);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('requires an index') || message.includes('failed-precondition')) {
      usedFallbackQuery = true;
      try {
        docsSnap = await executePagedQuery(false);
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, req.collectionName);
        throw fallbackErr;
      }
    } else {
      handleFirestoreError(err, OperationType.LIST, req.collectionName);
      throw err;
    }
  }

  // If phoneNormalized missed older legacy documents that don't yet have phoneNormalized,
  // try exact `phone in variants` once cleanly.
  if (
    queryMode === 'search_phone' &&
    docsSnap.empty &&
    (req.collectionName === 'users' ||
      req.collectionName === 'loanApplications' ||
      req.collectionName === 'blockedSavings')
  ) {
    const variants = buildPhoneSearchVariants(rawSearch);
    const legacyConstraints: QueryConstraint[] = [];
    if (req.typeFilter && req.collectionName === 'loanApplications') {
      legacyConstraints.push(where('type', '==', req.typeFilter));
    }
    if (statusFilter && statusFilter !== 'ALL' && req.collectionName !== 'users') {
      legacyConstraints.push(where('status', '==', statusFilter));
    }
    legacyConstraints.push(where('phone', 'in', variants));
    legacyConstraints.push(limit(safePageSize + 1));
    try {
      docsSnap = await getDocs(query(colRef, ...legacyConstraints));
    } catch {
      // Keep empty result if legacy fallback fails
    }
  }

  const allDocs = docsSnap.docs;
  const hasMore = allDocs.length > safePageSize;
  const pageDocs = hasMore ? allDocs.slice(0, safePageSize) : allDocs;
  const items = pageDocs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return (
      req.collectionName === 'users'
        ? { ...data, uid: d.id }
        : { ...data, id: d.id }
    ) as T;
  });
  const lastCursor = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

  const totalMatchingCount = await fetchCollectionServerCount(
    req.collectionName,
    baseConstraints,
    `${rawSearch.toLowerCase()}|${statusFilter}|${req.typeFilter || 'all'}`,
    req.bypassCache
  );

  const result: ServerPageResult<T> = {
    items,
    lastCursor,
    hasMore,
    totalMatchingCount,
    fromCache: docsSnap.metadata.fromCache,
    usedFallbackQuery,
    queryMode,
    latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
  };

  queryCache.set(cacheKey, {
    value: result as ServerPageResult<unknown>,
    expiresAt: Date.now() + QUERY_CACHE_TTL_MS,
  });

  return result;
}

export async function searchClientsByQuery(rawQuery: string): Promise<UserProfile[]> {
  const clean = rawQuery.trim();
  if (!clean) return [];

  const usersCol = collection(db, 'users');
  const upper = clean.toUpperCase();
  const digits = clean.replace(/\D/g, '');
  const resultsMap = new Map<string, UserProfile>();

  const collectSnap = (snap: Awaited<ReturnType<typeof getDocs>>) => {
    for (const d of snap.docs) {
      const data = d.data() as UserProfile;
      if (isAdminEmail(data.email)) continue;
      const key = data.uid || d.id;
      if (!resultsMap.has(key)) {
        resultsMap.set(key, { ...data, uid: key });
      }
    }
  };

  try {
    if (upper.startsWith('FMK-')) {
      const snap = await getDocs(query(usersCol, where('clientCode', '==', upper), limit(10)));
      collectSnap(snap);
    } else if (clean.includes('@')) {
      const snap = await getDocs(
        query(usersCol, where('email', '==', clean.toLowerCase()), limit(10))
      );
      collectSnap(snap);
    } else if (digits.length >= 4) {
      const norm = normalizePhoneDigits(clean);
      if (norm) {
        const snapNorm = await getDocs(
          query(usersCol, where('phoneNormalized', '==', norm), limit(15))
        );
        collectSnap(snapNorm);
      }
      if (resultsMap.size === 0) {
        const variants = buildPhoneSearchVariants(clean);
        if (variants.length > 0) {
          const snapLegacy = await getDocs(
            query(usersCol, where('phone', 'in', variants), limit(15))
          );
          collectSnap(snapLegacy);
        }
      }
    } else {
      const snapUid = await getDocs(query(usersCol, where('uid', '==', clean), limit(10)));
      collectSnap(snapUid);
      if (resultsMap.size === 0) {
        const snapCode = await getDocs(
          query(usersCol, where('clientCode', '==', upper), limit(10))
        );
        collectSnap(snapCode);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
    throw err;
  }

  return Array.from(resultsMap.values()).slice(0, 15);
}

function toTimestampMs(val: unknown): number {
  return getAppTimestampMs(val);
}

export async function fetchClientBundle(uid: string): Promise<{
  loans: LoanApplication[];
  kanneList: KanneSabotay[];
  blockedSavings: BlockedSavingsReservation[];
  loyalty: LoyaltyProfile | null;
}> {
  const [loansSnap, kanneSnap, blockedSnap, loyaltySnap] = await Promise.all([
    getDocs(query(collection(db, 'loanApplications'), where('userId', '==', uid), limit(25))),
    getDocs(query(collection(db, 'kanneSabotay'), where('userId', '==', uid), limit(25))),
    getDocs(query(collection(db, 'blockedSavings'), where('userId', '==', uid), limit(25))),
    getDoc(doc(db, 'loyaltyProfiles', uid)),
  ]);

  const loans = loansSnap.docs
    .map((d) => ({ ...(d.data() as LoanApplication), id: d.id }))
    .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

  const kanneList = kanneSnap.docs
    .map((d) => ({ ...(d.data() as KanneSabotay), id: d.id }))
    .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

  const blockedSavings = blockedSnap.docs
    .map((d) => ({ ...(d.data() as BlockedSavingsReservation), id: d.id }))
    .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

  const loyalty = loyaltySnap.exists() ? (loyaltySnap.data() as LoyaltyProfile) : null;

  return {
    loans,
    kanneList,
    blockedSavings,
    loyalty,
  };
}
