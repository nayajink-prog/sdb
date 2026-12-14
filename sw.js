// 삼도네 가계부 서비스워커 Rev1.5 — 앱 파일만 저장 (가계부 자료는 저장하지 않음)
const CACHE = 'sdb-Rev1.5';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/parse.js', 'js/demo.js', 'js/sync.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 앱 파일: 네트워크 먼저(새 버전 바로 반영), 안 되면 저장본. vendor는 저장본 먼저.
  const vendor = u.pathname.includes('/vendor/');
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (vendor) { const hit = await c.match(e.request); if (hit) return hit; }
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return (await c.match(e.request)) || (await c.match('index.html')); }
  })());
});
