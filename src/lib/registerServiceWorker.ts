/**
 * Registers /sw.js strictly in production builds after window load.
 * Emits a `ksb:sw-update` custom event when a new service worker is waiting
 * so the UI can show a non-intrusive update banner with a reload action.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        const notifyUpdate = (reg: ServiceWorkerRegistration) => {
          window.dispatchEvent(
            new CustomEvent<ServiceWorkerRegistration>('ksb:sw-update', { detail: reg }),
          );
        };

        // Already waiting from an earlier visit
        if (registration.waiting && navigator.serviceWorker.controller) {
          notifyUpdate(registration);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdate(registration);
            }
          });
        });
      })
      .catch(() => {
        // Silent failure: SW registration must never break core browsing/ordering
      });
  });
}
