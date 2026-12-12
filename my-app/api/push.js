// POST /api/push — device registration and user-triggered notifications.
//
//   { action: 'register',   token, platform }   save this device's FCM token for the signed-in user
//   { action: 'unregister', token }             remove it (called on logout / when push is turned off)
//   { action: 'test' }                          send a test push to the user's registered devices
//   { action: 'notify', kind: 'plant_health', plantId, symptom, scanId }
//
// Tokens are written only here, with the Admin SDK, after the Firebase ID
// token has been verified, so a user can never attach a token to someone
// else's account. Firestore rules deny all client writes to devices.

import { requireUser, readJson, send, methodGuard } from './_lib/http.js';
import { AdminConfigError } from './_lib/firebaseAdmin.js';
import { createAdminStore, createFcmSender } from './_lib/store.js';
import { makeSendContext, makeNotification, emit, dispatchPush } from './_lib/tick.js';
import { messageForHealth } from '../src/algorithms/notificationPolicy.js';

const TOKEN_RE = /^[A-Za-z0-9_:\-.]{80,4096}$/;

export default async function handler(req, res, deps = {}) {
  if (!methodGuard(req, res, ['POST'])) return;
  const uid = await requireUser(req, res, { limit: 20, bucket: 'push' });
  if (!uid) return;

  let body;
  try {
    body = await readJson(req, 64_000);
  } catch {
    return send(res, 400, { error: 'invalid_json' });
  }

  try {
    const store = deps.store || createAdminStore();

    switch (body.action) {
      case 'register': {
        if (typeof body.token !== 'string' || !TOKEN_RE.test(body.token)) return send(res, 400, { error: 'invalid_token' });
        const id = await store.registerDevice(uid, body.token, {
          platform: String(body.platform || '').slice(0, 40),
          ua: String(req.headers['user-agent'] || '').slice(0, 200),
        });
        return send(res, 200, { ok: true, deviceId: id });
      }
      case 'unregister': {
        if (typeof body.token !== 'string' || !TOKEN_RE.test(body.token)) return send(res, 400, { error: 'invalid_token' });
        await store.removeDeviceByToken(uid, body.token);
        return send(res, 200, { ok: true });
      }
      case 'test': {
        const push = deps.push || createFcmSender();
        const settings = await store.getUserSettings(uid);
        const devices = await store.getDevices(uid);
        if (!devices.length) return send(res, 200, { ok: false, reason: 'no_devices' });
        const ctx = makeSendContext(store, push);
        const notif = makeNotification({
          uid, kind: 'test', ref: uid, slot: String(Date.now()),
          title: 'PlantAid test notification', body: 'If you can read this on your device, push notifications are working.', url: '/settings',
        });
        await store.createNotificationOnce(notif);
        const status = await dispatchPush(ctx, uid, settings, notif);
        return send(res, 200, { ok: status === 'accepted_by_fcm', status, devices: devices.length });
      }
      case 'notify': {
        if (body.kind !== 'plant_health') return send(res, 400, { error: 'invalid_kind' });
        const plant = typeof body.plantId === 'string' ? await store.getPlantOwner(body.plantId) : null;
        if (!plant || plant.userId !== uid) return send(res, 403, { error: 'forbidden' });
        const m = messageForHealth({ plantName: plant.nickname || plant.commonName, symptom: String(body.symptom || '').slice(0, 60), userPlantId: plant.id });
        const push = deps.push || createFcmSender();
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
