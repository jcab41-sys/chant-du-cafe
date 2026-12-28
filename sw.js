// Service worker : l'appli marche hors connexion, la carte est toujours rechargée en priorité depuis le réseau
const VERSION = 'cdc-v20';
const COQUILLE = ['./', 'index.html', 'commun.js', 'saisons.js', 'firebase-config.js', 'style.css', 'manifest.webmanifest',
  'lib/jsQR.js', 'lib/qrcode.js', 'img/grains.jpg', 'img/sachet.png', 'img/icon-192.png', 'img/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Réseau d'abord (carte et pages à jour), cache si pas de connexion
  e.respondWith(
    fetch(e.request, {cache: 'no-store'}).then(r => {
      if (r.ok) { const copie = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copie)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('index.html')))
  );
});
