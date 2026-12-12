// GET /api/weather — server-side proxy for OpenWeatherMap (same provider the
// app already used; the key just moved off the browser).
//
//   ?kind=current&lat=..&lon=..      -> /data/2.5/weather   (metric)
//   ?kind=forecast&lat=..&lon=..     -> /data/2.5/forecast  (metric)
//   ?kind=direct&q=..                -> /geo/1.0/direct
//   ?kind=reverse&lat=..&lon=..      -> /geo/1.0/reverse
//
// Responses are cached per ~1 km cell for 10 minutes and concurrent
// identical requests share one upstream call (shared across users in the
// same warm instance). Header X-PlantAid-Fetched-At is the time the data was
// REALLY fetched from the provider, so the app can show an honest
// "Updated" time.

import { requireUser, send, sendRaw, methodGuard, secret, fetchWithTimeout, redact } from './_lib/http.js';
import { getCached, setCached, dedupe } from './_lib/cache.js';

const OWM = 'https://api.openweathermap.org';
const TTL = { current: 10 * 60_000, forecast: 10 * 60_000, direct: 24 * 3600_000, reverse: 24 * 3600_000 };

const num = (v) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

export function buildUpstream(kind, q) {
  const lat = num(q.lat);
  const lon = num(q.lon);
  const okCoord = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  switch (kind) {
    case 'current':
      return okCoord ? { path: `/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric`, cell: `${lat.toFixed(2)},${lon.toFixed(2)}` } : null;
    case 'forecast':
      return okCoord ? { path: `/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric`, cell: `${lat.toFixed(2)},${lon.toFixed(2)}` } : null;
    case 'reverse':
      return okCoord ? { path: `/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1`, cell: `${lat.toFixed(3)},${lon.toFixed(3)}` } : null;
    case 'direct': {
      const text = String(q.q || '').trim();
      if (!text || text.length > 80) return null;
      const limit = Math.min(10, Math.max(1, num(q.limit) || 5));
      return { path: `/geo/1.0/direct?q=${encodeURIComponent(text)}&limit=${limit}`, cell: `${text.toLowerCase()}|${limit}` };
    }
    default:
      return null;
  }
}

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['GET'])) return;
  const key = secret('WEATHER_API_KEY', 'VITE_WEATHER_API');
  if (!key) return send(res, 503, { error: 'not_configured' });

  const uid = await requireUser(req, res, { limit: 60, bucket: 'weather' });
  if (!uid) return;

  const q = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
  const kind = String(q.kind || '');
  const upstream = buildUpstream(kind, q);
  if (!upstream) return send(res, 400, { error: 'invalid_request' });

  const cacheKey = `owm:${kind}:${upstream.cell}`;
  const cached = getCached(cacheKey);
  if (cached) return sendRaw(res, 200, cached.text, { 'X-PlantAid-Fetched-At': String(cached.fetchedAt), 'X-PlantAid-Cache': 'hit' });

  const doFetch = deps.fetchImpl || fetch;
  try {
    const out = await dedupe(cacheKey, async () => {
      const sep = upstream.path.includes('?') ? '&' : '?';
      const r = await fetchWithTimeout(`${OWM}${upstream.path}${sep}appid=${encodeURIComponent(key)}`, {}, 10_000, doFetch);
      const text = redact(await r.text(), [key]);
      const fetchedAt = Date.now();
      if (r.ok) setCached(cacheKey, { text, fetchedAt }, TTL[kind]);
      return { status: r.status, text, fetchedAt };
    });
    return sendRaw(res, out.status, out.text, { 'X-PlantAid-Fetched-At': String(out.fetchedAt), 'X-PlantAid-Cache': 'miss' });
  } catch (err) {
    const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return send(res, timeout ? 504 : 502, { error: timeout ? 'upstream_timeout' : 'upstream_unavailable' });
  }
}
