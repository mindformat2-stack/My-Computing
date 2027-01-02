const CACHE_NAME = 'mycomputing-shell-v11';
const FONT_CACHE_NAME = 'mycomputing-fonts-v1';

// Match Vite content-hashed immutable bundles such as /assets/index-Ab12Cd34.js or .css
const HASHED_BUNDLE_RE = /^\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(js|css|woff2?)$/i;
const PRECACHE_URLS = [
  '/',
  '/offline.html',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept or cache live API / SSE endpoints
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;

  // 1. Stale-While-Revalidate for Google Fonts stylesheets & font files
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && res.ok) {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // 2. Cache-first strictly for immutable Vite content-hashed bundles
  if (HASHED_BUNDLE_RE.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // 3. Stale-While-Revalidate for static images, crests, icons, and curriculum scenes
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/') ||
    url.pathname.startsWith('/pwa-') ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/offline.html'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((res) => {
              if (res.ok) {
                cache.put(req, res.clone()).then(() => {
                  // Bound cache growth to the newest 160 entries
                  cache.keys().then((keys) => {
                    if (keys.length > 160) {
                      keys.slice(0, keys.length - 160).forEach((k) => {
                        if (!PRECACHE_URLS.includes(new URL(k.url).pathname)) {
                          cache.delete(k).catch(() => {});
                        }
                      });
                    }
                  }).catch(() => {});
                }).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkPromise;
        })
      )
    );
    return;
  }

  // 4. Network-first with fresh shell update + cached shell or /offline.html fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match('/').then((shell) => shell || caches.match('/offline.html'))
        )
    );
  }
});
