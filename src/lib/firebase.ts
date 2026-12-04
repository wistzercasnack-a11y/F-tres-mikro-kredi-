import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { SafePopupRedirectResolver } from './safePopupResolver';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

const app = initializeApp(firebaseConfig);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

const isInsideIframe = (() => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
})();

type ExtendedFirestoreSettings = FirestoreSettings & {
  useFetchStreams?: boolean;
};

function initPersistentFirestore(): Firestore {
  const localCache = isInsideIframe
    ? memoryLocalCache()
    : persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      });

  try {
    const settings: ExtendedFirestoreSettings = {
      experimentalAutoDetectLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 20 },
      useFetchStreams: false,
      ignoreUndefinedProperties: true,
      localCache,
    };
    return initializeFirestore(app, settings, databaseId);
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalAutoDetectLongPolling: true,
          useFetchStreams: false,
          ignoreUndefinedProperties: true,
          localCache: memoryLocalCache(),
        } as ExtendedFirestoreSettings,
        databaseId
      );
    } catch {
      return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    }
  }
}

export const db = initPersistentFirestore();
export const storage = getStorage(app);

function initFirebaseAuth() {
  try {
    return initializeAuth(app, {
      popupRedirectResolver: SafePopupRedirectResolver,
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = initFirebaseAuth();

// Standard Google Sign-In provider (email & profile only — avoids OAuth app-verification blocks)
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Dedicated Google Drive backup provider (requests Drive file access only when Admin connects Drive)
export const googleDriveProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => googleDriveProvider.addScope(scope));
googleDriveProvider.setCustomParameters({ prompt: 'consent select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return typeof error === 'string' && error.toLowerCase().includes('permission');
  }
  const code = (error as { code?: unknown }).code;
  const message = (error as { message?: unknown }).message;
  return (
    code === 'permission-denied' ||
    (typeof message === 'string' &&
      (message.includes('Missing or insufficient permissions') ||
        message.includes('PERMISSION_DENIED')))
  );
}

export function isTransientOfflineOrNetworkError(error: unknown): boolean {
  if (isPermissionDeniedError(error)) return false;
  const code =
    error && typeof error === 'object' ? String((error as { code?: unknown }).code || '') : '';
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message || '')
          : '';
  const combined = `${code} ${msg}`.toLowerCase();
  return (
    combined.includes('client is offline') ||
    combined.includes('failed to get document because the client is offline') ||
    combined.includes('network-request-failed') ||
    combined.includes('unavailable') ||
    combined.includes('deadline-exceeded') ||
    combined.includes('resource-exhausted') ||
    combined.includes('aborted') ||
    combined.includes('too many requests') ||
    combined.includes('network error') ||
    combined.includes('could not reach cloud firestore')
  );
}

export function reportFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = reportFirestoreError(error, operationType, path);
  throw new Error(JSON.stringify(errInfo));
}

export function logFirestoreListenerError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  if (isTransientOfflineOrNetworkError(error)) {
    console.warn('Firestore Transient Offline Notice: ', JSON.stringify(errInfo));
  } else {
    console.error('Firestore Listener Error: ', JSON.stringify(errInfo));
  }
  return errInfo;
}

async function waitForBrowserOnline(timeoutMs = 3500): Promise<void> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (navigator.onLine !== false) return;
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener('online', onOnline);
      resolve();
    }, timeoutMs);
    const onOnline = () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      resolve();
    };
    window.addEventListener('online', onOnline, { once: true });
  });
}

async function waitForBootNetworkReadiness(): Promise<void> {
  if (typeof window === 'undefined') return;
  await Promise.race([
    auth.authStateReady().catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
  ]);
  await waitForBrowserOnline(4000);
}

export async function retryOnOffline<T>(
  operation: () => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientOfflineOrNetworkError(error) || attempt === maxAttempts - 1) {
        throw error;
      }
      await waitForBrowserOnline(3500);
      if (auth.currentUser) {
        await auth.currentUser.getIdToken(false).catch(() => undefined);
      }
      await enableNetwork(db).catch(() => undefined);
      const delayMs = 800 * Math.pow(2, attempt);
      await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function testConnection() {
  await waitForBootNetworkReadiness();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  if (auth.currentUser) {
    await auth.currentUser.getIdToken(false).catch(() => undefined);
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isTransientOfflineOrNetworkError(error)) {
      try {
        await enableNetwork(db);
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch {
        // Transient network/proxy delay; Firestore will reconnect automatically when reachable
      }
    }
  }
}

export const connectionReadyPromise = testConnection();
