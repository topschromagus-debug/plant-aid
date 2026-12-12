// ============================================================
// geminiModels.js  (pure — no Firebase, testable with node --test)
// Which Gemini model to try next, and clear error messages.
//
// - Models that answered 404 (name not available for this key) are
//   skipped for the rest of the session.
// - Models that hit their limit (429) or were busy (500/503) rest
//   for a short time, so the next scan does not waste calls on them.
// - If every listed model is missing (404), the app asks Google which
//   models this key CAN use (ListModels) and tries those.
// ============================================================

// Cheapest / highest free limits first.
export const DEFAULT_GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
  'gemini-3-flash-preview',
];

const REST_MS = {
  notfound: 24 * 60 * 60 * 1000, // skip for the session
  quota:    60 * 1000,
  rate:     60 * 1000,
  busy:     20 * 1000,
};

/** Map an HTTP status + response body to a short kind. */
export function classifyGeminiError(status, bodyText = '') {
  const body = String(bodyText || '').toLowerCase();
  if (status === 404) return 'notfound';
  if (status === 500 || status === 503 || status === 502 || status === 504) return 'busy';
  if (status === 429) {
    // Daily / free-tier quota vs. per-minute rate limit
    if (/per ?day|perday|requests_per_day|daily/.test(body)) return 'quota';
    return 'rate';
  }
  if (status === 401 || status === 403) return 'key';
  if (status === 400 && /api key not valid|api_key_invalid|invalid api key/.test(body)) return 'key';
  return 'other';
}

/** Skippable kinds: try the next model. */
export function isSkippable(kind) {
  return kind === 'notfound' || kind === 'quota' || kind === 'rate' || kind === 'busy';
}

/** Seconds Google asks us to wait (RetryInfo.retryDelay, e.g. "23s"), or null. */
export function parseRetryDelaySeconds(bodyText = '') {
  const m = String(bodyText || '').match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  return m ? Math.ceil(Number(m[1])) : null;
}

/** Creates the per-session memory of resting models. */
export function createModelTracker() {
  const restUntil = new Map(); // model -> timestamp
  let discovered = null;       // models found via ListModels

  return {
    /** Models to try now, in order. Never empty. */
    order(list = DEFAULT_GEMINI_MODELS, now = Date.now()) {
      const all = [...new Set([...(discovered || []), ...list])];
      const ready = all.filter((m) => !(restUntil.get(m) > now));
      if (ready.length) return ready;
      // Everything is resting: try the ones that are not missing (404).
      const notMissing = all.filter((m) => (restUntil.get(m) ?? 0) - now < REST_MS.notfound / 2);
      return notMissing.length ? notMissing : all;
    },
    rest(model, kind, now = Date.now(), retrySeconds = null) {
      const base = REST_MS[kind];
      if (!base) return;
      const ms = retrySeconds ? Math.max(retrySeconds * 1000, 5000) : base;
      restUntil.set(model, now + (kind === 'notfound' ? base : ms));
    },
    setDiscovered(models) {
      discovered = Array.isArray(models) && models.length ? models : null;
    },
    get discovered() { return discovered; },
  };
}

/**
 * From a ListModels response, keep the text Flash models that support
 * generateContent (skip image, audio, TTS, live, embedding models).
 */
export function pickModelsFromList(listJson) {
  const models = Array.isArray(listJson?.models) ? listJson.models : [];
  return models
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter((name) => /^gemini-.*flash/.test(name))
    .filter((name) => !/(image|tts|audio|live|embedding|transcribe|translate|robotics|computer-use|thinking-exp)/.test(name))
    .sort((a, b) => {
      // lite first, then by version (higher first)
      const lite = (n) => (n.includes('lite') ? 0 : 1);
      if (lite(a) !== lite(b)) return lite(a) - lite(b);
      return b.localeCompare(a, undefined, { numeric: true });
    });
}

/** One clear message for the user when every model failed. */
export function friendlyGeminiError(attempts = []) {
  const kinds = attempts.map((a) => a.kind);
  const detail = attempts.map((a) => `${a.model}: ${a.status}`).join(', ');
  let msg;
  if (kinds.length && kinds.every((k) => k === 'notfound')) {
    msg = 'None of the Gemini models are available for this API key. The app owner needs to set a valid GEMINI_API_KEY on the server (new keys: aistudio.google.com).';
  } else if (kinds.includes('quota')) {
    msg = 'The free Gemini limit for today is used up on this API key. Try again tomorrow, or the app owner can use another key.';
  } else if (kinds.includes('rate')) {
    msg = 'Gemini is getting too many requests from the server. Please wait 1 minute and try again.';
  } else if (kinds.includes('busy')) {
    msg = 'Gemini is busy right now. Please wait a minute and try again.';
  } else {
    msg = 'Gemini is not available right now. Please wait a minute and try again.';
  }
  return detail ? `${msg} (${detail})` : msg;
}

/** Short message for a Plant.id failure. */
export function friendlyPlantIdError(status, bodyText = '') {
  const body = String(bodyText || '').toLowerCase();
  if (status === 429 && /credit/.test(body)) {
    return 'Plant.id: no credits left on this API key';
  }
  if (status === 429) return 'Plant.id: too many requests, wait a minute';
  if (status === 401 || status === 403) return 'Plant.id: the API key is not valid';
  return `Plant.id error ${status}`;
}
