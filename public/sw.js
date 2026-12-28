// Guarda el juego en el celular para abrirlo sin internet. Abre lo guardado al instante y se actualiza por detrás.
const CAJA = 'moto-v1', ARCHIVOS = ['./', 'manifest.webmanifest', 'icono.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const caja = await caches.open(CAJA);
    const clave = e.request.mode === 'navigate' ? './' : e.request; // el link de invitación (?sala=…) abre la misma página
    const guardado = await caja.match(clave);
    const nuevo = fetch(e.request).then(async (r) => { if (r.ok) await caja.put(clave, r.clone()); return r; });
    if (!guardado) return nuevo;
    e.waitUntil(nuevo.catch(() => {}));
    return guardado;
  })());
});
