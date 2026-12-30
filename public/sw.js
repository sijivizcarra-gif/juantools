// Offline: naka-save ang buong app. Ang /api/ at OCR ay laging kailangan ng internet.
const VERSION = 'dev';
const FILES = [];
const CACHE = 'juantools-app-' + VERSION;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('juantools-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/ocr/')) return;
  if (req.mode === 'navigate') {
    // Internet muna para laging bago; kapag walang sagot sa loob ng 4 na segundo, ang naka-save.
    event.respondWith(fetch(req, { signal: AbortSignal.timeout(4000) }).catch(async () => (await caches.match('/', { cacheName: CACHE })) || Response.error()));
    return;
  }
  event.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req)));
});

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
