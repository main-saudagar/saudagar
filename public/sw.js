// Simpan berkas game supaya bisa dibuka tanpa internet. Jaringan didahulukan agar versi baru langsung terpakai.
const CACHE = 'saudagar-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/__lan')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Berkas ber-hash tidak pernah berubah isinya.
    const fixed = /\/assets\/[^/]+-[\w-]{8}\.\w+$/.test(url.pathname);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit && fixed) return hit;
    try {
      const res = await fetch(request);
      if (res.ok) e.waitUntil(cache.put(request, res.clone()));
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
