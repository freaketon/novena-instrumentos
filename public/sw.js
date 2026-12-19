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
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(req, { ...LOOSE, ignoreSearch: isPage }))
      || (isPage ? await cache.match(HOME, LOOSE) : undefined);
    const fresh = fetch(req).then(async (res) => {
      // solo respuestas completas y propias; una parcial (206) no se puede guardar
      if (res.status === 200 && res.type === 'basic') await cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    e.waitUntil(fresh.catch(() => {})); // que el guardado termine aunque ya se haya respondido
    if (isPage) {
      // la página intenta la red primero para recibir arreglos, pero con mala señal
      // no se queda esperando: a los 3 s abre la copia guardada
      if (!hit) return fresh;
      return Promise.race([fresh.catch(() => hit), wait(3000).then(() => hit)]);
    }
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
