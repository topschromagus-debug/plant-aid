// Validation of browser Web Push subscriptions. A subscription's endpoint is a URL the SERVER will POST to,
// so only the known browser push services are accepted (prevents using the API to make the server call
// arbitrary URLs).

const PUSH_HOSTS = [
  /(^|\.)googleapis\.com$/, // Chrome, Edge, Samsung, Android (FCM as a plain push service)
  /(^|\.)push\.services\.mozilla\.com$/, // Firefox
  /(^|\.)push\.apple\.com$/, // Safari / iOS Home Screen apps
  /(^|\.)notify\.windows\.com$/, // legacy Edge/Windows
];
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export function isPushEndpoint(value) {
  if (typeof value !== 'string' || value.length < 40 || value.length > 1000) return false;
  let u;
  try { u = new URL(value); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  return PUSH_HOSTS.some((re) => re.test(u.hostname));
}

/** @returns {{endpoint:string, keys:{p256dh:string, auth:string}}|null} */
export function validateSubscription(sub) {
  if (!sub || typeof sub !== 'object') return null;
  const { endpoint, keys } = sub;
  if (!isPushEndpoint(endpoint)) return null;
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!B64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 100) return null; // 65-byte P-256 point
  if (!B64URL.test(auth) || auth.length < 20 || auth.length > 30) return null; // 16-byte secret
  return { endpoint, keys: { p256dh, auth } };
}
