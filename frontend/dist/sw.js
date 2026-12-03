// Only these public resources may be stored. Private navigations and the API remain network-only.
const cacheName = 'truckora-offline-maplibre-2'
const publicFiles = new Set(['/marketing/offline.html','/marketing/system.css','/marketing/icon-192.png'])
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...publicFiles])))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names = await caches.keys()
    await Promise.all(names.filter(name=>name.startsWith('truckora-offline-') && name!==cacheName).map(name=>caches.delete(name)))
    await self.clients.claim()
  })())
})
self.addEventListener('message',event=>{
  if(event.data==='activate-update') event.waitUntil(self.skipWaiting())
})
self.addEventListener('fetch',event=>{
  const {request} = event
  const url = new URL(request.url)
  if(request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if(request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async()=>{
      const cache = await caches.open(cacheName)
      return await cache.match('/marketing/offline.html') || Response.error()
    }))
  } else if(publicFiles.has(url.pathname) && !url.search) {
    event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(request) || fetch(request)))
  }
})
