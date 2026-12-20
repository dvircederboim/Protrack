// Network first for the app's own files, cache as fallback so the app opens offline.
// Firebase traffic (other origins) is never touched: Firestore has its own offline cache.
const CACHE = "protrack-v4";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./manifest.webmanifest"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, req.mode === "navigate" || /\.html$|\/$/.test(new URL(req.url).pathname) ? { cache: "no-cache" } : {})
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("./")))
  );
});
// Rest timer: a push from the ProTrack push service when the rest ends.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "⏱ המנוחה נגמרה!", {
    body: d.body || "", tag: d.tag || "rest", renotify: true, requireInteraction: false,
    vibrate: [250, 100, 250, 100, 400], icon: "./icons/icon-192.png", badge: "./icons/badge-96.png", lang: d.lang === "en" ? "en" : "he", dir: d.lang === "en" ? "ltr" : "rtl",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => "focus" in x);
    return c ? c.focus() : self.clients.openWindow("./");
  }));
});
