// Server-controlled push TEST notifications (immediate and delayed).
//
// A test exercises the real pipeline: server -> Firebase Cloud Messaging -> the device's service
// worker -> an operating-system notification. The content is fixed here; the client can only pick
// WHICH of its own registered devices to test and (for the delayed test) how long to wait.
//
// Delivery stages are recorded on users/{uid}/pushTests/{id} (written only by the server):
//   requested -> scheduled (delayed only) -> submitted -> accepted_by_push_service | failed | skipped_pref
//   + client-observed events: receivedAt (the app saw the message), openedAt (the user tapped it),
//     confirmedAt / notReceivedAt (the user's own answer).
// "accepted_by_push_service" only means Firebase took the message. It is NOT proof that the phone showed it.

import { createHash } from 'node:crypto';
import { makeSendContext, makeNotification, dispatchPush } from './tick.js';

export const TEST_COPY = {
  immediate: {
    title: 'PlantAid Test Notification',
    body: 'Your PlantAid push notifications are working. You can now receive plant care reminders and weather alerts.',
  },
  // Weather TEST alerts are generated from WEATHER_TEST_BODIES below.
  delayed: {
    title: 'PlantAid Background Notification Test',
    body: 'If you received this while PlantAid was closed, background push delivery is working on this device.',
  },
};

export const COOLDOWN_MS = 15_000; // minimum time between test requests per account
export const STALE_AFTER_MS = 90_000; // a delayed test not sent this long after its due time is "expired"
const BASE_DELAYS = [15, 30, 45];

/**
 * Clearly labelled SAMPLE weather alerts. They are fixed on the server, change no schedule and create no weather data.
 * (The real rules produce their own wording; these only prove that a weather push reaches the device.)
 */
export const WEATHER_TEST_BODIES = {
  sunny: 'Sunny weather. Your outdoor plants may lose moisture faster today. Check the soil and water only if needed.',
  heat: 'High temperature. Check your outdoor plants for heat stress and soil moisture.',
  extreme_heat: 'Extreme heat. Your outdoor plants may need shade and a soil check today.',
  hot_dry: 'Hot and dry conditions. Your outdoor plants may dry out faster. Check the soil and water only if needed.',
  low_humidity: 'Low humidity. Dry air may affect humidity-sensitive plants. Check for dry leaf edges.',
  high_humidity: 'High humidity. Inspect susceptible plants for unusual spots and keep air moving.',
  forecast: 'Rain is expected today. Outdoor watering may need to be postponed.',
  unexpected: 'Rain was reported in your area. Eligible watering tasks may be adjusted.',
  heavy_rain: 'Heavy rainfall expected. Check pot drainage and protect delicate plants.',
  wind: 'Strong winds expected. Move vulnerable potted plants to shelter.',
  severe: 'Severe weather is expected. Outdoor plants may need protection if it is safe to do so.',
  cold: 'Unusually cool conditions. Protect temperature-sensitive plants.',
  recovery: 'Rainfall conditions have improved. Check the soil before completing a postponed watering task.',
  summary: "Today's plant care forecast: hot and sunny conditions. Check soil moisture for outdoor plants.",
};
export const WEATHER_SCENARIOS = Object.keys(WEATHER_TEST_BODIES);


/**
 * Delays the deployment can honour. A delayed test is executed by a serverless function that stays
 * alive until the due time (waitUntil), so it is bounded by that function's maxDuration (60 s in
 * vercel.json). 60 s is only offered when PUSH_TEST_MAX_DELAY says the project allows it.
 */
export function allowedDelays(env = process.env) {
  const max = Number(env.PUSH_TEST_MAX_DELAY);
  return Number.isFinite(max) && max >= 60 ? [...BASE_DELAYS, 60] : BASE_DELAYS;
}

