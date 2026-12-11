// Cache simple : réseau d'abord, cache en secours (permet d'ouvrir l'appli hors connexion)
const C = 'tapis-v10';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'index.html', 'app.js', 'engine.js', '../mqtt.min.js', 'icon.svg', 'spectateur.html', '../qrcode.js', 'sync.js', '../config.js', 'cards.js', '../chat.js']))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
