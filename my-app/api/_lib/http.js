// Small shared helpers for the Vercel functions (plain Node req/res, same
// style as api/youtube.js). Nothing here logs request bodies or secrets.

import { verifyFirebaseUser, AuthConfigError } from './auth.js';
import { checkRate } from './rateLimit.js';

export function send(res, code, body, cacheControl = 'no-store') {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

/** Pass an upstream JSON/text body through unchanged with its status. */
export function sendRaw(res, code, text, extraHeaders = {}) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(text);
}

const MAX_BODY_BYTES = 4_400_000; // Vercel rejects request bodies above ~4.5 MB

/** Read a JSON body (works with Vercel's pre-parsed req.body and with raw streams). */
export async function readJson(req, maxBytes = MAX_BODY_BYTES) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > maxBytes) {
      const err = new Error('payload too large');
      err.code = 'too_large';
      throw err;
    }
    chunks.push(c);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

/**
 * Authenticate + rate-limit. Returns the uid, or null after sending the error.
 * Never reveals which part failed beyond the status code.
 */
export async function requireUser(req, res, opts = {}) {
  const user = await requireUserInfo(req, res, opts);
  return user ? user.uid : null;
}

/** Like requireUser but returns { uid, email } (email may be null). */
export async function requireUserInfo(req, res, { limit = 30, windowMs = 60_000, bucket = 'api' } = {}) {
  let user;
  try {
    user = await verifyFirebaseUser(req.headers.authorization);
  } catch (err) {
    send(res, err instanceof AuthConfigError ? 503 : 500, { error: 'unavailable' });
    return null;
  }
  if (!user) {
    send(res, 401, { error: 'unauthorized' });
    return null;
  }
  if (!checkRate(`${bucket}:${user.uid}`, { limit, windowMs })) {
    send(res, 429, { error: 'rate_limited' });
    return null;
  }
  return user;
}

/** Best-effort client IP (Vercel sets x-forwarded-for; falls back to the socket). */
export function clientIp(req) {
  const xff = req.headers?.['x-forwarded-for'];
  const first = String(Array.isArray(xff) ? xff[0] : xff || '').split(',')[0].trim();
  return first || String(req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown');
}

export function methodGuard(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader('Allow', allowed.join(', '));
  send(res, 405, { error: 'method_not_allowed' });
  return false;
}

/** Server-only secret lookup. Falls back to the legacy VITE_ name so an existing deployment keeps working until the new variable is set. */
export function secret(name, legacy) {
  const v = process.env[name] || (legacy ? process.env[legacy] : '') || '';
  return String(v).trim().replace(/^['"]|['"]$/g, '');
}

export async function fetchWithTimeout(url, init = {}, ms = 25_000, fetchImpl = fetch) {
  return fetchImpl(url, { ...init, signal: AbortSignal.timeout(ms) });
}

/** Remove anything that looks like one of our keys from text we may return. */
export function redact(text, keys = []) {
  let out = String(text ?? '');
  for (const k of keys) if (k && k.length > 6) out = out.split(k).join('[redacted]');
  return out;
}
