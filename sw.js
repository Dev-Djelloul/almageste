/* Service worker d'Almageste : l'application s'ouvre hors ligne.
   - Coquille de l'appli (pages, scripts, styles, textures, icônes) : mise en cache à l'installation.
   - Fichiers du site : réponse immédiate depuis le cache, mise à jour en arrière-plan.
   - Polices et bibliothèques de CDN (Three.js, CesiumJS) : mêmes règles, après un premier chargement.
   - Données vivantes (/api/, éphémérides, imagerie NASA, TLE) : jamais mises en cache ici. */
const VERSION = "almageste-v2";
const SHELL = [
  "./", "index.html", "atelier.html", "tetrabible.html", "css/tetrabible.css", "css/site.css", "manifest.webmanifest", "favicon.ico",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon.svg", "icons/apple-touch-icon.png",
  "textures/2k_stars_milky_way.jpg", "textures/2k_sun.jpg", "textures/2k_earth_daymap.jpg"
];
const CDN = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => Promise.all(SHELL.map(url => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const fresh = fetch(request).then(response => {
    if (response && (response.ok || response.type === "opaque")) cache.put(request, response.clone()).catch(() => {});
    return response;
  }).catch(() => null);
  return cached || (await fresh) || Response.error();
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) return; // données vivantes : directement le réseau
    if (request.mode === "navigate") { // page : le réseau d'abord, le cache si hors ligne
      event.respondWith(
        fetch(request).then(response => {
          const copy = response.clone();
          caches.open(VERSION).then(c => c.put(request, copy)).catch(() => {});
          return response;
        }).catch(() => caches.match(request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
      );
      return;
    }
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (CDN.includes(url.hostname)) event.respondWith(staleWhileRevalidate(request));
});
