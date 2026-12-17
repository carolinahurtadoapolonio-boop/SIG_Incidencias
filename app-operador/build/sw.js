// Service worker del Sistema de Incidencias · SOBSE · Incidencias Urbanas.
// Habilita la instalación como app (Android/iOS) y deja el cascarón disponible sin red.
// Sube este número cuando cambies la estrategia de cacheo para forzar la limpieza de versiones viejas.
const CACHE_VERSION = 'sobse-incidencias-v17-m16';
// Carpeta donde está publicada la app ("/" en local, "/incidencias-acapulco/" en el servidor):
// todas las rutas se resuelven contra ella para no tocar otros sistemas del mismo dominio.
const BASE = new URL('./', self.location).pathname;
const APP_SHELL = [
  BASE,
  `${BASE}manifest.webmanifest`,
  `${BASE}icons/icon-192.png`,
  `${BASE}icons/icon-512.png`,
  `${BASE}icons/apple-touch-icon.png`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Los datos de incidencias siempre deben ir a la red: nunca servir un reporte viejo desde caché.
  if (url.pathname.startsWith(`${BASE}api/`)) return;
  // Consultas de versión del aviso "Actualizar": siempre a la red, sin guardarlas.
  if (url.searchParams.has('iu-check')) return;

  // Navegaciones (recargar la app / abrirla desde el ícono): red primero, con el cascarón como respaldo sin conexión.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(BASE, copy));
          return response;
        })
        .catch(() => caches.match(BASE)),
    );
    return;
  }

  // Estáticos (JS/CSS/fuentes/íconos): caché primero, refrescando en segundo plano.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
