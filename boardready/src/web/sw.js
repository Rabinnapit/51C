/* Board Ready service worker (web edition). tools/build.py writes the build id below on every build.
   Pages: the network gets 3 seconds to deliver the whole page, so a good connection always gets the newest build; on a
   slow or stalled one the saved copy opens instead and the new page is saved when it arrives (it opens next time, and
   the app offers the update). Before 1.3.0 the saved copy was used only when fully offline, so on a slow connection the
   installed app waited for the whole 4 MB page again. A first visit has nothing saved and waits.
   Icons and the manifest: cache first. Downloads (the single-file editions and Word packages) are never cached.
   The same rule as B2B Exam Prep's service worker.
   Only this app's own folder is answered from here. Other files on the site are left to the browser: the app voices
   (/51C-voices/, about 94 MB, which core/12-voices.js keeps in its own cache, 'b2b-voices-v1', shared with B2B Exam
   Prep) would otherwise be saved a second time in this worker's cache, and Remove in Settings would not free that copy.
   On activate this worker deletes only its own older caches ('board-ready-' with an older build id); B2B Exam Prep's
   caches and the voices' cache stay. */
var BUILD = '__BUILD_ID__';
var CACHE = 'board-ready-' + BUILD;
var CORE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
var ROOT = new URL('./', self.location).pathname;   // the app's own page: "/51C/boardready/"
// Only this app's own saved copies are ever used. caches.match() looks in every cache of the website, and B2B Exam Prep's
// worker (in charge of this folder until this worker is installed) may have saved an older copy of this page in its own.
function mine(key) { return caches.open(CACHE).then(function (c) { return c.match(key); }); }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('board-ready-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var url = new URL(req.url);
  if (url.pathname.indexOf(ROOT) !== 0) return;                                             // not this app's folder: the voices, B2B Exam Prep
  if (/version\.json$/.test(url.pathname) || /\/downloads\//.test(url.pathname)) return;   // always from the network
  if (/\.(mp4|webm|vtt)$/.test(url.pathname)) return;                                       // the intro video streams in ranges: the browser fetches it itself
  var isPage = req.mode === 'navigate' || /\/$|\.html$/.test(url.pathname);
  if (isPage) {
    // The app is one page whatever follows it in the address (?install=1, index.html): one saved copy, under "./".
    // Other pages (the install sheet) are saved under their own address.
    var key = (url.pathname === ROOT || url.pathname === ROOT + 'index.html') ? './' : req;
    var saved = mine(key).then(function (m) { return m || mine('./'); });
    var fresh = fetch(req).then(function (res) {
      if (!res || !res.ok) return res;
      var copy = res.clone();   // put() settles once the whole page has arrived, so `fresh` means complete, not just begun
      return caches.open(CACHE).then(function (c) { return c.put(key, copy); }).then(function () { return res; }, function () { return res; });
    });
    e.waitUntil(fresh.catch(function () {}));   // a slow page keeps downloading after the saved copy has opened
    e.respondWith(saved.then(function (old) {
      if (!old) return fresh;                   // nothing saved yet (a first visit): wait for the network
      return new Promise(function (resolve) {
        var settled = false;
        function done(r) { if (!settled) { settled = true; resolve(r); } }
        setTimeout(function () { done(old); }, 3000);
        fresh.then(function (res) { done(res && res.ok ? res : old); }, function () { done(old); });
      });
    }));
    return;
  }
  e.respondWith(mine(req).then(function (m) {
    return m || fetch(req).then(function (res) { if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; });
  }));
});
