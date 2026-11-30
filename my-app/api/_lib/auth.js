// Verifies a Firebase ID token using Google's public REST endpoint, so no
// firebase-admin dependency or service-account secret is needed.
// The Firebase web API key is public by design, but it is never logged.

const LOOKUP_URL = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const TOKEN_TTL_MS = 60_000;
const verified = new Map();

export class AuthConfigError extends Error {}

/**
 * @returns {Promise<string|null>} the Firebase uid, or null if the token is missing/invalid
 * @throws {AuthConfigError} when the server has no Firebase API key configured
 */
export async function verifyFirebaseToken(authHeader, { now = Date.now(), fetchImpl = fetch } = {}) {
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) return null;

  const hit = verified.get(token);
  if (hit && hit.exp > now) return hit.uid;

  const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
  if (!apiKey) throw new AuthConfigError('Firebase API key not configured');

  let res;
  try {
    res = await fetchImpl(LOOKUP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;

  let data;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  const uid = data?.users?.[0]?.localId;
  if (typeof uid !== 'string' || !uid) return null;

  if (verified.size >= 500) verified.delete(verified.keys().next().value);
  verified.set(token, { uid, exp: now + TOKEN_TTL_MS });
  return uid;
}
