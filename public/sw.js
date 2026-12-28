/* KalasanskritiBazar Service Worker — Versioned App Shell & Safe Runtime Caching */
const CACHE_VERSION = 'ksb-v1';
const SHELL_CACHE = `ksb-shell-${CACHE_VERSION}`;
const RUNTIME_CACHE = `ksb-runtime-${CACHE_VERSION}`;

const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const NEVER_CACHE_PATH_PREFIXES = [
  '/api/',
  '/__/',
  '/sw.js',
];

const NEVER_CACHE_HOSTS = [
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firestore.googleapis.com',
  'firebasestorage.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'accounts.google.com',
  'apis.google.com',
  'api.deepseek.com',
];

function shouldBypassCache(request, url) {
  // Never cache non-GET / mutating requests (POST, PUT, PATCH, DELETE)
  if (request.method !== 'GET') return true;
  // Never cache requests carrying auth tokens or event-stream negotiation
  if (request.headers.get('authorization')) return true;
  if (request.headers.get('accept')?.includes('text/event-stream')) return true;
  // Skip chrome-extension / non-http(s) URLs
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  // Never cache sensitive or live API hosts
  if (NEVER_CACHE_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) {
    return true;
  }
  // Never cache backend APIs, /api/chat, Firebase Auth helper routes, or sw.js itself
  if (url.origin === self.location.origin) {
    if (NEVER_CACHE_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
      return true;
    }
    if (url.searchParams.has('token') || url.searchParams.has('auth') || url.searchParams.has('key')) {
      return true;
    }
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          APP_SHELL_ASSETS.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' })).catch(() => undefined),
          ),
        ),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypassCache(request, url)) {
    return;
  }

  // SPA navigation requests: network-first with cached shell -> offline.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('/index.html');
          if (cachedIndex) return cachedIndex;
          const offlinePage = await caches.match('/offline.html');
          return (
            offlinePage ||
            new Response('Offline — please reconnect and reload.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }),
    );
    return;
  }

  // Google Fonts: cache-first for fast repeatable startup
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok || response.type === 'opaque') {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Same-origin static assets (hashed JS/CSS/images/icons): stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      }),
    );
  }
});
