// Offline copy of the whole site. A new version installs in the background and waits until the reader taps Reload.
// VERSION and FILES are written by tools/stamp.mjs before each release.
const VERSION = '3abf8b5f08', FILES = ["index.html","styles.css","app.js","gate.js","matcher.js","words.js","chronicle.js","map.js","store.js","find.js","sync.js","manifest.webmanifest","data/world.json","data/facts.json","data/threads.json","data/keys.json","icons/icon.svg","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png"];
const CACHE = 'cosmere-map-' + VERSION, SCOPE = self.registration.scope, home = new URL('index.html', SCOPE).href;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(async f => { const u = new URL(f, SCOPE).href, r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw new Error('missing file'); await c.put(u, r); })))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cosmere-map-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(SCOPE)) return;
  const u = new URL(e.request.url); u.search = ''; u.hash = '';
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? home : u.href)).then(hit => hit || fetch(e.request)));
});
