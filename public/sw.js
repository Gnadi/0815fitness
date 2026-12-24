// Räumt den Service Worker des früheren Mockups in diesem Repo weg. Ohne diese Datei würde er auf derselben Adresse
// weiter die alte Seite aus dem Offline-Speicher zeigen. Kann weg, sobald taksi einen eigenen Service Worker hat.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (ereignis) => {
  ereignis.waitUntil((async () => {
    for (const name of await caches.keys()) await caches.delete(name)
    await self.registration.unregister()
    for (const fenster of await self.clients.matchAll({ type: 'window' })) await fenster.navigate(fenster.url)
  })())
})
