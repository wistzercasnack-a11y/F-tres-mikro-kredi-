import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { isDynamicImportError } from '../lib/lazyWithRetry';
import {
  formatSubmissionError,
  HIGH_TRAFFIC_WAITING_MESSAGE,
  isTrafficCongestionError,
} from '../lib/trafficGuard';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error || 'Erè aplikasyon');
    return {
      hasError: true,
      errorMessage: rawMsg,
    };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('Fòtres ErrorBoundary caught error:', error, info.componentStack);
  }

  private handleReload = async () => {
    this.setState({ hasError: false, errorMessage: '' });
    try {
      const lsKeys = Object.keys(localStorage);
      for (const k of lsKeys) {
        if (
          k.startsWith('fotres_cache_') ||
          k.startsWith('fotres_auth_lockout_') ||
          k.startsWith('fotres_agent_contract_')
        ) {
          localStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore storage cleanup errors
    }
    try {
      const ssKeys = Object.keys(sessionStorage);
      for (const k of ssKeys) {
        if (k.startsWith('fotres_')) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      // Ignore sessionStorage cleanup errors
    }
    try {
      if ('caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(names.map((name) => window.caches.delete(name)));
      }
    } catch {
      // Ignore cache cleanup errors
    }
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyMessage =
      'Gen yon ti pwoblèm teknik ki rive pandan chajman paj la. Peze bouton anba a pou rechaje sit la.';
    if (isDynamicImportError(this.state.errorMessage)) {
      friendlyMessage =
        'Koneksyon entènèt la te koupe yon ti moman oswa yon nouvo mizajou fèk fèt sou sit la. Peze bouton anba a pou rechaje paj la pwòp.';
    } else if (isTrafficCongestionError(this.state.errorMessage)) {
      friendlyMessage = HIGH_TRAFFIC_WAITING_MESSAGE;
    } else if (this.state.errorMessage.trim().startsWith('{')) {
      friendlyMessage = formatSubmissionError(
        this.state.errorMessage,
        friendlyMessage
      );
    }

    return (
      <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 text-left space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 text-[#dc2626] flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#0B2241]">
            Fòtres Mikro Kredi — Erè Tanporè
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{friendlyMessage}</p>
          <button
            type="button"
            onClick={() => void this.handleReload()}
            className="w-full h-11 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Rechaje Aplikasyon an</span>
          </button>
        </div>
      </div>
    );
  }
}
