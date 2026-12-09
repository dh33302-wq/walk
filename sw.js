// HB Library 앱 껍데기 저장: 저장본으로 바로 열고, 뒤에서 새 버전을 받음(?v= 로 서버 캐시 우회). 적용은 index.html 의 checkUpd
// HB Library BUILD 109 — 설치 앱과 일반 주소는 같은 최신 화면을 사용한다.
const PREV = self.location.pathname.includes('/preview/');
const C = PREV ? 'hb-preview-v6' : 'hb-shell-v6', BASE = new URL('./', self.location).pathname;
const FILES = ['manifest.webmanifest', 'hbl-192.png?v=107', 'hbl-512.png?v=107', 'hbl-maskable-512.png?v=107', 'favicon-48.png?v=107', 'apple-touch-icon.png?v=107'];
const FRESH = /(manifest\.webmanifest|\.png)$/;
const version = async response => response?.ok
  ? Number((await response.clone().text()).match(/const BUILD=(\d+)/)?.[1]) || 0 : 0;
let shellWrite = Promise.resolve();

async function latestShell(cache, origin) {
  const response = await fetch(new URL(BASE + 'index.html?v=' + Date.now(), origin),
    { cache: 'no-store', signal: AbortSignal.timeout(5000) });
  const build = await version(response);
  const update = shellWrite.catch(() => {}).then(async () => {
    const saved = await cache.match('./');
    const savedBuild = await version(saved);
    if (build && build >= savedBuild) {
      await cache.put('./', response.clone());
      return response;
    }
    return saved || response;
  });
  shellWrite = update;
  return update;
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(cache => Promise.allSettled([
    cache.addAll(FILES), latestShell(cache, location.origin)
  ])));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (PREV ? k.startsWith('hb-preview-') || k.startsWith('eg-preview-') : k.startsWith('eg-shell-') || k.startsWith('hb-shell-')) && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === BASE || u.pathname === BASE + 'index.html') {
    const cache = caches.open(C);
    const net = cache.then(c => latestShell(c, u.origin)).catch(() => null);
    e.waitUntil(net);
    e.respondWith(cache.then(async c => {
      const saved = await c.match('./');
      if (u.searchParams.has('chk')) return (await net) || saved || Response.error();
      const fresh = saved ? await Promise.race([net, new Promise(resolve => setTimeout(resolve, 1200))]) : await net;
      return fresh || saved || Response.error();
    }));
    return;
  }
  if (e.request.cache === 'no-store') return;
  e.respondWith(caches.open(C).then(async c => {
    const key = u.pathname === BASE ? './' : e.request;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(u.pathname + '?v=' + Date.now(), { cache: 'no-store' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return FRESH.test(u.pathname) ? net.then(r => r || hit) : (hit || net);
  }));
});
