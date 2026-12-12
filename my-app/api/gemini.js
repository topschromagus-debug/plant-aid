// POST /api/gemini — server-side proxy for the Gemini API.
// The Gemini key never reaches the browser. The client sends
//   { action: 'generate', model: 'gemini-...', request: { contents, generationConfig } }
//   { action: 'models' }                       (lists models usable with the key)
// and receives Google's response status/body unchanged (so the client's
// existing 429/503/404 handling keeps working), minus any key material.

import { requireUser, readJson, send, sendRaw, methodGuard, secret, fetchWithTimeout, redact } from './_lib/http.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODEL_RE = /^[a-z0-9][a-z0-9._-]{2,60}$/i;

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;
  const key = secret('GEMINI_API_KEY', 'VITE_GEMINI_API_KEY');
  if (!key) return send(res, 503, { error: 'not_configured' });

  const uid = await requireUser(req, res, { limit: 40, bucket: 'gemini' });
  if (!uid) return;

  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    return send(res, err?.code === 'too_large' ? 413 : 400, { error: err?.code === 'too_large' ? 'payload_too_large' : 'invalid_json' });
  }

  const doFetch = deps.fetchImpl || fetch;
  try {
    if (body.action === 'models') {
      const r = await fetchWithTimeout(`${BASE}?pageSize=200`, { headers: { 'x-goog-api-key': key } }, 10_000, doFetch);
      return sendRaw(res, r.status, redact(await r.text(), [key]));
    }

    if (body.action !== 'generate' || !MODEL_RE.test(String(body.model || '')) || !body.request || typeof body.request !== 'object') {
      return send(res, 400, { error: 'invalid_request' });
    }
    if (!Array.isArray(body.request.contents) || body.request.contents.length === 0) {
      return send(res, 400, { error: 'invalid_request' });
    }

    const r = await fetchWithTimeout(
      `${BASE}/${encodeURIComponent(body.model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body.request),
      },
      55_000,
      doFetch,
    );
    return sendRaw(res, r.status, redact(await r.text(), [key]));
  } catch (err) {
    const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return send(res, timeout ? 504 : 502, { error: timeout ? 'upstream_timeout' : 'upstream_unavailable' });
  }
}
