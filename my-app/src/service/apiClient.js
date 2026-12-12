// Client for PlantAid's own /api/* functions. Third-party keys (Gemini,
// Plant.id, OpenWeatherMap) live only on the server; the browser sends the
// signed-in user's Firebase ID token and our backend adds the key.

import { auth } from '../firebase/firebase';

export class ApiAuthError extends Error {
  constructor() {
    super('Please sign in again to use this feature.');
    this.name = 'ApiAuthError';
    this.status = 401;
  }
}

async function idToken() {
  const user = auth.currentUser;
  if (!user) throw new ApiAuthError();
  try {
    return await user.getIdToken();
  } catch {
    throw new ApiAuthError();
  }
}

/**
 * fetch() to our own backend with the Firebase ID token attached.
 * Returns the raw Response (callers keep their own status handling).
 * @param {string} path  e.g. '/api/gemini'
 * @param {{method?:string, json?:any, signal?:AbortSignal, timeoutMs?:number, headers?:object}} [opts]
 */
export async function apiFetch(path, { method = 'GET', json, signal, timeoutMs = 60_000, headers = {} } = {}) {
  const token = await idToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  const onAbort = () => controller.abort(signal.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetch(path, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: json !== undefined ? JSON.stringify(json) : undefined,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Human message when our backend says a server-side key is missing. */
export function backendConfigMessage(status, feature) {
  if (status === 503) return `${feature} is not configured on the server yet. Ask the app owner to set its API key in the hosting environment.`;
  if (status === 401) return 'Please sign in again to use this feature.';
  if (status === 429) return `Too many ${feature} requests. Please wait a minute and try again.`;
  return null;
}
