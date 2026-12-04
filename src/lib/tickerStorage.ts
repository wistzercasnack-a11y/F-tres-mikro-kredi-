export const DEFAULT_TICKER_MESSAGE =
  '🚨 AVI ENPÒTAN FÒTRES MIKRO KREDI : Okenn ajan pa gen dwa pran kòb nan men kliyan yo nan lari ! Tout peman ak depo fèt sèlman nan biwo a oswa sou nimewo ofisyèl sit la. 🕒 Biwo nou yo ouvè Lendi rive Samdi. 🚨';

export const TICKER_STORAGE_KEY = 'fotres_top_ticker_config_v1';
export const TICKER_UPDATED_EVENT = 'fotres-ticker-updated';

export interface TickerConfig {
  message: string;
  visible: boolean;
}

export function loadTickerConfig(): TickerConfig {
  if (typeof window === 'undefined') {
    return { message: DEFAULT_TICKER_MESSAGE, visible: true };
  }
  try {
    const raw = window.localStorage.getItem(TICKER_STORAGE_KEY);
    if (!raw) {
      return { message: DEFAULT_TICKER_MESSAGE, visible: true };
    }
    const parsed = JSON.parse(raw) as Partial<TickerConfig>;
    const message =
      typeof parsed.message === 'string' && parsed.message.trim().length > 0
        ? parsed.message
        : DEFAULT_TICKER_MESSAGE;
    const visible = typeof parsed.visible === 'boolean' ? parsed.visible : true;
    return { message, visible };
  } catch {
    return { message: DEFAULT_TICKER_MESSAGE, visible: true };
  }
}

export function saveTickerConfig(config: TickerConfig): TickerConfig {
  const normalized: TickerConfig = {
    message: config.message.trim() || DEFAULT_TICKER_MESSAGE,
    visible: Boolean(config.visible),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(TICKER_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent<TickerConfig>(TICKER_UPDATED_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function resetTickerConfig(): TickerConfig {
  return saveTickerConfig({ message: DEFAULT_TICKER_MESSAGE, visible: true });
}
