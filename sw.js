// 家庭導航 Service Worker：程式本身與地圖圖磚離線快取
const VER = 'v2';
const SHELL = 'shell-' + VER, TILES = 'tiles-' + VER;
const SHELL_FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'cinnamoroll.png',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'];
const TILE_HOSTS = ['tiles.openfreemap.org', 'wmts.nlsc.gov.tw', 'tile.waymarkedtrails.org'];
const TILE_MAX = 1500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![SHELL, TILES].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - TILE_MAX; i++) await cache.delete(keys[i]);
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (TILE_HOSTS.includes(url.hostname)) {            // 地圖圖磚：先用快取，背景更新
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); trim(c); } return r; }).catch(() => hit);
      return hit || net;
    }));
  } else if (url.origin === location.origin || url.hostname === 'unpkg.com') {   // 程式本身：優先網路，失敗用快取
    e.respondWith(fetch(req, url.origin === location.origin ? {cache: 'no-cache'} : {}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req).then(m => m || caches.match('index.html'))));
  }
});
