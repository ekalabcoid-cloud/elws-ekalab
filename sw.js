/* sw.js — hanya aset statis. Data dari Apps Script tidak pernah disimpan di sini. Naikkan VERSI setiap rilis. */
var VERSI = 'elws-2.2.1', ASET = ['./', 'index.html', 'css/style.css?v=2.2.1', 'font/inter.woff2', 'ikon/logo.svg', 'ikon/logo-nama.png', 'ikon/ikon-192.png'].concat(['ikon', 'logika-rumus', 'inti', 'ui', 'ekspor', 'app', 'halaman', 'formulir'].map(function (f) { return 'js/' + f + '.js?v=2.2.1'; }));
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('elws-') === 0 && x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var jaringanDulu = e.request.mode === 'navigate' || /config\.js/.test(u.pathname);
  var ambil = function () { return fetch(e.request).then(function (r) { if (r.ok) { var s = r.clone(); caches.open(VERSI).then(function (c) { c.put(e.request, s); }); } return r; }); };
  e.respondWith(jaringanDulu ? ambil().catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('./'); }); }) : caches.match(e.request).then(function (r) { if (r) { e.waitUntil(ambil().catch(function () { })); return r; } return ambil(); }));
});
