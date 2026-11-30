// Client for the /api/youtube proxy. The YouTube API key never reaches the browser:
// this only sends topic keys + the user's Firebase ID token to our own backend.
// Never throws — always resolves to { status, videos } so the page keeps working.

import { auth } from '../firebase/firebase';
import { isValidVideoId } from '../utils/youtube';

const ENDPOINT = '/api/youtube';
const TIMEOUT_MS = 12000;
const SESSION_TTL_MS = 30 * 60 * 1000;
const SESSION_PREFIX = 'plantaid.yt.v1.';
const inflight = new Map();

function readSession(key) {
  try {
    const raw = sessionStorage.getItem(SESSION_PREFIX + key);
    if (!raw) return null;
    const { exp, value } = JSON.parse(raw);
    return exp > Date.now() ? value : null;
  } catch {
    return null;
  }
}

function writeSession(key, value) {
  try {
    sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify({ exp: Date.now() + SESSION_TTL_MS, value }));
  } catch { /* storage full / disabled */ }
}

function sanitize(data) {
  const videos = Array.isArray(data?.videos)
    ? data.videos
        .filter((v) => v && isValidVideoId(v.id) && typeof v.title === 'string')
        .map((v) => ({
          id: v.id,
          title: v.title.slice(0, 150),
          channel: typeof v.channel === 'string' ? v.channel.slice(0, 80) : '',
          durationSeconds: Number(v.durationSeconds) || 0,
        }))
    : [];
  const status = typeof data?.status === 'string' ? data.status : 'unavailable';
  return { status: status === 'ok' && !videos.length ? 'empty' : status, videos };
}

async function request(query) {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) return { status: 'unavailable', videos: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ENDPOINT}?${query}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status === 429) return { status: 'rate_limited', videos: [] };
    const ctype = res.headers.get('content-type') || '';
    if (!ctype.includes('application/json')) return { status: 'unavailable', videos: [] };
    return sanitize(await res.json());
  } catch {
    return { status: 'network', videos: [] };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {{type:'topic'|'plant'|'disease', topic?:string, plant?:string, sci?:string, condition?:string, lang?:'en'|'fil'}} params
 * @returns {Promise<{status:string, videos:{id:string,title:string,channel:string,durationSeconds:number}[]}>}
 */
export function fetchVideoRecommendations(params) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) search.set(k, String(v));
  }
  search.sort();
  const query = search.toString();

  const cached = readSession(query);
  if (cached) return Promise.resolve(cached);

  if (inflight.has(query)) return inflight.get(query);
  const p = request(query)
    .then((result) => {
      if (result.status === 'ok') writeSession(query, result);
      return result;
    })
    .finally(() => inflight.delete(query));
  inflight.set(query, p);
  return p;
}
