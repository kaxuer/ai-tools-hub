// AI/HUB service worker — network-first for chat assets.
// 导航请求如果被 Worker 跳转，要把跳转交回浏览器。fetch() 默认会跟着走完，地址栏就会留在旧主机上。
const CACHE = 'aihub-v4';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 网页 Linux 需要独立的跨域隔离头和大文件 Range 读取，不走本站缓存。
  if (url.pathname === "/linux" || url.pathname === "/linux/" || url.pathname === "/linux.html" || url.pathname.startsWith("/linux/")) {
    return;
  }
  if (url.pathname === "/agents" || url.pathname.startsWith("/agents/") || url.pathname.startsWith("/js/agents") || url.pathname === "/css/agents.css") {
    return;
  }
  // Always try network first for chat files and HTML
  if (url.pathname.includes('chat.') || url.pathname === '/' || url.pathname.endsWith('.html')) {
    e.respondWith(
      fetch(e.request).then(res => {
        if (e.request.mode === 'navigate' && res.redirected) {
          return Response.redirect(res.url, 301);
        }
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(e.request, copy));
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  // Other assets: cache-first
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
