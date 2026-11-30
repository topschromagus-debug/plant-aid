// GET /api/youtube — server-side proxy for YouTube Data API v3 (Vercel function).
//
// Query params: type=topic|plant|disease, topic, plant, sci, condition, lang=en|fil
// Always responds with JSON { status, videos }:
//   ok | empty | not_configured | quota | unavailable | rate_limited | invalid | unauthorized

import { parseRequest, buildQuery, cacheKey } from './_lib/queryBuilder.js';
import { verifyFirebaseToken, AuthConfigError } from './_lib/auth.js';
import { checkRate } from './_lib/rateLimit.js';
import { getCached, setCached, dedupe, consumeSearchBudget, tripQuotaBreaker } from './_lib/cache.js';
import { findVideos, YouTubeError } from './_lib/youtubeClient.js';

function numEnv(name, fallback, min, max) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
}

function send(res, code, body, cacheControl = 'no-store') {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { status: 'invalid', videos: [] });
  }

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) return send(res, 200, { status: 'not_configured', videos: [] });

  let uid;
  try {
    uid = await verifyFirebaseToken(req.headers.authorization);
  } catch (err) {
    if (err instanceof AuthConfigError) return send(res, 200, { status: 'unavailable', videos: [] });
    return send(res, 500, { status: 'unavailable', videos: [] });
  }
  if (!uid) return send(res, 401, { status: 'unauthorized', videos: [] });

  if (!checkRate(uid)) return send(res, 429, { status: 'rate_limited', videos: [] });

  const raw = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams);
  const parsed = parseRequest(raw);
  if (!parsed.ok) return send(res, 400, { status: 'invalid', videos: [] });

  const ttlMs = numEnv('YOUTUBE_CACHE_TTL_HOURS', 12, 1, 24) * 3600 * 1000;
  const budget = numEnv('YOUTUBE_DAILY_SEARCH_BUDGET', 80, 1, 10000);
  const key = cacheKey(parsed.value);
  const okHeader = `public, s-maxage=${Math.floor(ttlMs / 1000)}, stale-while-revalidate=3600`;

  const cached = getCached(key);
  if (cached) return send(res, 200, cached, cached.status === 'ok' ? okHeader : 'no-store');

  if (!consumeSearchBudget(budget)) return send(res, 200, { status: 'quota', videos: [] });

  try {
    const payload = await dedupe(key, async () => {
      const videos = await findVideos(buildQuery(parsed.value), parsed.value.lang, apiKey);
      const body = { status: videos.length ? 'ok' : 'empty', videos };
      setCached(key, body, videos.length ? ttlMs : 60 * 60 * 1000);
      return body;
    });
    return send(res, 200, payload, payload.status === 'ok' ? okHeader : 'no-store');
  } catch (err) {
    if (err instanceof YouTubeError && err.code === 'quota') {
      tripQuotaBreaker();
      return send(res, 200, { status: 'quota', videos: [] });
    }
    return send(res, 200, { status: 'unavailable', videos: [] });
  }
}
