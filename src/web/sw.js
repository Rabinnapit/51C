/* B2B Exam Prep service worker (web edition). tools/build.py writes the build id below on every build.
   Pages: the network gets 3 seconds to deliver the whole page, so a good connection always gets the newest guide; on a
   slow or stalled one the saved copy opens instead and the new page is saved when it arrives (it opens next time, and
   the app offers the update). Before 0.35.3 a saved copy was used only when fully offline: on a 1 Mbps connection the
   installed app took 36 s to open, and on a stalled one it never did. A first visit has nothing saved and waits.
   Icons and the manifest: cache first.
   Board Ready (the boardready/ folder of this site) is its own app with its own worker. Until that worker is installed,
   which is every reader's first visit there, this worker is the one in charge of Board Ready's pages, so it leaves
   them alone: answering for them opened this guide's saved page at Board Ready's address after 3 slow seconds.
   Battle Staff Prep (the battlestaff/ folder) is the same case, and its study content must always be the newest.
   Only this guide's own folder is answered at all. The app voices live beside it on the same site (/51C-voices/, about
   93 MB for the engine and one voice) and core/12-voices.js keeps them in their own cache, 'b2b-voices-v1'; before
   0.35.6 this worker also saved every voice file it saw into the guide's cache, so each download was stored twice. */
var BUILD = '__BUILD_ID__';
var CACHE = 'b2b-guide-' + BUILD;
var ROOT = new URL('./', self.location).pathname;                     // "/51C/" on the website
var OTHER_APP = new URL('./boardready/', self.location).pathname;   // "/51C/boardready/" on the website
var STAFF_APP = new URL('./battlestaff/', self.location).pathname; // "/51C/battlestaff/" on the website
var CORE = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('b2b-guide-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var url = new URL(req.url);
  if (url.pathname.indexOf(ROOT) !== 0) return;                          // not this guide's folder: the app voices
  if (url.pathname.indexOf(OTHER_APP) === 0) return;                     // Board Ready's own pages and files: not this worker's
  if (url.pathname.indexOf(STAFF_APP) === 0) return;                     // Battle Staff Prep's: not this worker's either
  if (url.pathname === ROOT + 'ask-ai.html') return;                      // Board Ready's "Ask an AI" hand-off: always the network, never this guide's saved page
  if (/version\.json$/.test(url.pathname)) return;                       // always from the network
  if (/\.(mp4|webm|vtt)$/.test(url.pathname)) return;                     // the intro video streams in ranges: the browser fetches it itself
  var isPage = req.mode === 'navigate' || /\/$|\.html$/.test(url.pathname);
  if (isPage) {
    var saved = caches.match(req).then(function (m) { return m || caches.match('./'); });
    var fresh = fetch(req).then(function (res) {
      if (!res || !res.ok) return res;
      var copy = res.clone();   // put() settles once the whole page has arrived, so `fresh` means complete, not just begun
      return caches.open(CACHE).then(function (c) { return c.put(req, copy); }).then(function () { return res; }, function () { return res; });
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
  e.respondWith(caches.match(req).then(function (m) {
    return m || fetch(req).then(function (res) { if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return res; });
  }));
});
