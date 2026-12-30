// Copia de la app en el teléfono: abre rápido y sin señal.
// Al publicar un cambio hay que subir el número de CAJA. Así entra la versión nueva completa, sin mezclar archivos.
const CAJA = 'ruta-v4';
const PIEZAS = ['./', 'index.html', 'config.js', 'css/app.css', 'js/app.js', 'js/ui.js', 'js/ella.js', 'js/entrenador.js', 'js/progreso.js', 'js/perfil.js', 'js/motor.js', 'js/catalogo.js', 'js/datos.js', 'js/demo.js', 'js/vendor/preact.js', 'js/vendor/firebase.js', 'fuentes/anybody.woff2', 'fuentes/onest.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAJA)
  .then((c) => c.addAll(PIEZAS.map((p) => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((k) => Promise.all(k.filter((x) => x.startsWith('ruta-') && x !== CAJA).map((x) => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CAJA).then(async (c) => {
    const guardada = e.request.mode === 'navigate' ? await c.match('index.html') : await c.match(e.request, { ignoreSearch: true });
    return guardada || fetch(e.request);
  }));
});
