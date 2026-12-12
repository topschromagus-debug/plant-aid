// Loaded by the PlantAid service worker (see vite.config.js > workbox.importScripts).
//
// 1. push:  server-sent Web Push (FCM). Shows an OS notification, unless a
//           PlantAid window is open and visible: then the page is told instead
//           (so the user sees one in-app message, not a duplicate OS banner).
// 2. notificationclick: opens PlantAid on the notification's page.

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { data: { title: 'PlantAid', body: event.data ? event.data.text() : '' } };
  }
  // FCM wraps our data-only message as { data: {...} }; accept a bare object too.
  const d = payload.data || payload.notification || payload;
  const title = d.title || 'PlantAid';
  const options = {
    body: d.body || '',
    tag: d.tag || d.notificationId || 'plantaid',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: d.url || '/dashboard', notificationId: d.notificationId || '', kind: d.kind || '' },
  };
  // The user turned the PlantAid sound off: still show the notification, but without the device's alert sound/vibration.
  // (A service worker cannot play a custom MP3; the in-app sound only plays while a PlantAid window is open.)
  if (d.silent === '1' || d.silent === true) options.silent = true;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const visible = clients.filter((c) => c.visibilityState === 'visible');
      if (visible.length > 0) {
        visible.forEach((c) => c.postMessage({ type: 'plantaid-push', title, body: options.body, url: options.data.url, notificationId: options.data.notificationId, kind: options.data.kind }));
        return undefined;
      }
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/dashboard';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) { client.navigate(url).catch(() => {}); return client.focus(); }
      }
      return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
    }),
  );
});
