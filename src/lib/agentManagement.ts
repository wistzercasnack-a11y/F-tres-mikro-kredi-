import { deleteDoc, doc } from 'firebase/firestore';
import { db } from './firebase';
import type { AgentContract } from '../types/fotres';

const AGENT_STORAGE_PREFIX = 'fotres_agent_contract_';

export function isTestWitzerAgentName(name?: string | null): boolean {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) return false;
  return clean.includes('witzer');
}

export function isLegacyDefaultAjan2026(contract?: Partial<AgentContract> | null): boolean {
  if (!contract) return false;
  const code = (contract.agentCode || '').trim().toLowerCase();
  return code === 'ajan2026';
}

export function clearAgentLocalStorage(agentUid?: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (agentUid) {
      window.localStorage.removeItem(`${AGENT_STORAGE_PREFIX}${agentUid}`);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(AGENT_STORAGE_PREFIX)) {
        if (!agentUid) {
          keysToRemove.push(key);
        } else {
          const raw = window.localStorage.getItem(key);
          if (raw) {
            try {
              const parsed = JSON.parse(raw) as Partial<AgentContract>;
              if (
                parsed.agentUid === agentUid ||
                isTestWitzerAgentName(parsed.fullName) ||
                isLegacyDefaultAjan2026(parsed)
              ) {
                keysToRemove.push(key);
              }
            } catch {
              // Ignore malformed cache
            }
          }
        }
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function purgeLegacyAjan2026FromLocalStorage(): string[] {
  const removedUids: string[] = [];
  if (typeof window === 'undefined' || !window.localStorage) return removedUids;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(AGENT_STORAGE_PREFIX)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<AgentContract>;
        if (isLegacyDefaultAjan2026(parsed)) {
          keysToRemove.push(key);
          if (parsed.agentUid) removedUids.push(parsed.agentUid);
        }
      } catch {
        // Ignore malformed entry
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
  return removedUids;
}

export function purgeWitzerFromLocalStorage(): string[] {
  const removedUids: string[] = [];
  if (typeof window === 'undefined' || !window.localStorage) return removedUids;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(AGENT_STORAGE_PREFIX)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<AgentContract>;
        if (isTestWitzerAgentName(parsed.fullName) || isLegacyDefaultAjan2026(parsed)) {
          keysToRemove.push(key);
          if (parsed.agentUid) removedUids.push(parsed.agentUid);
        }
      } catch {
        // Ignore malformed entry
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
  return removedUids;
}

export async function removeAgentContractCompletely(agentUid: string): Promise<void> {
  clearAgentLocalStorage(agentUid);
  if (!agentUid) return;
  try {
    await deleteDoc(doc(db, 'agentContracts', agentUid));
  } catch (err) {
    // Re-throw only if it is not a missing-doc error
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code !== 'not-found') {
      throw err;
    }
  }
}

export async function purgeWitzerTestAgents(contracts: AgentContract[]): Promise<number> {
  const cachedUids = purgeWitzerFromLocalStorage();
  const targets = new Set<string>(cachedUids);

  for (const c of contracts) {
    if (isTestWitzerAgentName(c.fullName) || isLegacyDefaultAjan2026(c)) {
      const uid = c.agentUid || c.id;
      if (uid) targets.add(uid);
    }
  }

  let deletedCount = 0;
  for (const uid of targets) {
    try {
      await removeAgentContractCompletely(uid);
      deletedCount++;
    } catch {
      // Best-effort cleanup
    }
  }
  return deletedCount;
}
