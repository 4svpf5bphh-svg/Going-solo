/* Shows notifications and opens the right band when one is tapped. It doesn't store or intercept anything. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let n = {}; try { n = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(n.title || 'Going Solo', { body: n.body || 'Something has happened on tour.', icon: '/img/icon.png', badge: '/img/icon.png', tag: n.id || 'gs', renotify: true, data: { id: n.id } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const id = /^[a-z]{8}$/.test(e.notification.data?.id || '') ? e.notification.data.id : '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async all => {
    const c = all[0]; if (c) { c.postMessage({ open: id }); try { return await c.focus(); } catch {} }
    return self.clients.openWindow('/' + (id ? '#' + id : ''));
  }));
});
