import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function PWAStatusBanner() {
  const { lang } = useLanguage();
  const isOnline = useOnlineStatus();
  const [waitingReg, setWaitingReg] = useState<ServiceWorkerRegistration | null>(null);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const custom = event as CustomEvent<ServiceWorkerRegistration>;
      if (custom.detail) {
        setWaitingReg(custom.detail);
      }
    };

    let refreshing = false;
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    window.addEventListener('ksb:sw-update', handleUpdate);
    navigator.serviceWorker?.addEventListener('controllerchange', handleControllerChange);

    return () => {
      window.removeEventListener('ksb:sw-update', handleUpdate);
      navigator.serviceWorker?.removeEventListener('controllerchange', handleControllerChange);
    };
  }, []);

  const handleReload = () => {
    setReloading(true);
    if (waitingReg?.waiting) {
      waitingReg.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  return (
    <>
      {waitingReg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-md z-[60] bg-[#1E2852] text-[#FAF7F1] border border-[#E09F24]/50 rounded-sm px-4 py-3 shadow-lg flex items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm leading-snug">
            {lang === 'hi'
              ? 'नया संस्करण उपलब्ध है। ताज़ा करने के लिए रीलोड करें।'
              : 'A new version of KalasanskritiBazar is ready.'}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={reloading}
              onClick={handleReload}
              className="min-h-[36px] px-3 bg-[#E09F24] hover:bg-[#c98e1e] text-[#1F1B18] text-xs font-semibold rounded-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reloading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{lang === 'hi' ? 'रीलोड' : 'Reload'}</span>
            </button>
            <button
              type="button"
              onClick={() => setWaitingReg(null)}
              aria-label={lang === 'hi' ? 'बंद करें' : 'Dismiss'}
              className="min-h-[36px] min-w-[32px] inline-flex items-center justify-center text-[#FAF7F1]/75 hover:text-[#FAF7F1] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[65] bg-[#9E4B32] text-[#FAF7F1] border border-[#FAF7F1]/25 rounded-sm px-3.5 py-2 shadow-md flex items-center gap-2 text-xs font-medium whitespace-nowrap"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {lang === 'hi'
              ? 'ऑफ़लाइन मोड — सहेजा गया शेल दिख रहा है'
              : 'Offline mode — showing cached shell'}
          </span>
        </div>
      )}
    </>
  );
}
