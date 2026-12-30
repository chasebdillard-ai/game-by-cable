// WrestleWorld 2027 — PRE-LAUNCH service worker for /wrestleworld/ (the landing page). Written by tools/build.mjs only
// while the game is not public. It never caches game files: it deletes the caches an earlier public build of the game
// left behind (ww27-*, wwg:/wrestleworld/:*), takes over open tabs and reloads them onto the landing page.
// Network first for everything; only the landing page's own files are kept for offline. At launch the build replaces
// this file with the game's service worker at the same address, so installed Home Screen icons switch to the game.
const CACHE = 'wwl:/wrestleworld/:2'; // 2 = accounts + DLC store on the landing page (2026-12-30)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => { e.waitUntil((async () => {
  const ks = await caches.keys(); let hadGame = false;
  for (const k of ks) if (/^ww27-/.test(k) || k.startsWith('wwg:/wrestleworld/:') || (k.startsWith('wwl:/wrestleworld/:') && k !== CACHE)) { if (!k.startsWith('wwl:')) hadGame = true; await caches.delete(k); }
  await self.clients.claim();
  if (hadGame) for (const c of await self.clients.matchAll({ type: 'window' })) { try { c.navigate(c.url); } catch (err) {} }
})()); });
self.addEventListener('fetch', e => { const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/wrestleworld/')) return;
  const keep = e.request.mode === 'navigate' || /\/wrestleworld\/(landing\.(css|js)|account\.js|acct\/|assets\/|shots\/|promos\/)/.test(u.pathname);
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-store' } : undefined).then(r => { if (keep && r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { cacheName: CACHE, ignoreSearch: true }).then(h => h || caches.match('/wrestleworld/', { cacheName: CACHE }))));
});
