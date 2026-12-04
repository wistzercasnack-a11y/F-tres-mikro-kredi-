import React from 'react';

const RELOAD_STORAGE_KEY = 'fotres_dynamic_import_reload_ts';
const RELOAD_COOLDOWN_MS = 20_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch dynamically imported module') ||
    lower.includes('importing a module script failed') ||
    lower.includes('error loading dynamically imported module') ||
    lower.includes('loading chunk') ||
    lower.includes('chunkloaderror') ||
    lower.includes('unable to preload css')
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  moduleKey: string
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const delays = [250, 650, 1400];
    let lastError: unknown;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const mod = await importer();
        try {
          sessionStorage.removeItem(`${RELOAD_STORAGE_KEY}_${moduleKey}`);
        } catch {
          // Ignore storage error
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === delays.length) {
          break;
        }
        await wait(delays[attempt]);
      }
    }

    if (isDynamicImportError(lastError) && typeof window !== 'undefined') {
      try {
        const key = `${RELOAD_STORAGE_KEY}_${moduleKey}`;
        const lastReloadRaw = sessionStorage.getItem(key);
        const lastReload = lastReloadRaw ? Number(lastReloadRaw) : 0;
        const now = Date.now();
        if (!lastReload || Number.isNaN(lastReload) || now - lastReload > RELOAD_COOLDOWN_MS) {
          sessionStorage.setItem(key, String(now));
          window.location.reload();
          // Keep Suspense pending while browser reloads to avoid flashing ErrorBoundary
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Fall through and let ErrorBoundary handle recovery
      }
    }

    throw lastError;
  });
}
