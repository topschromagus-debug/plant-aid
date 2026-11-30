// Small in-memory cache + in-flight de-duplication + daily search budget.
// Serverless instances are ephemeral, so the HTTP Cache-Control header
// (Vercel CDN s-maxage) is the main cross-user cache; this layer covers warm
// instances and prevents duplicate concurrent upstream searches.

const MAX_ENTRIES = 200;
const store = new Map();
const inflight = new Map();

export function getCached(key, now = Date.now()) {
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.exp <= now) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

export function setCached(key, value, ttlMs, now = Date.now()) {
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value);
  store.set(key, { value, exp: now + ttlMs });
}

export function dedupe(key, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const p = Promise.resolve()
    .then(fn)
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// ── Quota protection ────────────────────────────────────────
let budgetDay = '';
let budgetUsed = 0;
let breakerUntil = 0;

export function consumeSearchBudget(limit, now = Date.now()) {
  if (now < breakerUntil) return false;
  const day = new Date(now).toISOString().slice(0, 10);
  if (day !== budgetDay) {
    budgetDay = day;
    budgetUsed = 0;
  }
  if (budgetUsed >= limit) return false;
  budgetUsed += 1;
  return true;
}

/** Called when YouTube reports quota exhaustion: stop calling for a while. */
export function tripQuotaBreaker(ms = 60 * 60 * 1000, now = Date.now()) {
  breakerUntil = now + ms;
}

export function resetForTests() {
  store.clear();
  inflight.clear();
  budgetDay = '';
  budgetUsed = 0;
  breakerUntil = 0;
}
