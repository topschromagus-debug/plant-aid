// Thin wrapper over the official YouTube Data API v3 (search.list + videos.list).
// - API key is sent in the x-goog-api-key header, never in a URL, never logged.
// - Upstream errors are mapped to coarse codes; raw upstream bodies never leave here.

import { isValidVideoId } from './queryBuilder.js';

const BASE = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 8000;
const MAX_CANDIDATES = 12;
export const MAX_RESULTS = 6;
const MIN_SECONDS = 60;
const MAX_SECONDS = 45 * 60;

export class YouTubeError extends Error {
  constructor(code) {
    super(code);
    this.code = code; // 'quota' | 'unavailable'
  }
}

const QUOTA_REASONS = new Set(['quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded', 'userRateLimitExceeded']);

async function ytFetch(path, params, apiKey, fetchImpl, retries = 1) {
  const url = `${BASE}/${path}?${new URLSearchParams(params).toString()}`;
  for (let attempt = 0; ; attempt += 1) {
    let res;
    try {
      res = await fetchImpl(url, {
        headers: { 'x-goog-api-key': apiKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      if (attempt < retries) continue; // transient network/timeout: one bounded retry
      throw new YouTubeError('unavailable');
    }
    if (res.ok) {
      try {
        return await res.json();
      } catch {
        throw new YouTubeError('unavailable');
      }
    }
    let reason = '';
    try {
      const body = await res.json();
      reason = body?.error?.errors?.[0]?.reason || '';
    } catch { /* ignore */ }
    if (QUOTA_REASONS.has(reason)) throw new YouTubeError('quota');
    if (res.status >= 500 && attempt < retries) continue;
    console.error(`[youtube] upstream error status=${res.status} reason=${reason || 'unknown'}`);
    throw new YouTubeError('unavailable');
  }
}

export async function searchVideoIds(query, lang, apiKey, fetchImpl = fetch) {
  const data = await ytFetch('search', {
    part: 'snippet',
    type: 'video',
    q: query,
    maxResults: String(MAX_CANDIDATES),
    videoEmbeddable: 'true',
    videoSyndicated: 'true',
    safeSearch: 'strict',
    relevanceLanguage: lang === 'fil' ? 'tl' : 'en',
    regionCode: 'PH',
    order: 'relevance',
    fields: 'items(id/videoId)',
  }, apiKey, fetchImpl);
  const ids = (data?.items || []).map((i) => i?.id?.videoId).filter(isValidVideoId);
  return [...new Set(ids)];
}

export async function fetchVideoDetails(ids, apiKey, fetchImpl = fetch) {
  if (!ids.length) return [];
  const data = await ytFetch('videos', {
    part: 'snippet,contentDetails,status',
    id: ids.join(','),
    maxResults: String(ids.length),
    fields: 'items(id,snippet(title,channelTitle,publishedAt,liveBroadcastContent),contentDetails(duration,regionRestriction),status(embeddable,privacyStatus,madeForKids))',
  }, apiKey, fetchImpl);
  return data?.items || [];
}

export function parseDuration(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!m) return 0;
  const [, d = 0, h = 0, min = 0, s = 0] = m;
  return Number(d) * 86400 + Number(h) * 3600 + Number(min) * 60 + Number(s);
}

function blockedInPH(restriction) {
  if (!restriction) return false;
  if (Array.isArray(restriction.blocked) && restriction.blocked.includes('PH')) return true;
  if (Array.isArray(restriction.allowed) && !restriction.allowed.includes('PH')) return true;
  return false;
}

const clean = (s, max) =>
  Array.from(String(s ?? ''), (c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c))
    .join('')
    .trim()
    .slice(0, max);

/** Filters to playable, public, embeddable, non-live videos and shapes the response. */
export function shapeVideos(items, orderedIds = []) {
  const rank = new Map(orderedIds.map((id, i) => [id, i]));
  const seenTitles = new Set();
  const out = [];
  for (const it of items) {
    if (!isValidVideoId(it?.id)) continue;
    if (it.status?.embeddable !== true || it.status?.privacyStatus !== 'public') continue;
    if (it.snippet?.liveBroadcastContent && it.snippet.liveBroadcastContent !== 'none') continue;
    if (blockedInPH(it.contentDetails?.regionRestriction)) continue;
    const seconds = parseDuration(it.contentDetails?.duration);
    if (seconds < MIN_SECONDS || seconds > MAX_SECONDS) continue;
    const title = clean(it.snippet?.title, 150);
    if (!title) continue;
    const titleKey = title.toLowerCase().replace(/\W+/g, ' ');
    if (seenTitles.has(titleKey)) continue;
    seenTitles.add(titleKey);
    out.push({
      id: it.id,
      title,
      channel: clean(it.snippet?.channelTitle, 80),
      publishedAt: clean(it.snippet?.publishedAt, 30),
      durationSeconds: seconds,
      madeForKids: it.status?.madeForKids === true,
      watchUrl: `https://www.youtube.com/watch?v=${it.id}`,
    });
  }
  out.sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
  return out.slice(0, MAX_RESULTS);
}

export async function findVideos(query, lang, apiKey, fetchImpl = fetch) {
  const ids = await searchVideoIds(query, lang, apiKey, fetchImpl);
  const details = await fetchVideoDetails(ids, apiKey, fetchImpl);
  return shapeVideos(details, ids);
}