const iso = (v) => {
  if (!v) return null;
  const d = typeof v.toDate === 'function' ? v.toDate() : v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** The part of a test record the client may see (no tokens, no internals). */
export function publicTest(t) {
  if (!t) return null;
  return {
    id: t.id,
    kind: t.kind,
    scenario: t.scenario ?? null,
    status: t.status,
    delaySeconds: t.delaySeconds ?? null,
    requestedAt: iso(t.requestedAt),
    dueAt: iso(t.dueAt),
    submittedAt: iso(t.submittedAt),
    acceptedAt: iso(t.acceptedAt),
    failedCode: t.failedCode || null,
    receivedAt: iso(t.receivedAt),
    openedAt: iso(t.openedAt),
    confirmedAt: iso(t.confirmedAt),
    notReceivedAt: iso(t.notReceivedAt),
  };
}

export function newTestId(now = new Date()) {
  return `t${now.getTime().toString(36)}${createHash('sha1').update(String(Math.random())).digest('hex').slice(0, 6)}`;
}

/** Why a new test cannot start right now, or null. */
export function cooldownReason(latest, now = new Date()) {
  if (!latest) return null;
  const requested = latest.requestedAt?.toMillis?.() ?? new Date(latest.requestedAt || 0).getTime();
  const since = now.getTime() - requested;
  if (since >= 0 && since < COOLDOWN_MS) return { error: 'cooldown', retryAfterMs: COOLDOWN_MS - since };
  if (latest.status === 'scheduled') {
    const due = latest.dueAt?.toMillis?.() ?? new Date(latest.dueAt || 0).getTime();
    if (due + STALE_AFTER_MS > now.getTime()) return { error: 'test_pending', retryAfterMs: Math.max(1000, due - now.getTime()) };
  }
  return null;
}

/** A scheduled test that the function never sent (it was stopped) must not linger or fire late. */
export async function expireIfStale(store, uid, test, now = new Date()) {
  if (!test || test.status !== 'scheduled') return test;
  const due = test.dueAt?.toMillis?.() ?? new Date(test.dueAt || 0).getTime();
  if (due + STALE_AFTER_MS > now.getTime()) return test;
  await store.updatePushTest(uid, test.id, { status: 'expired', failedCode: 'not_executed' });
  return { ...test, status: 'expired', failedCode: 'not_executed' };
}

/**
 * Send one test to ONE registered device and record every stage.
 * @returns {Promise<object>} the updated test record
 */
export async function dispatchTest({ store, push, uid, settings, test, device, now = new Date(), log = () => {} }) {
  const copy = test.kind === 'weather'
    ? { title: 'PlantAid Weather Test', body: `Test alert — ${WEATHER_TEST_BODIES[test.scenario] || WEATHER_TEST_BODIES.forecast}` }
    : TEST_COPY[test.kind] || TEST_COPY.immediate;
  await store.updatePushTest(uid, test.id, { status: 'submitted', submittedAt: new Date() });
  const ctx = makeSendContext(store, push, log);
  ctx.now = now;
  const notif = makeNotification({
    uid, kind: 'test', ref: test.id, slot: 'push',
    title: copy.title, body: copy.body, url: `/settings?pushTest=${test.id}`,
    extra: { testId: test.id },
  });
  await store.createNotificationOnce(notif);
  // Only the device the user is testing, never every device on the account.
  const status = await dispatchPush(ctx, uid, settings, notif, { tokens: [device.token], testId: test.id });
  const code = (ctx.lastFcmResults || []).find((r) => !r.ok)?.code || null;
  // A test must never be retried later by the scheduled sweep (it would arrive stale, on every device).
  if (status === 'pending') await store.updateNotification(notif.id, { pushStatus: 'failed' });
  const patch = status === 'accepted_by_push_service'
    ? { status: 'accepted_by_push_service', acceptedAt: new Date() }
    : { status: status === 'skipped_pref' ? 'skipped_pref' : 'failed', failedCode: code || status };
  await store.updatePushTest(uid, test.id, patch);
  return { ...test, ...patch };
}
