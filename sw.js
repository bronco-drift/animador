/* ===========================================================================
   ES: El service worker. La app es un puñado de archivos estáticos, así que
       alcanza con guardarlos y servirlos desde ahí: entra sin conexión y abre
       instantáneo.

       La estrategia es "servir lo guardado y actualizar por atrás". Para una
       herramienta que se toca seguido es la correcta: nunca esperás a la red,
       y el cambio que subís aparece en la próxima carga.
   =========================================================================== */

const VERSION = 'taller-logo-v3';

const ARCHIVOS = [
  './',
  './index.html',
  './estilo.css',
  './app.js',
  './comun.js',
  './logo.js',
  './animador.js',
  './manifest.json',
  './iconos/icono.svg',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      // `addAll` falla entero si falla uno solo; se guardan de a uno para que un
      // archivo que no está no deje la app sin caché.
      .then(c => Promise.all(ARCHIVOS.map(a => c.add(a).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(e.request).then(guardado => {
      const red = fetch(e.request).then(resp => {
        if (resp && resp.ok) {
          const copia = resp.clone();
          caches.open(VERSION).then(c => c.put(e.request, copia));
        }
        return resp;
      }).catch(() => guardado);

      return guardado || red;
    })
  );
});
