/* Fase 8 (14/12/2026): o Studio de produção mudou para o TakeOne.
   Este guarda-esqueleto só se desfaz: apaga as cópias velhas do Studio,
   sai do ar e recarrega as abas para mostrarem o aviso de mudança.
   O Ritmo (ritmo/) tem o guarda-esqueleto dele e não é tocado. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k.startsWith('studio-esqueleto:')).map((k) => caches.delete(k)));
    await self.registration.unregister();
    const abas = await self.clients.matchAll({ type: 'window' });
    for (const a of abas) {
      if (!new URL(a.url).pathname.includes('/ritmo/')) a.navigate(a.url);
    }
  })());
});
