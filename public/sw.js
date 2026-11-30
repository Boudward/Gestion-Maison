// Service worker minimal : permet l'installation et garde l'appli disponible si le réseau coupe.
// Les données (Supabase) passent toujours par le réseau.
const CACHE = 'maison-v1.12.1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Réseau d'abord, cache en secours
  event.respondWith(
    fetch(event.request)
      .then((rep) => {
        const copie = rep.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copie));
        return rep;
      })
      .catch(() => caches.match(event.request).then((r) => r ?? caches.match('./'))),
  );
});
