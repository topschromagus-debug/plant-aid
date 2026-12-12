// POST /api/plantid — server-side proxy for Plant.id identification (v3).
// The Plant.id key never reaches the browser. Identical requests from the
// same user within a short window share one upstream call, so a double
// tap or a retry cannot burn API credits twice.

import { createHash } from 'node:crypto';
import { requireUser, readJson, send, sendRaw, methodGuard, secret, fetchWithTimeout, redact } from './_lib/http.js';
import { dedupe } from './_lib/cache.js';

const URL_V3 = 'https://api.plant.id/v3/identification?details=common_names,taxonomy&language=en';
const MAX_IMAGES = 9;
const MAX_B64 = 2_500_000; // per image

const recent = new Map(); // uid+hash -> { at, status, text }
const REUSE_MS = 15_000;

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;
  const key = secret('PLANT_ID_API_KEY', 'VITE_PLANT_ID_API_KEY');
  if (!key) return send(res, 503, { error: 'not_configured' });

  const uid = await requireUser(req, res, { limit: 12, bucket: 'plantid' });
  if (!uid) return;

  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    return send(res, err?.code === 'too_large' ? 413 : 400, { error: err?.code === 'too_large' ? 'payload_too_large' : 'invalid_json' });
  }

  const images = body?.images;
  if (!Array.isArray(images) || images.length < 1 || images.length > MAX_IMAGES || images.some((i) => typeof i !== 'string' || i.length < 100 || i.length > MAX_B64)) {
    return send(res, 400, { error: 'invalid_images' });
  }
  // Forward only the fields we use.
  const payload = {
    images,
    similar_images: true,
    health: 'all',
    classification_level: 'species',
  };
  if (Array.isArray(body.organs)) payload.organs = body.organs.slice(0, 1).map(String);
  if (Number.isFinite(body.latitude)) payload.latitude = body.latitude;
  if (Number.isFinite(body.longitude)) payload.longitude = body.longitude;

  const sig = `${uid}:${createHash('sha1').update(JSON.stringify(payload)).digest('hex')}`;
  const hit = recent.get(sig);
  if (hit && Date.now() - hit.at < REUSE_MS && hit.status < 500) return sendRaw(res, hit.status, hit.text);

  const doFetch = deps.fetchImpl || fetch;
  try {
    const out = await dedupe(`plantid:${sig}`, async () => {
      const r = await fetchWithTimeout(
        URL_V3,
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'Api-Key': key }, body: JSON.stringify(payload) },
        28_000,
        doFetch,
      );
      const text = redact(await r.text(), [key]);
      return { at: Date.now(), status: r.status, text };
    });
    if (out.status < 500) {
      if (recent.size > 200) recent.delete(recent.keys().next().value);
      recent.set(sig, out);
    }
    return sendRaw(res, out.status, out.text);
  } catch (err) {
    const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return send(res, timeout ? 504 : 502, { error: timeout ? 'upstream_timeout' : 'upstream_unavailable' });
  }
}

export function resetPlantIdCacheForTests() {
  recent.clear();
}
