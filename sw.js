/* LEVEL UP service worker — offline app shell for the GitHub Pages build.
   Shell (index.html): NETWORK-FIRST with a 3 s timeout, cache fallback → a new deploy shows on the next open, and the app still opens offline at the gym.
   Fonts: stale-while-revalidate. api.github.com is never cached (sync must always hit the network).
   VERSION is stamped by tools/build.py from the build hash, so every deploy replaces the old cache. */
const VERSION = 'levelup-22b4107dab';
const SHELL = ['./', './index.html', './manifest.json', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isShell = req.mode === 'navigate' || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname));
  const isStatic = url.origin === location.origin && /\/(manifest\.json|icon\.png)$/.test(url.pathname);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (isShell || isStatic) {
    const key = isShell ? './index.html' : req;
    const net = fetch(req, { cache: 'no-cache' }).then(res => { if (res && res.ok) return caches.open(VERSION).then(c => c.put(key, res.clone())).then(() => res); return res; });
    e.waitUntil(net.catch(() => {}));   // even if we answer from cache after the timeout, the new build still lands in the cache for next open
    e.respondWith((async () => {
      try {
        const res = await timeout(net, 3000);
        if (res && res.ok) return res;
        const hit = await caches.match(key, { ignoreSearch: true }); return hit || res;
      } catch (err) {
        const hit = await caches.match(key, { ignoreSearch: true });
        return hit || net;
      }
    })());
    return;
  }
  if (isFont) {
    e.respondWith(caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req);
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
