// Native Web Push on the client (Push API + Notifications API + the PWA service worker). No Firebase Messaging.
//
// Flow: user taps "Enable" -> browser permission -> PushManager subscription (signed with the server's PUBLIC
// VAPID key, fetched from /api/push) -> /api/push register (the server stores the subscription for this user in
// users/{uid}/devices). The server (scheduled run) sends the notifications; this file never sends anything itself.
//
// Honest limits:
//  - Push only works in a production build / preview (the service worker is not registered by `vite dev`)
//    and needs https (or localhost).
//  - iPhone/iPad: only for the Home-Screen-installed app (iOS 16.4+).
//  - Permission can only be asked from a tap, and never again after "Block".
//  - A push service accepting a message is not proof that the phone displayed it.

import { apiFetch } from './apiClient';

const LS_TOKEN = 'plantaid.push.token'; // the subscription endpoint = this device's id on the server
const LS_OWNER = 'plantaid.push.uid';

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function localToken() {
  try { return localStorage.getItem(LS_TOKEN); } catch { return null; }
}

let publicKeyCache = null;
/** The server's PUBLIC VAPID key (never a secret). null when the server has no keys configured. */
async function getPublicKey() {
  if (publicKeyCache) return publicKeyCache;
  const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'config' }, timeoutMs: 15000 });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  publicKeyCache = data.publicKey || null;
  return publicKeyCache;
}

function keyToBytes(base64Url) {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function sameKey(buffer, bytes) {
  if (!buffer) return false;
  const a = new Uint8Array(buffer);
  return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
}

/**
 * @returns {Promise<{state:'unsupported'|'needs_install'|'denied'|'default'|'granted', reason?:string}>}
 */
export async function getPushStatus() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { state: 'unsupported', reason: 'This browser does not support push notifications.' };
  }
  if (!window.isSecureContext) {
    return { state: 'unsupported', reason: 'Push needs a secure (https) page.' };
  }
  if (isIos() && !isStandalone()) {
    return { state: 'needs_install', reason: 'On iPhone/iPad, add PlantAid to the Home Screen first, then open it from there.' };
  }
  return { state: Notification.permission };
}

export function hasLocalToken(uid) {
  try { return !!localStorage.getItem(LS_TOKEN) && localStorage.getItem(LS_OWNER) === uid; } catch { return false; }
}

async function swRegistration() {
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg && !import.meta.env.DEV) {
    // The app normally registers it at start-up; if that did not happen (blocked, or this is the very first
    // visit), register the same worker file now instead of giving up.
    try { reg = await navigator.serviceWorker.register('/sw.js'); } catch (err) {
      throw new Error(`The service worker could not be started (${err?.message || 'unknown error'}). Try reloading the page, and make sure you are not in a private window.`, { cause: err });
    }
  }
  if (reg?.active) return reg;
  // `ready` never resolves when no SW will ever be registered (dev server): don't hang.
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rej) => setTimeout(() => rej(new Error(import.meta.env.DEV
      ? 'The service worker is not running. Push works in the installed/production app, not in the dev server.'
      : 'The service worker did not become active. Reload the page once and try again.')), 15000)),
  ]);
}

/** Must be called from a user gesture (a button tap). */
export async function enablePush(uid) {
  const status = await getPushStatus();
  if (status.state === 'unsupported' || status.state === 'needs_install') {
    return { ok: false, state: status.state, message: status.reason };
  }
  if (status.state === 'denied' || Notification.permission === 'denied') {
    return { ok: false, state: 'denied', message: 'Notifications are blocked for PlantAid. Allow them in your browser or phone settings, then try again.' };
  }

  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, state: permission, message: permission === 'denied' ? 'Notifications were blocked. You can allow them later in your browser settings.' : 'Notifications were not allowed.' };
  }

  try {
    const registration = await swRegistration();
    const publicKey = await getPublicKey();
    if (!publicKey) return { ok: false, state: 'granted', message: 'Push is not set up on the server yet (the VAPID keys are missing).' };
    const keyBytes = keyToBytes(publicKey);

    let sub = await registration.pushManager.getSubscription();
    // A subscription made with a different server key can never receive our messages: replace it.
    if (sub && !sameKey(sub.options?.applicationServerKey, keyBytes)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
    if (!sub) sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes });

    const platform = isIos() ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'web';
    const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'register', subscription: sub.toJSON(), platform } });
    if (!res.ok) return { ok: false, state: 'granted', message: res.status === 503 ? 'Push is not set up on the server yet.' : 'This device could not be registered. Please try again.' };

    try { localStorage.setItem(LS_TOKEN, sub.endpoint); localStorage.setItem(LS_OWNER, uid); } catch { /* private mode */ }
    return { ok: true, state: 'granted', message: 'This device is registered for notifications.' };
  } catch (err) {
    return { ok: false, state: 'granted', message: err?.message || 'Push could not be enabled.' };
  }
}

/** Remove this device from the account (logout, or the user turns push off). */
export async function disablePush() {
  const token = localToken();
  try {
    if (token) await apiFetch('/api/push', { method: 'POST', json: { action: 'unregister', token } });
  } catch { /* offline: the server also drops dead subscriptions on its own */ }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  } catch { /* not subscribed */ }
  try { localStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_OWNER); } catch { /* ignore */ }
}

