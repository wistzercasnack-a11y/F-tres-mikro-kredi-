import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const isInsideIframe = (() => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
})();

if ((import.meta.env.DEV || isInsideIframe) && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        if (import.meta.env.DEV ? scriptUrl.includes('dev-sw.js') || scriptUrl.includes('sw.js') : isInsideIframe) {
          void reg.unregister();
        }
      }
    })
    .catch(() => {
      // Ignore service worker cleanup error
    });
} else if (!import.meta.env.DEV && !isInsideIframe) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App shell cached for repeat low-data visits
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
