import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleDriveProvider,
  googleProvider,
  isTransientOfflineOrNetworkError,
  logFirestoreListenerError,
  OperationType,
  retryOnOffline,
} from '../lib/firebase';
import { recordNewClientAtomic } from '../lib/financialCounters';
import { SafePopupRedirectResolver } from '../lib/safePopupResolver';
import {
  clearWalletCacheAndStaleSessions,
  sanitizeStaleBrowserStorage,
} from '../lib/sessionRecovery';
import {
  generateClientCode,
  isAdminEmail,
  normalizePhoneDigits,
  type UserProfile,
} from '../types/fotres';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  emailVerified: boolean;
  authReady: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  driveAccessToken: string | null;
  connectGoogleDrive: () => Promise<string>;
  clearDriveToken: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verificationTick, setVerificationTick] = useState(0);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const popupLockRef = useRef(false);

  // Guard against Firebase Auth 13.3.0 unawaited PopupOperation.onAuthEvent race ("Pending promise was never set")
  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const msg =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
            ? event.reason
            : '';
      if (msg.includes('Pending promise was never set')) {
        event.preventDefault();
        popupLockRef.current = false;
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let isDisposed = false;

    const attachSession = async (currentUser: User | null) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      setUser(currentUser);
      sanitizeStaleBrowserStorage(currentUser?.uid || null);

      if (!currentUser) {
        setProfile(null);
        setIsAdmin(false);
        setEmailVerified(false);
        setDriveAccessToken(null);
        setAuthReady(true);
        return;
      }

      const verified = currentUser.emailVerified === true;
      const adminMatch = verified && isAdminEmail(currentUser.email);
      setEmailVerified(verified);
      setIsAdmin(adminMatch);

      if (verified) {
        const userRef = doc(db, 'users', currentUser.uid);
        if (adminMatch) {
          // Administration email must never be stored or listed as a client in /users
          setProfile(null);
          try {
            const snap = await retryOnOffline(() => getDoc(userRef), 2);
            if (!isDisposed && snap.exists()) {
              await deleteDoc(userRef);
            }
          } catch {
            // Ignore cleanup failure
          }
        } else {
          let syncingProfile = false;
          let syncedUid = '';

          unsubProfile = onSnapshot(
            userRef,
            (docSnap) => {
              if (isDisposed) return;
              if (docSnap.exists()) {
                setProfile(docSnap.data() as UserProfile);
              }
              if (docSnap.metadata.fromCache || syncingProfile) {
                return;
              }
              const expectedClientCode = generateClientCode(currentUser.uid);
              if (!docSnap.exists() && syncedUid !== currentUser.uid) {
                syncingProfile = true;
                const newProfile: UserProfile = {
                  uid: currentUser.uid,
                  clientCode: expectedClientCode,
                  displayName: (currentUser.displayName || currentUser.email?.split('@')[0] || 'Kliyan Fòtres').slice(0, 100),
                  email: (currentUser.email || 'kliyan@fotres.ht').slice(0, 120),
                  phone: '',
                  phoneNormalized: '',
                  zone: 'Delmas 24',
                  walletBalance: 0,
                  totalLoanDisbursed: 0,
                  totalPaymentsMade: 0,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                };
                void retryOnOffline(() => recordNewClientAtomic(newProfile), 2)
                  .then(() => {
                    syncedUid = currentUser.uid;
                  })
                  .catch((err) => {
                    if (!isTransientOfflineOrNetworkError(err)) {
                      logFirestoreListenerError(err, OperationType.WRITE, `users/${currentUser.uid}`);
                    }
                  })
                  .finally(() => {
                    syncingProfile = false;
                  });
              } else if (docSnap.exists()) {
                const existing = docSnap.data() as UserProfile;
                const normalizedPhone = normalizePhoneDigits(existing.phone || '');
                if ((!existing.clientCode || existing.phoneNormalized !== normalizedPhone) && syncedUid !== `${currentUser.uid}_upd`) {
                  syncingProfile = true;
                  void retryOnOffline(
                    () =>
                      updateDoc(userRef, {
                        clientCode: existing.clientCode || expectedClientCode,
                        phoneNormalized: normalizedPhone,
                        updatedAt: serverTimestamp(),
                      }),
                    2
                  )
                    .then(() => {
                      syncedUid = `${currentUser.uid}_upd`;
                    })
                    .catch((err) => {
                      if (!isTransientOfflineOrNetworkError(err)) {
                        logFirestoreListenerError(err, OperationType.WRITE, `users/${currentUser.uid}`);
                      }
                    })
                    .finally(() => {
                      syncingProfile = false;
                    });
                }
              }
            },
            (err) => {
              logFirestoreListenerError(err, OperationType.GET, `users/${currentUser.uid}`);
            }
          );
        }
      } else {
        setProfile(null);
      }

      if (!isDisposed) {
        setAuthReady(true);
      }
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      void attachSession(currentUser);
    });

    if (verificationTick > 0 && auth.currentUser) {
      void attachSession(auth.currentUser);
    }

    return () => {
      isDisposed = true;
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [verificationTick]);

  const connectGoogleDrive = async (): Promise<string> => {
    if (popupLockRef.current) {
      throw new Error('Gen yon fenèt koneksyon ki deja louvri. Tanpri fini oswa fèmen l anvan.');
    }
    popupLockRef.current = true;
    try {
      if (auth.currentUser?.email) {
        googleDriveProvider.setCustomParameters({
          prompt: 'consent select_account',
          login_hint: auth.currentUser.email,
        });
      }
      const result = await signInWithPopup(auth, googleDriveProvider, SafePopupRedirectResolver);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      if (!token) {
        throw new Error('Pa t kapab jwenn jeton aksè Sovgad Nwaj la. Tanpri bay otorizasyon lè w konekte.');
      }
      setDriveAccessToken(token);
      return token;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Pending promise was never set')) {
        throw new Error('Fenèt Sovgad Nwaj la fèmen twò vit. Tanpri eseye konekte ankò.');
      }
      if (msg.includes('access_denied') || msg.includes('blocked') || msg.includes('popup-closed')) {
        throw new Error(
          'Koneksyon Sovgad Ekstèn lan pa t otorize momantanman. Tanpri itilize Sovgad Otomatik Sistèm Biwo a.'
        );
      }
      throw err;
    } finally {
      popupLockRef.current = false;
    }
  };

  const clearDriveToken = () => {
    setDriveAccessToken(null);
  };

  const signInWithGoogle = async () => {
    if (popupLockRef.current) {
      throw new Error('Gen yon fenèt koneksyon Google ki deja louvri. Tanpri tann oswa fèmen l anvan.');
    }
    popupLockRef.current = true;
    try {
      await signInWithPopup(auth, googleProvider, SafePopupRedirectResolver);
      setAuthModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Pending promise was never set')) {
        throw new Error('Koneksyon Google la te koupe anvan l fini. Tanpri peze "Konekte ak Kont Google" ankò.');
      }
      throw err;
    } finally {
      popupLockRef.current = false;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!cred.user.emailVerified) {
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore verification rate limit
      }
      throw new Error('UNVERIFIED_EMAIL');
    }
    setAuthModalOpen(false);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) });
    }
    if (!cred.user.emailVerified) {
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore verification rate limit
      }
      throw new Error('ACCOUNT_CREATED_UNVERIFIED');
    }
    setAuthModalOpen(false);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const refreshVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = auth.currentUser.emailVerified === true;
    setEmailVerified(verified);
    if (verified) {
      const adminMatch = isAdminEmail(auth.currentUser.email);
      setIsAdmin(adminMatch);
      setAuthModalOpen(false);
    }
    setVerificationTick((prev) => prev + 1);
    return verified;
  };

  const logout = async () => {
    setDriveAccessToken(null);
    await clearWalletCacheAndStaleSessions({ clearAgentState: true });
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        emailVerified,
        authReady,
        authModalOpen,
        setAuthModalOpen,
        driveAccessToken,
        connectGoogleDrive,
        clearDriveToken,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        refreshVerificationStatus,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
