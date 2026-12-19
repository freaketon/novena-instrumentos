// Guarda la app y los sonidos para que funcione sin conexión después de la primera visita.
const CACHE = 'novena-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // solo los cachés de esta app: el dominio se comparte con otras páginas
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('novena-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // ignoreVary: los archivos son estáticos y algunos servidores mandan Vary: Origin
    const hit = await cache.match(req, { ignoreSearch: isPage, ignoreVary: true });
    const fresh = fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    // la página siempre intenta la red primero; lo demás sale del caché
    if (isPage) return fresh.catch(() => hit);
    if (hit) { fresh.catch(() => {}); return hit; }
    return fresh;
  })());
});

// la página entrega la lista de lo que ya cargó para guardarlo todo de una vez
self.addEventListener('message', (e) => {
  const urls = e.data && e.data.cache;
  if (!Array.isArray(urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(urls
      .filter((u) => new URL(u, location.href).origin === location.origin)
      .map(async (u) => { if (!(await cache.match(u, { ignoreVary: true }))) await cache.add(u); }));
  })());
});
