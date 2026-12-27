// Para sa notifications at pag-install. Walang caching, kaya laging bago ang app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(all => all[0] ? all[0].focus() : self.clients.openWindow('/')));
});
