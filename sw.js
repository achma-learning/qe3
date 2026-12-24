// Offline support: network first (a deploy is visible at once), cache as fallback.
// The origin is shared with other sites (qe…): only ever touch caches named « qe3- ».
const CACHE = 'qe3-v1';
const SHELL = ['./', 'index.html', 'icon.svg', 'manifest.webmanifest', 'assets/style.css', 'assets/store.js', 'assets/viewer.js', 'assets/pages.js', 'assets/app.js', 'data/baked/index.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('qe3-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\.(pdf|pack)$/.test(url.pathname)) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ||
    (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
