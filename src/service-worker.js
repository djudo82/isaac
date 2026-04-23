const CACHE_NAME = 'isaac-v1';
const ASSETS = [
  '/',                     // Root
  '/global.json',          // Cached region data
  '/icons/icon-192.png',   // PWA icon
  '/icons/icon-512.png',   // Optional larger icon
  '/favicon.ico'           // Browser tab icon
];

// Cache assets on install
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting(); // Activate worker immediately
});

// Serve cached assets on fetch
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then(res => res || fetch(event.request))
    );
  }
});

// Optional: clean up old caches (future-proof)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys
        .filter(key => key !== CACHE_NAME)
        .map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});