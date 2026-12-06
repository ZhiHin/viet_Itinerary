// Offline support: keeps the page, Firebase code, fonts and photos on the phone.
// Trip data itself is cached and synced by Firestore's own offline storage.
const V = "vn26-v1";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(["./", "./index.html"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (key, res) => { if (res && (res.ok || res.type === "opaque")) { const cp = res.clone(); caches.open(V).then(c => c.put(key, cp)); } return res; };
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  // Never cache live data or sign-in traffic.
  if (/firestore\.googleapis\.com|identitytoolkit|securetoken|firebaseapp\.com|er-api\.com|wikipedia\.org\/w\/api/.test(u.href)) return;
  if (r.mode === "navigate") {
    // Newest page when online (gives up after 4 s on bad signal), saved copy when offline.
    const net = fetch(r).then(res => put("./index.html", res));
    const slow = new Promise(ok => setTimeout(ok, 4000)).then(() => caches.match("./index.html"));
    e.respondWith(Promise.race([net.catch(() => caches.match("./index.html")), slow.then(c => c || net)]).then(res => res || net));
    return;
  }
  const keep = u.origin === location.origin || /(^|\.)gstatic\.com$|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|images\.unsplash\.com|upload\.wikimedia\.org/.test(u.host);
  if (!keep) return;
  // Saved copy first (fast, works offline), refreshed in the background.
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => put(r, res)).catch(() => hit);
    return hit || net;
  }));
});
