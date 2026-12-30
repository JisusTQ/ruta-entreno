// Copia de la app en el teléfono, para que abra sin señal. Primero intenta la versión nueva.
const CAJA = 'ruta-v2';
const PIEZAS = ['./', 'index.html', 'config.js', 'css/app.css', 'js/app.js', 'js/ui.js', 'js/ella.js', 'js/entrenador.js', 'js/progreso.js', 'js/perfil.js', 'js/motor.js', 'js/catalogo.js', 'js/datos.js', 'js/demo.js', 'js/vendor/preact.js', 'js/vendor/firebase.js', 'fuentes/anybody.woff2', 'fuentes/onest.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAJA).then((c) => c.addAll(PIEZAS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('ruta-') && x !== CAJA).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(CAJA).then((x) => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});
