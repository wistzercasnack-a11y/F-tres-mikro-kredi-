import { useEffect, useState } from 'react';
import { isPermissionDeniedError } from './firebase';

export const HIGH_TRAFFIC_WAITING_MESSAGE =
  'Anpil moun konekte kounye a nan Fòtrès Mikwo Kredi. Tanpri tann 5 segonn epi peze bouton an ankò.';

export const PERMISSION_SESSION_MESSAGE =
  'Otorizasyon kont la pa konplè oswa sesyon an ekspire. Tanpri verifye kont ou oswa dekonekte epi rekonekte.';

function extractInnerErrorMessage(error: unknown): { raw: string; code: string } {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  let raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message || '')
          : String(error || '');

  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; code?: unknown };
      if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
        raw = parsed.error.trim();
      }
      if (!code && parsed && typeof parsed.code === 'string') {
        return { raw, code: parsed.code };
      }
    } catch {
      // Keep original string if not valid JSON
    }
  }

  return { raw, code };
}

export function isTrafficCongestionError(error: unknown): boolean {
  if (!error) return false;
  if (isPermissionDeniedError(error)) return false;

  const { raw, code } = extractInnerErrorMessage(error);
  const combined = `${code} ${raw}`.toLowerCase();

  if (combined.includes('permission-denied') || combined.includes('missing or insufficient permissions')) {
    return false;
  }

  return (
    combined.includes('resource-exhausted') ||
    combined.includes('unavailable') ||
    combined.includes('deadline-exceeded') ||
    combined.includes('aborted') ||
    combined.includes('too many requests') ||
    combined.includes('too much contention') ||
    combined.includes('rate limit') ||
    combined.includes('quota') ||
    combined.includes('overloaded') ||
    combined.includes('service unavailable') ||
    combined.includes('gateway timeout') ||
    combined.includes('429') ||
    combined.includes('503') ||
    combined.includes('504') ||
    combined.includes('timed out') ||
    combined.includes('timeout') ||
    combined.includes('depase tan') ||
    combined.includes('network-request-failed') ||
    combined.includes('could not reach cloud firestore') ||
    combined.includes('client is offline') ||
    combined.includes('failed to get document because the client is offline') ||
    combined.includes('failed to fetch') ||
    combined.includes('network error') ||
    combined.includes('anpil moun konekte')
  );
}

export function formatSubmissionError(error: unknown, fallbackMessage: string): string {
  if (isTrafficCongestionError(error)) {
    return HIGH_TRAFFIC_WAITING_MESSAGE;
  }

  const { raw, code } = extractInnerErrorMessage(error);
  const combined = `${code} ${raw}`.toLowerCase();

  if (
    isPermissionDeniedError(error) ||
    combined.includes('permission-denied') ||
    combined.includes('missing or insufficient permissions') ||
    combined.includes('permission_denied')
  ) {
    return PERMISSION_SESSION_MESSAGE;
  }

  if (raw && !raw.trim().startsWith('{')) {
    return raw;
  }

  return fallbackMessage;
}

export async function runWithTrafficWaitingRoom<T>(
  operation: () => Promise<T>,
  timeoutMs = 15000
): Promise<T> {
  let timerId: number | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = window.setTimeout(() => {
      reject(new Error(HIGH_TRAFFIC_WAITING_MESSAGE));
    }, timeoutMs);
  });

  try {
    return await Promise.race([operation(), timeoutPromise]);
  } catch (err) {
    if (isTrafficCongestionError(err)) {
      throw new Error(HIGH_TRAFFIC_WAITING_MESSAGE);
    }
    throw err;
  } finally {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
  }
}

export function useWaitingRoomCooldown(defaultSeconds = 5) {
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleSubmissionError = (error: unknown, fallbackMessage: string): string => {
    const message = formatSubmissionError(error, fallbackMessage);
    if (isTrafficCongestionError(error) || message === HIGH_TRAFFIC_WAITING_MESSAGE) {
      setCooldownSeconds(defaultSeconds);
    }
    return message;
  };

  const resetCooldown = () => setCooldownSeconds(0);

  return {
    cooldownSeconds,
    isWaitingRoomActive: cooldownSeconds > 0,
    handleSubmissionError,
    resetCooldown,
  };
}
