// Para sa notifications at pag-install. Walang caching, kaya laging bago ang app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(all => all[0] ? all[0].focus() : self.clients.openWindow('/')));
});

// Reminders sent by the server carry no text; the names are read from this device.
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const saved = await caches.open('juantools-push').then(c => c.match('/push-data')).then(r => r && r.json()).catch(() => null);
    const now = Date.now();
    const due = (saved || []).filter(r => r.at <= now + 90000 && r.at > now - 1800000);
    const list = due.length ? due : [{ title: 'JuanTools reminder', body: 'You have a deadline coming up.', at: now }];
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Nasa app na ang user: walang notification. Tunog lang para sa deadline.
    if (open.some(c => c.visibilityState === 'visible')) {
      if (list.some(r => r.title !== 'JuanTools')) open.forEach(c => c.postMessage({ type: 'juantools-reminder' }));
      return;
    }
    await Promise.all(list.map(r => self.registration.showNotification(r.title, { body: r.body, icon: '/icon-192.png', badge: '/badge-96.png', actions: [{ action: 'open', title: 'Open' }], tag: r.title + r.at, renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 300] })));
    open.forEach(c => c.postMessage({ type: 'juantools-reminder' }));
  })());
});
