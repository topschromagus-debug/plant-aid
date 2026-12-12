// POST /api/push — Native Web Push: device subscriptions, push tests and plant-health notifications.
//
//   { action: 'config' }                             the PUBLIC VAPID key the browser subscribes with
//   { action: 'register',   subscription, platform } save this browser's push subscription for the signed-in user
//   { action: 'unregister', token }                  remove it (logout / push turned off); token = subscription endpoint
//   { action: 'status',     token? }                 real server + device + last-test status for diagnostics
//   { action: 'test',       token }                  send a real test push to THIS device
//   { action: 'test_delayed', token, delaySeconds }  schedule a test for later (runs server-side, app may be closed)
//   { action: 'test_weather', token, scenario }      send a clearly labelled SAMPLE weather alert (changes no schedule, creates no weather data)
//   { action: 'confirm',    testId, event }          record what the user/app observed about a test
//   { action: 'notify', kind: 'plant_health', plantId, symptom, scanId }
//
// Security: every action needs a verified Firebase ID token. Subscriptions are written only here (Admin SDK);
// Firestore rules deny all client writes to devices and pushTests. Endpoints must belong to a known browser
// push service. A test can only target a device registered to the CALLER (looked up under the caller's own
// uid), the content is fixed on the server, and requests are rate-limited with a per-account cooldown.
// Subscription endpoints and keys are never returned.

import { requireUser, readJson, send, methodGuard } from './_lib/http.js';
import { AdminConfigError } from './_lib/firebaseAdmin.js';
import { createAdminStore, createPushSender, vapidProblems } from './_lib/store.js';
import { isPushEndpoint, validateSubscription } from './_lib/subscription.js';
import { makeSendContext, makeNotification, emit } from './_lib/tick.js';
import { describeUserAgent } from './_lib/device.js';
import {
  allowedDelays, WEATHER_SCENARIOS, COOLDOWN_MS, cooldownReason, dispatchTest, expireIfStale, newTestId, publicTest,
} from './_lib/pushTests.js';
import { messageForHealth } from '../src/algorithms/notificationPolicy.js';

const CONFIRM_EVENTS = {
  received: 'receivedAt', // the app itself saw the push arrive (foreground relay)
  opened: 'openedAt', // the user tapped the notification
  confirmed: 'confirmedAt', // the user says it appeared
  not_received: 'notReceivedAt', // the user says it did not
};
const sleepReal = (ms) => new Promise((r) => setTimeout(r, ms));

