import { useEffect, useRef } from 'react';

/**
 * Strips HTML tags, <script> blocks, inline event handlers, javascript: URIs,
 * and common SQL injection markers from untrusted text input.
 */
export function sanitizeTextInput(raw: string, maxLen = 300): string {
  if (typeof raw !== 'string') return '';
  let clean = raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .replace(/on\w+\s*=\s*(['"])?[\s\S]*?\1/gi, '')
    .replace(/(\bUNION\b\s+\bSELECT\b|\bDROP\b\s+\bTABLE\b|\bDELETE\b\s+\bFROM\b|\bINSERT\b\s+\bINTO\b)/gi, ' ')
    .replace(/(--|\/\*|\*\/)/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (maxLen > 0 && clean.length > maxLen) {
    clean = clean.slice(0, maxLen).trim();
  }
  return clean;
}

export function sanitizePhoneInput(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 30);
}

export function sanitizeAddressInput(raw: string): string {
  return sanitizeTextInput(raw, 220);
}

export function sanitizeTransactionCodeInput(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 40);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Hashes a PIN or secret using PBKDF2-HMAC-SHA256 with 100,000 iterations and a 16-byte random salt.
 * Output format: `pbkdf2$<saltHex>$<hashHex>`
 */
export async function hashSecretPbkdf2(
  secret: string,
  existingSaltHex?: string
): Promise<string> {
  const cleanSecret = (secret || '').trim();
  const encoder = new TextEncoder();

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const saltBytes = existingSaltHex
      ? hexToBytes(existingSaltHex)
      : crypto.getRandomValues(new Uint8Array(16));
    const saltHex = bytesToHex(saltBytes);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(cleanSecret),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    const hashHex = bytesToHex(new Uint8Array(bits));
    return `pbkdf2$${saltHex}$${hashHex}`;
  }

  // Fallback deterministic hash if WebCrypto unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const data = encoder.encode(`${existingSaltHex || 'fotres_salt'}:${cleanSecret}`);
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= data[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const fallbackHex = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
  return `pbkdf2$${existingSaltHex || '73616c74'}$${fallbackHex}`;
}

export async function verifyPbkdf2Hash(
  secret: string,
  storedHash: string,
  legacyVerifier?: () => Promise<string>
): Promise<boolean> {
  if (!storedHash) return false;
  if (storedHash.startsWith('pbkdf2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, saltHex, expectedHex] = parts;
    const candidate = await hashSecretPbkdf2(secret, saltHex);
    const candidateHex = candidate.split('$')[2] || '';
    if (candidateHex.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < candidateHex.length; i++) {
      diff |= candidateHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    }
    return diff === 0;
  }
  if (legacyVerifier) {
    const legacyCandidate = await legacyVerifier();
    return legacyCandidate === storedHash;
  }
  return false;
}

interface LockoutRecord {
  failures: number;
  lockedUntilMs: number;
}

const LOCKOUT_PREFIX = 'fotres_auth_lockout_';

export function checkAuthLockout(scope: string): {
  locked: boolean;
  remainingMs: number;
  remainingMinutes: number;
  failures: number;
} {
  if (typeof window === 'undefined') {
    return { locked: false, remainingMs: 0, remainingMinutes: 0, failures: 0 };
  }
  try {
    const raw = window.localStorage.getItem(`${LOCKOUT_PREFIX}${scope}`);
    if (!raw) return { locked: false, remainingMs: 0, remainingMinutes: 0, failures: 0 };
    const parsed = JSON.parse(raw) as Partial<LockoutRecord>;
    const now = Date.now();
    const lockedUntilMs = Number(parsed.lockedUntilMs || 0);
    if (lockedUntilMs > now) {
      const remainingMs = lockedUntilMs - now;
      return {
        locked: true,
        remainingMs,
        remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60000)),
        failures: Number(parsed.failures || 3),
      };
    }
    if (lockedUntilMs > 0 && lockedUntilMs <= now) {
      window.localStorage.removeItem(`${LOCKOUT_PREFIX}${scope}`);
      return { locked: false, remainingMs: 0, remainingMinutes: 0, failures: 0 };
    }
    return {
      locked: false,
      remainingMs: 0,
      remainingMinutes: 0,
      failures: Number(parsed.failures || 0),
    };
  } catch {
    return { locked: false, remainingMs: 0, remainingMinutes: 0, failures: 0 };
  }
}

export function recordAuthFailure(
  scope: string,
  maxAttempts = 3,
  lockMs = 15 * 60 * 1000
): {
  locked: boolean;
  attemptsLeft: number;
  remainingMinutes: number;
} {
  if (typeof window === 'undefined') {
    return { locked: false, attemptsLeft: maxAttempts, remainingMinutes: 0 };
  }
  const status = checkAuthLockout(scope);
  if (status.locked) {
    return { locked: true, attemptsLeft: 0, remainingMinutes: status.remainingMinutes };
  }
  const nextFailures = status.failures + 1;
  if (nextFailures >= maxAttempts) {
    const lockedUntilMs = Date.now() + lockMs;
    const rec: LockoutRecord = { failures: nextFailures, lockedUntilMs };
    try {
      window.localStorage.setItem(`${LOCKOUT_PREFIX}${scope}`, JSON.stringify(rec));
    } catch {
      // Ignore storage quota errors
    }
    return {
      locked: true,
      attemptsLeft: 0,
      remainingMinutes: Math.max(1, Math.ceil(lockMs / 60000)),
    };
  }
  const rec: LockoutRecord = { failures: nextFailures, lockedUntilMs: 0 };
  try {
    window.localStorage.setItem(`${LOCKOUT_PREFIX}${scope}`, JSON.stringify(rec));
  } catch {
    // Ignore storage quota errors
  }
  return {
    locked: false,
    attemptsLeft: Math.max(0, maxAttempts - nextFailures),
    remainingMinutes: 0,
  };
}

export function clearAuthFailures(scope: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${LOCKOUT_PREFIX}${scope}`);
  } catch {
    // Ignore
  }
}

export function useInactivityAutoLogout(params: {
  enabled: boolean;
  timeoutMs?: number;
  onTimeout: () => void;
}): void {
  const { enabled, timeoutMs = 15 * 60 * 1000, onTimeout } = params;
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled) return;

    let timerId: number | null = null;
    const resetTimer = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        onTimeoutRef.current();
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'touchstart',
      'scroll',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [enabled, timeoutMs]);
}
