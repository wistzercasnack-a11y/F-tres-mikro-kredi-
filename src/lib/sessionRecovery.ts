import { invalidateScalabilityCache } from './scalability';
import { isLegacyDefaultAjan2026, isTestWitzerAgentName } from './agentManagement';

const CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/**
 * Cleans corrupted, expired, or mismatched Fotres browser storage keys on startup
 * without touching valid active Firebase authentication.
 */
export function sanitizeStaleBrowserStorage(activeUid?: string | null): number {
  let cleaned = 0;
  const now = Date.now();

  try {
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (!key.startsWith('fotres_')) continue;

      // 1. Expired or corrupt auth lockouts
      if (key.startsWith('fotres_auth_lockout_')) {
        try {
          const raw = localStorage.getItem(key);
          const parsed = raw ? (JSON.parse(raw) as { lockedUntil?: number; count?: number }) : null;
          if (
            !parsed ||
            typeof parsed.count !== 'number' ||
            (parsed.lockedUntil && parsed.lockedUntil <= now)
          ) {
            localStorage.removeItem(key);
            cleaned += 1;
          }
        } catch {
          localStorage.removeItem(key);
          cleaned += 1;
        }
        continue;
      }

      // 2. Stale / mismatched / corrupt agent contract cache
      if (key.startsWith('fotres_agent_contract_')) {
        const keyUid = key.slice('fotres_agent_contract_'.length);
        try {
          const raw = localStorage.getItem(key);
          const parsed = raw
            ? (JSON.parse(raw) as {
                agentUid?: string;
                fullName?: string;
                agentCode?: string;
                acceptedRules?: boolean;
              })
            : null;
          const uidMismatch = Boolean(activeUid && keyUid !== activeUid);
          const invalidContract =
            !parsed ||
            !parsed.acceptedRules ||
            isTestWitzerAgentName(parsed.fullName) ||
            isLegacyDefaultAjan2026(parsed);
          if (!activeUid || uidMismatch || invalidContract) {
            localStorage.removeItem(key);
            cleaned += 1;
          }
        } catch {
          localStorage.removeItem(key);
          cleaned += 1;
        }
        continue;
      }

      // 3. Stale or corrupt generic cache keys
      if (key.startsWith('fotres_cache_')) {
        try {
          const raw = localStorage.getItem(key);
          const parsed = raw ? (JSON.parse(raw) as { savedAt?: number; expiresAt?: number }) : null;
          const expired =
            !parsed ||
            (typeof parsed.expiresAt === 'number' && parsed.expiresAt <= now) ||
            (typeof parsed.savedAt === 'number' && now - parsed.savedAt > CACHE_MAX_AGE_MS);
          if (expired) {
            localStorage.removeItem(key);
            cleaned += 1;
          }
        } catch {
          localStorage.removeItem(key);
          cleaned += 1;
        }
      }
    }
  } catch {
    // Ignore storage access errors (private browsing / restricted iframe)
  }

  try {
    const sKeys = Object.keys(sessionStorage);
    for (const key of sKeys) {
      if (!key.startsWith('fotres_')) continue;
      if (key.startsWith('fotres_agent_conn_') && (!activeUid || !key.startsWith(`fotres_agent_conn_${activeUid}_`))) {
        sessionStorage.removeItem(key);
        cleaned += 1;
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }

  return cleaned;
}

/**
 * Clears stuck wallet/admin caches, temporary lockouts, session alerts,
 * and service worker HTTP caches so both Client and Admin wallets recover cleanly.
 */
export async function clearWalletCacheAndStaleSessions(options?: {
  clearAgentState?: boolean;
}): Promise<number> {
  let removed = 0;
  const clearAgentState = Boolean(options?.clearAgentState);

  try {
    invalidateScalabilityCache();
  } catch {
    // Ignore
  }

  try {
    const lsKeys = Object.keys(localStorage);
    for (const key of lsKeys) {
      if (
        key.startsWith('fotres_cache_') ||
        key.startsWith('fotres_auth_lockout_') ||
        key === 'fotres_pending_kanne_phone' ||
        (clearAgentState && key.startsWith('fotres_agent_contract_'))
      ) {
        localStorage.removeItem(key);
        removed += 1;
      }
    }
  } catch {
    // Ignore
  }

  try {
    const ssKeys = Object.keys(sessionStorage);
    for (const key of ssKeys) {
      if (
        key.startsWith('fotres_alert_seen_') ||
        (clearAgentState && key.startsWith('fotres_agent_conn_'))
      ) {
        sessionStorage.removeItem(key);
        removed += 1;
      }
    }
  } catch {
    // Ignore
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
      removed += cacheNames.length;
    }
  } catch {
    // Ignore Cache Storage API errors
  }

  return removed;
}
