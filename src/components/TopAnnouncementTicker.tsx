import React, { useEffect, useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import {
  loadTickerConfig,
  TICKER_STORAGE_KEY,
  TICKER_UPDATED_EVENT,
  type TickerConfig,
} from '../lib/tickerStorage';

export const TopAnnouncementTicker: React.FC = () => {
  const [config, setConfig] = useState<TickerConfig>(() => loadTickerConfig());

  useEffect(() => {
    const syncFromStorage = () => {
      setConfig(loadTickerConfig());
    };

    const handleCustomUpdate = (evt: Event) => {
      const detail = (evt as CustomEvent<TickerConfig>).detail;
      if (detail && typeof detail.message === 'string' && typeof detail.visible === 'boolean') {
        setConfig(detail);
      } else {
        syncFromStorage();
      }
    };

    const handleStorageEvent = (evt: StorageEvent) => {
      if (!evt.key || evt.key === TICKER_STORAGE_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener(TICKER_UPDATED_EVENT, handleCustomUpdate);
    window.addEventListener('storage', handleStorageEvent);
    return () => {
      window.removeEventListener(TICKER_UPDATED_EVENT, handleCustomUpdate);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  if (!config.visible || !config.message.trim()) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Avi Enpòtan Fòtres Mikro Kredi"
      className="fotres-marquee-wrapper w-full bg-[#dc2626] text-white border-b-2 border-[#f39c12] overflow-hidden select-none shadow-sm"
    >
      <div key={config.message} className="fotres-marquee-track items-center py-2">
        {[0, 1].map((loopIndex) => (
          <div
            key={loopIndex}
            aria-hidden={loopIndex === 1}
            className="flex items-center gap-2.5 pr-14 shrink-0 whitespace-nowrap"
          >
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0b3c5d] text-[#f39c12] shrink-0 shadow-xs">
              <AlertTriangle className="w-3 h-3 stroke-[2.5]" />
            </span>
            <span className="text-xs sm:text-[13px] font-bold tracking-wide text-white leading-none">
              {config.message}
            </span>
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0b3c5d] text-[#f39c12] shrink-0 shadow-xs ml-2">
              <Clock className="w-3 h-3 stroke-[2.5]" />
            </span>
            <span className="text-[#f39c12] font-extrabold text-sm leading-none px-2">•</span>
          </div>
        ))}
      </div>
    </div>
  );
};
