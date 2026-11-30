// Per-user sliding-window rate limiter (in-memory, best-effort per instance).

const hits = new Map();

export function checkRate(key, { limit = 20, windowMs = 60_000, now = Date.now() } = {}) {
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 2000) {
    for (const [k, v] of hits) {
      if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    }
  }
  return true;
}

export function resetRateForTests() {
  hits.clear();
}
