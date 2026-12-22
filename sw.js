/* Shala Pravas PWA — Offline-First Service Worker (Complete v2.0.0) */
const CACHE_VERSION = 'shala-pravas-v2.0.0';
const FONT_CACHE = 'shala-pravas-fonts-v1';
const VENDOR_CACHE = 'shala-pravas-vendor-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './app.css',
  './pdf.css',
  './db.js',
  './state.js',
  './i18n.js',
  './utils.js',
  './settings.js',
  './roster.js',
  './trips.js',
  './seating.js',
  './templates-gu.js',
  './pdf-pack.js',
  './id-qr.js',
  './whatsapp.js',
  './accounts.js',
  './cloud.js',
  './icon-192.png',
  './icon-512.png',
  './icon.svg'
];

const VENDOR_ORIGINS = [
  'https://cdn.sheetjs.com',
  'https://cdnjs.cloudflare.com',
  'https://cdn.jsdelivr.net'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION && key !== FONT_CACHE && key !== VENDOR_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && (fresh.ok || fresh.type === 'opaque')) {
            cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (VENDOR_ORIGINS.includes(url.origin)) {
    event.respondWith(
      caches.open(VENDOR_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && (fresh.ok || fresh.type === 'opaque')) {
            cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        })
    );
  }
});