const TEST_ERRORS = {
  device_not_registered: 'This device is not registered. Tap "Enable push on this device" first.',
  token_required: 'This device is not registered. Tap "Enable push on this device" first.',
  invalid_delay: 'That delay is not available.',
};

/** Real server -> push service -> this device test. `ok` only means the push service accepted it, not that the phone showed it. */
export async function sendTestPush() {
  const token = localToken();
  if (!token) return { ok: false, message: TEST_ERRORS.token_required };
  const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'test', token } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 503) return { ok: false, message: 'Push is not set up on the server yet.' };
  if (res.status === 429) return { ok: false, message: `Please wait ${Math.ceil((data.retryAfterMs || 15000) / 1000)} seconds before sending another test.` };
  if (!res.ok) return { ok: false, message: TEST_ERRORS[data.error] || 'The test could not be sent.' };
  const st = data.test?.status;
  if (st === 'accepted_by_push_service') return { ok: true, test: data.test, message: 'Test notification sent. Check your device notifications.' };
  if (st === 'skipped_pref') return { ok: false, test: data.test, message: 'Push notifications are switched off in your settings.' };
  return { ok: false, test: data.test, message: 'The push service did not accept the test. Try registering this device again.' };
}

/** A clearly labelled SAMPLE weather alert. Changes no schedule and creates no weather data. */
export async function sendWeatherTestPush(scenario) {
  const token = localToken();
  if (!token) return { ok: false, message: TEST_ERRORS.token_required };
  const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'test_weather', token, scenario } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 429) return { ok: false, message: `Please wait ${Math.ceil((data.retryAfterMs || 15000) / 1000)} seconds before another test.` };
  if (!res.ok) return { ok: false, message: TEST_ERRORS[data.error] || 'The weather test could not be sent.' };
  if (data.test?.status === 'accepted_by_push_service') return { ok: true, test: data.test, message: 'Sample weather alert sent. Check your device notifications. Your care schedule was not changed.' };
  return { ok: false, test: data.test, message: data.test?.status === 'skipped_pref' ? 'Push notifications are switched off in your settings.' : 'The push service did not accept the test.' };
}

/** Ask the server to send the test later, from the server (works with the app closed). */
export async function sendDelayedTestPush(delaySeconds) {
  const token = localToken();
  if (!token) return { ok: false, message: TEST_ERRORS.token_required };
  const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'test_delayed', token, delaySeconds } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 429) return { ok: false, message: data.error === 'test_pending' ? 'A delayed test is already waiting.' : `Please wait ${Math.ceil((data.retryAfterMs || 15000) / 1000)} seconds before another test.` };
  if (!res.ok) return { ok: false, message: TEST_ERRORS[data.error] || 'The delayed test could not be scheduled.' };
  return { ok: true, test: data.test, message: `Scheduled for ${new Date(data.test.dueAt).toLocaleTimeString()}. Close PlantAid or lock your phone now.` };
}

/** Real server/device/last-test status for the diagnostics panel. */
export async function getServerPushStatus() {
  try {
    const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'status', token: localToken() || undefined }, timeoutMs: 15000 });
    if (!res.ok) return { service: 'unavailable' };
    return await res.json();
  } catch {
    return { service: 'unavailable' };
  }
}

/** What this browser can actually report about itself (nothing here is assumed). */
export async function getDeviceDiagnostics() {
  const supported = typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  const out = {
    supported,
    secure: typeof window !== 'undefined' && window.isSecureContext === true,
    permission: supported ? Notification.permission : 'unsupported', // granted | denied | default
    needsInstall: supported && isIos() && !isStandalone(),
    worker: 'none', // active | registering | failed | none
    subscribed: false,
  };
  if (!supported) return out;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg?.active) out.worker = 'active';
    else if (reg?.installing || reg?.waiting) out.worker = 'registering';
    if (reg?.pushManager) out.subscribed = Boolean(await reg.pushManager.getSubscription());
  } catch {
    out.worker = 'failed';
  }
  return out;
}

/** Tell the server what this device observed (received / opened / confirmed / not_received). */
export async function confirmTest(testId, event) {
  try { await apiFetch('/api/push', { method: 'POST', json: { action: 'confirm', testId, event }, timeoutMs: 10000 }); } catch { /* best effort */ }
}

/** Foreground messages are relayed by the service worker (it skips the OS banner when a window is visible). */
export function onForegroundPush(handler) {
  if (!('serviceWorker' in navigator)) return () => {};
  const listener = (e) => { if (e.data?.type === 'plantaid-push') handler(e.data); };
  navigator.serviceWorker.addEventListener('message', listener);
  return () => navigator.serviceWorker.removeEventListener('message', listener);
}

/** Keep the server's copy of the user's weather cell current (rounded to ~1 km). */
export async function syncUserGeo(uid, db, lat, lon) {
  if (!uid || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
  const geoKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila';
  const cacheKey = `plantaid.geo.${uid}`;
  try { if (localStorage.getItem(cacheKey) === `${geoKey}|${tz}`) return; } catch { /* ignore */ }
  const { doc, setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, 'users', uid), { geo: { lat: Number(lat.toFixed(2)), lon: Number(lon.toFixed(2)) }, geoKey, tz }, { merge: true });
  try { localStorage.setItem(cacheKey, `${geoKey}|${tz}`); } catch { /* ignore */ }
}
