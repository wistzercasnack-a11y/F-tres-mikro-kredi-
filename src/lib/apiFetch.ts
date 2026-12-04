export interface GroundingSource {
  uri: string;
  title: string;
}

export interface ParsedAssistantPayload {
  reply?: string;
  error?: string;
  errorCode?: string;
  sources?: GroundingSource[];
  isCookieSessionBlocked?: boolean;
}

export function isCookieRedirectResponse(res: Response, bodyText?: string): boolean {
  const url = (res.url || '').toLowerCase();
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (url.includes('__cookie_check')) return true;
  if (res.redirected && !url.includes('/api/')) return true;
  if (ct.includes('text/html')) return true;
  if (bodyText) {
    const trimmed = bodyText.trim().toLowerCase();
    if (
      trimmed.startsWith('<!doctype html') ||
      trimmed.startsWith('<html') ||
      trimmed.includes('__cookie_check') ||
      trimmed.includes('<title>cookie check</title>')
    ) {
      return true;
    }
  }
  return false;
}

export async function tryRecoverIframeCookieSession(): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;

  try {
    const docWithAccess = document as Document & {
      hasStorageAccess?: () => Promise<boolean>;
      requestStorageAccess?: () => Promise<void>;
    };
    if (typeof docWithAccess.requestStorageAccess === 'function') {
      const hasAccess =
        typeof docWithAccess.hasStorageAccess === 'function'
          ? await docWithAccess.hasStorageAccess().catch(() => false)
          : false;
      if (!hasAccess) {
        await docWithAccess.requestStorageAccess().catch(() => undefined);
      }
    }
  } catch {
    // Ignore storage access errors
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.setAttribute('aria-hidden', 'true');

    const cleanup = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      iframe.remove();
      resolve(ok);
    };

    const timer = window.setTimeout(() => cleanup(false), 3200);

    iframe.onload = () => {
      try {
        const href = iframe.contentWindow?.location?.href || '';
        const text = iframe.contentDocument?.body?.innerText || '';
        const reachedApiHealth =
          href.includes('/api/health') && (text.includes('fotres-mikro-kredi') || text.includes('"ok":true'));
        cleanup(reachedApiHealth);
      } catch {
        // Cross-origin or restricted frame
        cleanup(false);
      }
    };

    iframe.onerror = () => cleanup(false);
    iframe.src = `/api/health?__cookie_refresh=${Date.now()}`;
    document.body.appendChild(iframe);
  });
}

export async function fetchWithCookieRecovery(
  url: string,
  init: RequestInit
): Promise<Response> {
  const firstRes = await fetch(url, {
    credentials: 'include',
    ...init,
  });

  if (isCookieRedirectResponse(firstRes)) {
    const recovered = await tryRecoverIframeCookieSession();
    if (recovered) {
      return fetch(url, {
        credentials: 'include',
        ...init,
      });
    }
  }

  return firstRes;
}

export async function parseFlexibleAssistantPayload(
  res: Response
): Promise<ParsedAssistantPayload> {
  const rawText = await res.text();

  if (isCookieRedirectResponse(res, rawText)) {
    return {
      isCookieSessionBlocked: true,
      error:
        'Sesyon navigatè a bloke nan aperçu mobil la (koki sekirite). Klike sou « Rafrechi Paj la » oswa ouvri sit la nan yon nouvo onglè pou Asistan Fòtres la ka reponn.',
    };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      error: `Repons sèvè a vid (${res.status}). Tanpri eseye ankò.`,
    };
  }

  // Handle JSON regardless of Content-Type header variations
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed) as ParsedAssistantPayload;
    } catch {
      // Fall through to SSE parsing
    }
  }

  // Handle buffered SSE payloads when streaming body was unavailable or Content-Type was altered
  if (trimmed.includes('data: ')) {
    let assembled = '';
    let sseError: string | undefined;
    let sources: GroundingSource[] | undefined;

    for (const line of trimmed.split(/\r?\n/)) {
      if (!line.startsWith('data: ')) continue;
      try {
        const frame = JSON.parse(line.slice(6)) as {
          delta?: string;
          error?: string;
          sources?: GroundingSource[];
        };
        if (frame.error) {
          sseError = frame.error;
        }
        if (frame.delta) {
          assembled += frame.delta;
        }
        if (Array.isArray(frame.sources) && frame.sources.length > 0) {
          sources = frame.sources;
        }
      } catch {
        // Ignore partial frames
      }
    }

    if (sseError && !assembled) {
      return { error: sseError };
    }
    if (assembled.trim()) {
      return { reply: assembled.trim(), sources };
    }
  }

  return {
    error: `Repons sèvè a pa nan fòma JSON (${res.status}). Tanpri eseye ankò.`,
  };
}
