/* Battle Staff Prep service worker (the website only).
   The network always goes first, so an edit on GitHub shows the next time the page opens. The saved copy answers when
   there is no connection, or when a file takes longer than 3 seconds; the fresh one is still saved for next time. One
   slow file means the rest of that page comes from the saved copy at once, so a stalled connection costs 3 seconds, not 12.
   Nothing here needs a version number: every online visit refreshes the saved copy. If you add a file to the site that
   must work offline from the first visit, add it to FILES (tests/unit.mjs checks the list). */
const CACHE = 'bsprep-site-1', ROOT = new URL('./', self.location).pathname;
const FILES = ['./', 'manifest.webmanifest', 'css/app.css', 'vendor/milsymbol.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  ...['400', '600', '700', '800'].map(w => `fonts/public-sans-${w}.woff2`),
  ...['main', 'ui', 'data', 'state', 'plan', 'ai', 'practice', 'tasks', 'labs', 'views', 'more', 'course', 'install'].map(f => `js/${f}.js`),
  ...['lessons', 'questions', 'cards', 'written', 'drills', 'graphics', 'models', 'units', 'overlays', 'library'].map(f => `data/${f}.json`)];

// slow: answer from the saved copy at once, and refresh it behind the page. dead: the network just failed, so leave it alone for
// 10 seconds. Safari can break a page that is being served from the saved copy while other requests are failing behind it.
let slow = 0, dead = 0;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bsprep-site-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(ROOT)) return;
  const key = q.mode === 'navigate' ? ROOT : u.pathname;
  const get = () => {
    const f = fetch(u.href, { cache: 'no-cache' }).then(r => {
      if (!r.ok) return r;
      const copy = r.clone(); return caches.open(CACHE).then(c => c.put(key, copy)).then(() => r, () => r);
    }, x => { dead = Date.now() + 10000; throw x; });
    e.waitUntil(f.catch(() => {})); return f;
  };
  e.respondWith(caches.match(key).then(old => {
    if (!old) return get();
    if (navigator.onLine === false || Date.now() < dead) return old;
    const fresh = get();
    if (Date.now() < slow) return old;
    return new Promise(ok => {
      const t = setTimeout(() => { slow = Date.now() + 20000; ok(old); }, 3000);
      fresh.then(r => { clearTimeout(t); ok(r.ok ? r : old); }, () => { clearTimeout(t); ok(old); });
    });
  }));
});
