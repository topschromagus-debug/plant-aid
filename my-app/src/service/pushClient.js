// Web Push (FCM) on the client.
//
// Flow: user taps "Enable" -> browser permission -> FCM token (using the
// existing PWA service worker) -> /api/push register (the server stores the
// token for this user, in users/{uid}/devices). The server (scheduled run)
// sends the notifications; this file never sends anything itself.
//
// Honest limits:
//  - Push only works in a production build / preview (the service worker is
//    not registered by `vite dev`) and needs https (or localhost).
//  - iPhone/iPad: only for the Home-Screen-installed app (iOS 16.4+).
//  - Permission can only be asked from a tap, and never again after "Block".

import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import app from '../firebase/firebase';
import { apiFetch } from './apiClient';

const LS_TOKEN = 'plantaid.push.token';
const LS_OWNER = 'plantaid.push.uid';
const VAPID_KEY = (import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim();

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/**
 * @returns {Promise<{state:'unsupported'|'needs_install'|'not_configured'|'denied'|'default'|'granted', reason?:string}>}
 */
export async function getPushStatus() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { state: 'unsupported', reason: 'This browser does not support push notifications.' };
  }
  if (isIos() && !isStandalone()) {
    return { state: 'needs_install', reason: 'On iPhone/iPad, add PlantAid to the Home Screen first, then open it from there.' };
  }
  if (!(await isSupported().catch(() => false))) {
    return { state: 'unsupported', reason: 'Push notifications are not available in this browser.' };
  }
  if (!VAPID_KEY) {
    return { state: 'not_configured', reason: 'Push is not set up yet (the web push key is missing).' };
  }
  return { state: Notification.permission };
}

export function hasLocalToken(uid) {
  try { return !!localStorage.getItem(LS_TOKEN) && localStorage.getItem(LS_OWNER) === uid; } catch { return false; }
}

async function swRegistration() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg) return reg;
  // `ready` never resolves when no SW will ever be registered (dev server): don't hang.
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, rej) => setTimeout(() => rej(new Error('The service worker is not running. Push works in the installed/production app, not in the dev server.')), 4000)),
  ]);
}

/** Must be called from a user gesture (a button tap). */
export async function enablePush(uid) {
  const status = await getPushStatus();
  if (status.state === 'unsupported' || status.state === 'needs_install' || status.state === 'not_configured') {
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
    const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
    if (!token) return { ok: false, state: 'granted', message: 'Could not get a device token. Please try again.' };

    const platform = isIos() ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'web';
    const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'register', token, platform } });
    if (!res.ok) return { ok: false, state: 'granted', message: res.status === 503 ? 'Push is not set up on the server yet.' : 'This device could not be registered. Please try again.' };

    try { localStorage.setItem(LS_TOKEN, token); localStorage.setItem(LS_OWNER, uid); } catch { /* private mode */ }
    return { ok: true, state: 'granted', message: 'This device is registered for notifications.' };
  } catch (err) {
    return { ok: false, state: 'granted', message: err?.message || 'Push could not be enabled.' };
  }
}

/** Remove this device from the account (logout, or the user turns push off). */
export async function disablePush() {
  let token = null;
  try { token = localStorage.getItem(LS_TOKEN); } catch { /* ignore */ }
  try {
    if (token) await apiFetch('/api/push', { method: 'POST', json: { action: 'unregister', token } });
  } catch { /* offline: the server also drops dead tokens on its own */ }
  try { await deleteToken(getMessaging(app)); } catch { /* not registered */ }
  try { localStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_OWNER); } catch { /* ignore */ }
}

/** Ask the server to send a real push to this account's devices. */
export async function sendTestPush() {
  const res = await apiFetch('/api/push', { method: 'POST', json: { action: 'test' } });
  if (!res.ok) return { ok: false, message: res.status === 503 ? 'Push is not set up on the server yet.' : 'The test could not be sent.' };
  const data = await res.json().catch(() => ({}));
  if (data.reason === 'no_devices') return { ok: false, message: 'No device is registered yet. Tap "Enable push on this device" first.' };
  if (data.status === 'accepted_by_fcm') return { ok: true, message: 'Test sent. It should appear on your device in a few seconds. If it does not, check your phone notification settings.' };
  if (data.status === 'skipped_pref') return { ok: false, message: 'Push notifications are switched off in your settings.' };
  return { ok: false, message: 'The notification service did not accept the message. Try again in a minute.' };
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
