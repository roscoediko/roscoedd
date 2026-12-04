// Keeps the app itself on the device so the rulebook (saved in IndexedDB by the Rules page) opens with no
// connection to the laptop. Browsers only run this on https:// or localhost; on a plain http:// Wi-Fi address the
// app works as before and players use the ebook to read offline.
const CACHE = "azeroth-shell-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/** The network, but give up after a few seconds: an unreachable laptop shouldn't leave a blank screen. */
const fresh = (req, ms = 4000) => Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Live table data, uploads and the socket always go to the laptop.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/media/") || url.pathname === "/ws") return;
  if (req.mode === "navigate") {
    e.respondWith(fresh(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); }
      return res;
    }).catch(() => caches.match("/")));
    return;
  }
  // Built files have their hash in the name: once cached, they never change.
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});

// A turn alert was tapped: bring the app to the front (or open it).
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => "focus" in c);
    return open ? open.focus() : self.clients.openWindow("/");
  }));
});
