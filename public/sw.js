// Keep authenticated responses, link URLs and documents out of Cache Storage.
const cacheName = 'alvim-static-1'
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(['/offline.html', '/icon-192.png']))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin) return
  if (r.mode === 'navigate') {
    event.respondWith(fetch(r).catch(() => caches.match('/offline.html')))
  } else if (
    !u.search &&
    /^\/assets\/[\w.-]+\.(woff2|css|js)$/.test(u.pathname)
  ) {
    event.respondWith(
      caches.open(cacheName).then(async (c) => {
        const found = await c.match(r)
        if (found) return found
        const response = await fetch(r)
        if (response.ok && !response.redirected)
          await c.put(r, response.clone())
        return response
      }),
    )
  }
})
