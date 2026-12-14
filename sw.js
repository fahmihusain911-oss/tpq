/* Service worker Na Bi Sa: menyimpan halaman dan pustaka Firebase agar aplikasi bisa dibuka tanpa internet.
   Data (santri, presensi, dll) diurus Firestore sendiri (cache offline di HP). Permintaan Firestore/Auth tidak disentuh. */
const V = "nabisa-v13";
const PRE = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "favicon.png", "apple-touch-icon.png", "icon-maskable-512.png"];
const EXT = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js",
  "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Nunito:wght@400;500;600;700&display=swap"
];
const CACHEABLE_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all([
      ...PRE.map(u => c.add(u).catch(() => {})),
      ...EXT.map(u => fetch(u, { mode: "no-cors" }).then(r => c.put(u, r)).catch(() => {}))
    ]);
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);

  // Halaman utama: ambil dari internet kalau bisa (supaya update langsung masuk), kalau tidak pakai salinan di HP
  if (r.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const res = await Promise.race([fetch(r), new Promise((_, j) => setTimeout(j, 5000))]);
        if (res && res.ok) c.put("index.html", res.clone());
        return res;
      } catch (_) {
        return (await c.match("index.html")) || (await c.match("./")) || Response.error();
      }
    })());
    return;
  }

  // File lain di situs yang sama
  if (u.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const res = await fetch(r);
        if (res && res.ok) c.put(r, res.clone());
        return res;
      } catch (_) {
        return (await c.match(r, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  // Pustaka Firebase dan font: simpan, pakai salinan kalau ada
  if (CACHEABLE_HOSTS.includes(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const m = await c.match(r);
      if (m) return m;
      const res = await fetch(r);
      c.put(r, res.clone());
      return res;
    })());
  }
});
