// Lets the app open with no signal. Pages and data: newest first, saved copy if offline. Photos: saved copy first.
const C = "recipes-v1", SHELL = ["./", "style.css?v=1", "app.js?v=1", "recipes.js?v=1", "manifest.webmanifest", "icon-180.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))) });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("recipes-") && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const put = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(req, copy)) } return res };
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !(u.origin === location.origin || /fonts\.g/.test(u.host))) return;
  if (/\/img\/|fonts\.gstatic/.test(u.href)) e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => put(e.request, r))));
  else e.respondWith(fetch(e.request).then(r => put(e.request, r)).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
