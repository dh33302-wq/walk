// HB Library 앱 껍데기 저장: 저장본으로 바로 열고, 뒤에서 새 버전을 받음(?v= 로 서버 캐시 우회). 적용은 index.html 의 checkUpd
// HB Library BUILD 42 — 이름·아이콘은 항상 새로 받음(옛 이글 캐시 정리)
const PREV = self.location.pathname.includes('/preview/');
const C = PREV ? 'hb-preview-v3' : 'hb-shell-v3', BASE = new URL('./', self.location).pathname;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'hbl-192.png', 'hbl-512.png', 'hbl-maskable-512.png'];
const FRESH = /(manifest\.webmanifest|\.png)$/;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil((PREV ? Promise.resolve() : caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('eg-shell-') || k.startsWith('eg-preview-') || k.startsWith('hb-shell-')) && k !== C).map(k => caches.delete(k))))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(C).then(async c => {
    const key = u.pathname === BASE ? './' : e.request;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(u.pathname + '?v=' + Date.now(), { cache: 'no-store' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return FRESH.test(u.pathname) ? net.then(r => r || hit) : (hit || net);
  }));
});
