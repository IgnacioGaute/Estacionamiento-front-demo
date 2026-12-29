/* Cache only this public, versioned offline shell. Never cache authenticated HTML,
   RSC, API responses, receipts, login pages or mutations. */
const CACHE = 'parking-public-offline-v26';
// Las tipografías son copias de src/fonts (las mismas de la app), para que la pantalla local se
// vea igual que el sistema también sin red.
const ASSETS = ['/offline.html', '/offline.css', '/offline.js', '/offline-operations.js', '/offline-workspace.js', '/offline-qr.js', '/offline-vault.js', '/icon-192.png', '/icon-512.png', '/offline-stay-pricing.js', '/offline-pricing.js', '/offline-pricing.types.js', '/offline-errors.js', '/offline-dayjs-module.js', '/offline-utc-module.js', '/offline-timezone-module.js', '/offline-dayjs-vendor.js', '/offline-utc-vendor.js', '/offline-timezone-vendor.js', '/offline-archivo.woff2', '/offline-oswald.woff2', '/offline-mono.woff2'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('parking-public-offline-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  if (ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.pathname)) || fetch(request)));
    return;
  }
  if (request.mode !== 'navigate') return;
  event.respondWith((async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(request, { signal: controller.signal });
      if (response.status < 500) return response;
    } catch { /* Use public fallback; never replay writes. */ }
    finally { clearTimeout(timeout); }
    // La barra de direcciones debe reflejar que el usuario está en modo local.
    return Response.redirect(new URL('/offline.html', self.location.origin), 302);
  })());
});
// Los avisos para la administración (ver src/lib/notificaciones-push.ts): los muestra el celular o la
// computadora aunque el sistema esté cerrado. Lo mismo queda siempre en Avisos.
self.addEventListener('push', event => {
  let aviso = {};
  try { aviso = event.data.json(); } catch { /* sin datos legibles se muestra igual: el navegador lo exige */ }
  const url = new URL(typeof aviso.ruta === 'string' ? aviso.ruta : '/', self.location.origin);
  const destino = url.origin === self.location.origin ? url : new URL('/', self.location.origin);
  if (aviso.playaId) destino.searchParams.set('playa', aviso.playaId);
  event.waitUntil(self.registration.showNotification(aviso.titulo || 'Estacionamiento', {
    body: aviso.cuerpo || 'Tenés un aviso nuevo.', icon: '/icon-192.png', tag: aviso.etiqueta || undefined,
    renotify: !!aviso.etiqueta, data: { url: destino.href },
  }));
});
// Siempre en una ventana propia: llevar a otra pantalla la que está abierta cortaría un cobro a medio hacer.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url || '/'));
});
