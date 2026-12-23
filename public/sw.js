// Solo recursos públicos. Las páginas privadas siempre requieren una sesión válida.
const CACHE = "almacen-assets-v2";
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("almacen-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request, { cache: "no-store" }).catch(() => offlinePage()));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

function offlinePage() {
  return new Response(
    `<!doctype html>
<html lang="es-AR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sin internet · Almacén</title>
    <style>
      body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: #f7f2e7; color: #17130d; font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif; padding: 24px; }
      main { max-width: 26rem; text-align: center; }
      h1 { font-size: 2rem; margin: 0 0 8px; }
      p { font-size: 1.05rem; font-weight: 600; color: #4b4438; margin: 0 0 24px; }
      a { display: block; background: #17130d; color: #f7f2e7; text-decoration: none; font-weight: 900; font-size: 1.4rem; padding: 20px; border-radius: 14px; border: 2px solid #17130d; }
    </style>
  </head>
  <body>
    <main>
      <h1>Sin internet</h1>
      <p>Necesitás conexión para validar tu sesión. Las ventas pendientes siguen guardadas en este equipo.</p>
      <a href="/">REINTENTAR</a>
    </main>
  </body>
</html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
