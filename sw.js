const CACHE_NAME = 'disney-2027-v10';
const CORE_ASSETS = [
  './2027-disney-adventure-cruise.html',
  './image/favicon-2027-disney-adventure.png',
  'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js',
  'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept Firebase database/auth APIs, live FX API, or live Weather API
  if (
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebaseio.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('open.er-api.com') ||
    url.hostname.includes('open-meteo.com')
  ) {
    return;
  }

  // Network-first for HTML navigation so online users always get latest updates,
  // falling back cleanly to cached HTML when offline at sea.
  if (req.mode === 'navigate' || url.pathname.endsWith('/2027-disney-adventure-cruise.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./2027-disney-adventure-cruise.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./2027-disney-adventure-cruise.html'))
    );
    return;
  }

  // Cache-first + background refresh for Firebase SDK ESM chunks, hotel photos & local assets
  if (
    (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) ||
    url.hostname === 'wwhotels.eme-devops.com' ||
    (url.origin === self.location.origin && url.pathname.includes('/image/'))
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const netFetch = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});
