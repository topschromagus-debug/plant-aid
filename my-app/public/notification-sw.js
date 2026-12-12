// Loaded by the PlantAid service worker (see vite.config.js > workbox.importScripts).
//
// 1. push:  Native Web Push sent by our server (web-push + VAPID). Shows an OS notification, unless a
//           PlantAid window is open and visible: then the page is told instead (so the user sees one
//           in-app message, not a duplicate OS banner, and the in-app sound can play).
// 2. notificationclick: opens/focuses PlantAid on the notification's page (same-origin paths only).

const FALLBACK_URL = '/dashboard';

/** Only PlantAid's own paths: never an external site, never a protocol-relative URL. */
function safeUrl(raw) {
  try {
    const u = new URL(String(raw || ''), self.location.origin);
    if (u.origin !== self.location.origin) return FALLBACK_URL;
    return u.pathname + u.search + u.hash;
  } catch {
    return FALLBACK_URL;
  }
}

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'PlantAid', body: event.data ? clip(event.data.text(), 200) : '' };
  }
  if (!payload || typeof payload !== 'object') payload = {};
  const d = payload.data && typeof payload.data === 'object' ? payload.data : payload;
  const title = clip(d.title, 100) || 'PlantAid';
  const url = safeUrl(d.url);
  const options = {
    body: clip(d.body, 300),
    tag: clip(d.tag || d.notificationId, 80) || 'plantaid', // same tag => the OS replaces instead of stacking duplicates
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: Number(d.ts) || Date.now(),
    data: { url, notificationId: clip(d.notificationId, 120), kind: clip(d.kind, 40), testId: clip(d.testId, 40) },
  };
  // The user turned the PlantAid sound off: still show the notification, but without the device's alert sound/vibration.
  // (A service worker cannot play a custom MP3; the in-app sound only plays while a PlantAid window is open.)
  if (d.silent === '1' || d.silent === true) options.silent = true;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const visible = clients.filter((c) => c.visibilityState === 'visible');
      if (visible.length > 0) {
        visible.forEach((c) => c.postMessage({ type: 'plantaid-push', title, body: options.body, url, notificationId: options.data.notificationId, kind: options.data.kind, testId: options.data.testId }));
        return undefined;
      }
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) { client.navigate(url).catch(() => {}); return client.focus(); }
      }
      return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
    }),
  );
});