async function defaultWaitUntil(promise) {
  try {
    const { waitUntil } = await import('@vercel/functions');
    waitUntil(promise);
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;
  const uid = await requireUser(req, res, { limit: 30, bucket: 'push' });
  if (!uid) return;

  let body;
  try {
    body = await readJson(req, 64_000);
  } catch {
    return send(res, 400, { error: 'invalid_json' });
  }

  const now = deps.now ? deps.now() : new Date();
  const validToken = isPushEndpoint(body.token); // the device key is its subscription endpoint

  try {
    const store = deps.store || createAdminStore();

    switch (body.action) {
      case 'config': {
        let publicKey = '';
        try { publicKey = (deps.push || createPushSender()).publicKey || ''; } catch (e) { if (!(e instanceof AdminConfigError)) throw e; }
        if (!publicKey) return send(res, 503, { error: 'vapid_not_configured' });
        return send(res, 200, { ok: true, publicKey });
      }

      case 'register': {
        const sub = validateSubscription(body.subscription);
        if (!sub) return send(res, 400, { error: 'invalid_subscription' });
        const { browser, os } = describeUserAgent(req.headers['user-agent']);
        const id = await store.registerDevice(uid, sub.endpoint, {
          keys: sub.keys,
          platform: String(body.platform || '').slice(0, 40),
          browser,
          os,
          ua: String(req.headers['user-agent'] || '').slice(0, 200),
        });
        return send(res, 200, { ok: true, deviceId: id });
      }

      case 'unregister': {
        if (!validToken) return send(res, 400, { error: 'invalid_token' });
        await store.removeDeviceByToken(uid, body.token);
        return send(res, 200, { ok: true });
      }

      case 'status': {
        // Reaching the database proves the server credentials work; building the sender proves the VAPID keys are set.
        let pushReady = true;
        try { (deps.push || createPushSender()); } catch (e) { if (e instanceof AdminConfigError) pushReady = false; else throw e; }
        const devices = await store.getDevices(uid);
        const device = validToken ? await store.getDeviceByToken(uid, body.token) : null;
        let latest = await store.getLatestPushTest(uid);
        latest = await expireIfStale(store, uid, latest, now);
        return send(res, 200, {
          ok: true,
          service: 'available',
          pushReady,
          pushProblems: pushReady ? [] : (deps.push ? [] : vapidProblems(deps.env || process.env)),
          deviceCount: devices.length,
          deviceRegistered: Boolean(device),
          device: device ? {
            status: device.status || 'active', platform: device.platform || null, browser: device.browser || null, os: device.os || null,
            registeredAt: device.registeredAt?.toDate?.().toISOString?.() ?? null,
            lastRegisteredAt: device.lastRegisteredAt?.toDate?.().toISOString?.() ?? null,
          } : null,
          delays: allowedDelays(deps.env || process.env),
          cooldownMs: COOLDOWN_MS,
          // how often the server scheduler (GitHub Actions / cron) really calls the tick; a user's choice can never be faster
          schedulerMinutes: Number((deps.env || process.env).PLANTAID_SCHEDULER_MINUTES) > 0 ? Number((deps.env || process.env).PLANTAID_SCHEDULER_MINUTES) : 30,
          lastTest: publicTest(latest),
        });
      }

      case 'test':
      case 'test_weather':
      case 'test_delayed': {
        if (!validToken) return send(res, 400, { error: 'token_required' });
        const device = await store.getDeviceByToken(uid, body.token); // looked up under the caller's own uid
        if (!device) return send(res, 409, { error: 'device_not_registered' });

        const delayed = body.action === 'test_delayed';
        const weatherTest = body.action === 'test_weather';
        if (weatherTest && !WEATHER_SCENARIOS.includes(body.scenario)) return send(res, 400, { error: 'invalid_scenario', allowed: WEATHER_SCENARIOS });
        const delays = allowedDelays(deps.env || process.env);
        const delaySeconds = Number(body.delaySeconds);
        if (delayed && !delays.includes(delaySeconds)) return send(res, 400, { error: 'invalid_delay', allowed: delays });

        const latest = await expireIfStale(store, uid, await store.getLatestPushTest(uid), now);
        const wait = cooldownReason(latest, now);
        if (wait) return send(res, 429, wait);

        const push = deps.push || createPushSender();
        const settings = await store.getUserSettings(uid);
        const id = newTestId(now);
        const base = { kind: delayed ? 'delayed' : weatherTest ? 'weather' : 'immediate', scenario: weatherTest ? body.scenario : null, deviceId: device.id, delaySeconds: delayed ? delaySeconds : null };

        if (!delayed) {
          await store.createPushTest(uid, id, { ...base, status: 'requested' });
          const test = await dispatchTest({ store, push, uid, settings, test: { id, ...base }, device, now });
          return send(res, 200, { ok: test.status === 'accepted_by_push_service', test: publicTest({ ...(await store.getPushTest(uid, id)), ...test }) });
        }

        const dueAt = new Date(now.getTime() + delaySeconds * 1000);
        await store.createPushTest(uid, id, { ...base, status: 'scheduled', dueAt });
        const run = async () => {
          await (deps.sleep || sleepReal)(Math.max(0, dueAt.getTime() - (deps.now ? deps.now() : new Date()).getTime()));
          // Only the first execution may send; a duplicate or late one finds the test already taken.
          if (!(await store.claimPushTest(uid, id))) return;
          await dispatchTest({ store, push, uid, settings, test: { id, ...base, dueAt }, device });
        };
        // The function keeps running after the response (waitUntil), so closing the app does not cancel it.
        const kept = deps.waitUntil ? (deps.waitUntil(run().catch(() => {})), true) : await defaultWaitUntil(run().catch(() => {}));
        if (!kept) await run().catch(() => {}); // no waitUntil available: finish before responding rather than silently drop it
        return send(res, 202, { ok: true, test: publicTest(await store.getPushTest(uid, id)) });
      }

      case 'confirm': {
        const field = CONFIRM_EVENTS[body.event];
        if (typeof body.testId !== 'string' || !/^t[a-z0-9]{4,30}$/.test(body.testId) || !field) return send(res, 400, { error: 'invalid_request' });
        const test = await store.getPushTest(uid, body.testId); // scoped to the caller's own tests
        if (!test) return send(res, 404, { error: 'not_found' });
        if (!test[field]) await store.updatePushTest(uid, body.testId, { [field]: now });
        return send(res, 200, { ok: true });
      }

      case 'notify': {
        if (body.kind !== 'plant_health') return send(res, 400, { error: 'invalid_kind' });
        const plant = typeof body.plantId === 'string' ? await store.getPlantOwner(body.plantId) : null;
        if (!plant || plant.userId !== uid) return send(res, 403, { error: 'forbidden' });
        const m = messageForHealth({ plantName: plant.nickname || plant.commonName, symptom: String(body.symptom || '').slice(0, 60), userPlantId: plant.id });
        const push = deps.push || createPushSender();
        const settings = await store.getUserSettings(uid);
        const ctx = makeSendContext(store, push);
        const notif = makeNotification({
          uid, kind: m.kind, ref: String(body.scanId || plant.id).slice(0, 60), slot: 'scan',
          title: m.title, body: m.body, url: m.url, extra: { plantId: plant.id },
        });
        const created = await emit(ctx, uid, settings, notif);
        return send(res, 200, { ok: true, created });
      }

      default:
        return send(res, 400, { error: 'invalid_action' });
    }
  } catch (err) {
    if (err instanceof AdminConfigError) return send(res, 503, { error: 'admin_not_configured' });
    console.error('[push] failed:', err?.code || err?.message);
    return send(res, 500, { error: 'push_failed' });
  }
}
