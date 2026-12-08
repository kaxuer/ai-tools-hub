// Simple service worker for PWA installability
const CACHE = 'aihub-v1';
const ASSETS = ['/', '/index.html', '/css/style.css', '/css/chat.css', '/js/data.js', '/js/app.js', '/js/chat.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request))
  );
});
