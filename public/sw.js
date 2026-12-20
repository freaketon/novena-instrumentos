// Guarda la app y los sonidos para que funcione sin conexión después de la primera visita.
const CACHE = 'novena-v1';
const HOME = new URL('./', self.registration.scope).href;
// ignoreVary: los archivos son estáticos y algunos servidores mandan Vary: Origin
const LOOSE = { ignoreVary: true };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // solo los cachés de esta app: el dominio se comparte con otras páginas
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('novena-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate';
  // la página y el manifiesto (nombre, giro de pantalla) se piden primero a la red
  const live = isPage || req.destination === 'manifest';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(req, { ...LOOSE, ignoreSearch: isPage }))
      || (isPage ? await cache.match(HOME, LOOSE) : undefined);
    // solo respuestas completas y propias; una parcial (206) no se puede guardar
    const keep = (res) => (res.status === 200 && res.type === 'basic' ? cache.put(req, res.clone()).catch(() => {}) : null);
    if (live) {
      // Red primero para recibir arreglos, pero con mala señal no se queda esperando: a los
      // 3 s abre la copia guardada. La página nueva se guarda solo si es la que se muestra:
      // guardada a destiempo quedaría junto al código viejo y la app no abriría sin conexión.
      const net = fetch(req);
      if (!hit) { const res = await net; await keep(res); return res; }
      const res = await Promise.race([net.catch(() => null), wait(3000).then(() => null)]);
      if (!res || !res.ok) return hit;
      await keep(res);
      return res;
    }
    const fresh = fetch(req).then(async (res) => { await keep(res); return res; });
    e.waitUntil(fresh.catch(() => {})); // que el guardado termine aunque ya se haya respondido
    return hit || fresh; // lo demás sale del caché y se refresca al fondo
  })());
});

// La página entrega la lista de lo que ya cargó: se guarda lo que falte y se borra
// lo que ya no se usa (versiones viejas del código), para que el caché no crezca.
self.addEventListener('message', (e) => {
  const list = e.data && e.data.cache;
  if (!Array.isArray(list)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = new Set(list.map((u) => new URL(u, HOME).href).filter((u) => new URL(u).origin === location.origin));
    await Promise.allSettled([...urls].map(async (u) => { if (!(await cache.match(u, LOOSE))) await cache.add(u); }));
    for (const req of await cache.keys()) if (!urls.has(req.url)) await cache.delete(req);
  })());
});
