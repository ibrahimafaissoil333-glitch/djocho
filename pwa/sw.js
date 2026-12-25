/* Service worker de Djocho (PWA).
   - La page et les icônes sont gardées sur le téléphone : l'appli s'ouvre même sans réseau.
   - Toujours le réseau d'abord : dès qu'il y a internet, on a la dernière version.
   - Les données (/api/…) ne sont JAMAIS gardées : la liste, les codes et les comptes restent sur le serveur. */
const VERSION = "djocho-v2";
const COQUILLE = ["/", "/logo.webp", "/manifest.webmanifest", "/icones/icone-192.png", "/icones/icone-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Pages (accueil et /e/<lien>) : réseau d'abord, sinon la page gardée.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put("/", copie)); }
      return r;
    }).catch(() => caches.match("/")));
    return;
  }
  // Logo, icônes, manifeste, langues : réseau d'abord, sinon la copie gardée.
  if (COQUILLE.includes(url.pathname) || url.pathname.startsWith("/i18n/")) {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
      return r;
    }).catch(() => caches.match(req)));
  }
});
