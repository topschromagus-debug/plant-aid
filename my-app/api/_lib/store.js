// Firestore access for the scheduled function and the push endpoint (Admin SDK).
// tick.js depends only on the methods of this object, so tests can use an
// in-memory fake instead of Firebase.
//
// Idempotency: every write that must happen once uses a deterministic document
// id + create() (fails if it exists) inside a transaction or batch.

import { createHash } from 'node:crypto';
import { Timestamp, FieldValue } from 'firebase-admin/firestore';
import * as webpush from 'web-push';
import { getAdminDb, AdminConfigError } from './firebaseAdmin.js';
import { isPlantActive } from '../../src/algorithms/plantLifecycle.js';

const docId = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 28);
const snapData = (d) => ({ id: d.id, ...d.data() });

export function createAdminStore(db = getAdminDb()) {
  const alreadyExists = (err) => err?.code === 6 || /ALREADY_EXISTS|already exists/i.test(err?.message || '');

  return {
    // ── users / plants / tasks ────────────────────────────────
    async listUsers() {
      const snap = await db.collection('users').where('geoKey', '>', '').get();
      return snap.docs.map((d) => {
        const u = d.data();
        return {
          uid: d.id,
          settings: u.settings || {},
          tz: u.tz || 'Asia/Manila',
          lat: u.geo?.lat ?? null,
          lon: u.geo?.lon ?? null,
          geoKey: u.geoKey,
          weatherCheckedAt: u.weatherCheckedAt ?? null,
        };
      });
    },
    async markWeatherChecked(uid, now) {
      await db.collection('users').doc(uid).set({ weatherCheckedAt: Timestamp.fromDate(now) }, { merge: true });
    },
    async getPlants(uid) {
      const snap = await db.collection('userPlants').where('userId', '==', uid).get();
      return snap.docs.map(snapData).filter(isPlantActive);
    },
    async getPendingTasks(uid) {
      const snap = await db.collection('reminders').where('userId', '==', uid).where('completed', '==', false).get();
      return snap.docs.map(snapData).filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && t.status !== 'ARCHIVED');
    },

    // ── weather cache (shared by everyone in the same ~1 km cell) ──
    async getWeatherCache(geoKey) {
      const d = await db.collection('weatherCache').doc(docId(geoKey)).get();
      return d.exists ? d.data() : null;
    },
    async setWeatherCache(geoKey, data) {
      await db.collection('weatherCache').doc(docId(geoKey)).set({ geoKey, ...data }, { merge: true });
    },

    // ── schedule changes (atomic + idempotent) ────────────────
    /**
     * In one transaction: create the adjustment record (fails if it exists),
     * create the notification, and update the task — only if the task is
     * still pending and still at the date the decision was made for.
     * @returns {Promise<boolean>} true if applied
     */
    async applyAdjustment(uid, { task, patch, record, notification }) {
      const taskRef = db.collection('reminders').doc(task.id);
      const adjRef = db.collection('scheduleAdjustments').doc(docId(record.dedupeKey));
      const notifRef = notification ? db.collection('notifications').doc(notification.id) : null;
      try {
        return await db.runTransaction(async (tx) => {
          const [taskSnap, adjSnap] = await Promise.all([tx.get(taskRef), tx.get(adjRef)]);
          if (adjSnap.exists || !taskSnap.exists) return false;
          const t = taskSnap.data();
          if (t.userId !== uid || t.completed === true || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(t.status)) return false;
          const nowDue = t.reminderDate?.toMillis?.() ?? null;
          if (nowDue !== null && nowDue !== record.previousDate.getTime()) return false; // changed since we decided
          tx.create(adjRef, { ...record, createdAt: FieldValue.serverTimestamp() });
          tx.update(taskRef, patch);
          if (notifRef) tx.create(notifRef, { ...notification.doc, createdAt: FieldValue.serverTimestamp() });
          return true;
        });
      } catch (err) {
        if (alreadyExists(err)) return false;
        throw err;
      }
    },

    /**
     * Create a system task once (deterministic id) - and only while its plant is still active.
     * The plant is read inside the same transaction, so a plant archived a moment ago can not get a new task.
     */
    async createTaskOnce(uid, key, data) {
      const ref = db.collection('reminders').doc(docId(`${uid}:${key}`));
      const plantRef = data.userPlantId ? db.collection('userPlants').doc(data.userPlantId) : null;
      try {
        return await db.runTransaction(async (tx) => {
          const [existing, plant] = await Promise.all([tx.get(ref), plantRef ? tx.get(plantRef) : null]);
          if (existing.exists) return false;
          if (plantRef && (!plant.exists || plant.data().userId !== uid || !isPlantActive({ id: plant.id, ...plant.data() }))) return false;
          tx.create(ref, { ...data, userId: uid, createdAt: Timestamp.now() });
          return true;
        });
      } catch (err) {
        if (alreadyExists(err)) return false;
        throw err;
      }
    },
    async getTask(taskId) {
      const d = await db.collection('reminders').doc(taskId).get();
      return d.exists ? { id: d.id, ...d.data() } : null;
    },
    async markTask(taskId, patch) {
      await db.collection('reminders').doc(taskId).update(patch);
    },

    // ── notifications (in-app history, independent of push delivery) ──
    async createNotificationOnce(notification) {
      try {
        await db.collection('notifications').doc(notification.id).create({ ...notification.doc, createdAt: FieldValue.serverTimestamp() });
        return true;
      } catch (err) {
        if (alreadyExists(err)) return false;
        throw err;
      }
    },
    async updateNotification(id, patch) {
      await db.collection('notifications').doc(id).update(patch);
    },
    async getPendingPushes(limit = 50) {
      const snap = await db.collection('notifications').where('pushStatus', '==', 'pending').limit(limit).get();
      return snap.docs.map(snapData);
    },

    // ── devices ───────────────────────────────────────────────
    async getDevices(uid) {
      const snap = await db.collection('users').doc(uid).collection('devices').get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async getDeviceByToken(uid, token) {
      const d = await db.collection('users').doc(uid).collection('devices').doc(docId(token)).get();
      return d.exists ? { id: d.id, ...d.data() } : null;
    },
    /** One record per token (no duplicates). registeredAt is set once; lastRegisteredAt/lastSeenAt on every call. */
    async registerDevice(uid, token, meta = {}, max = 10) {
      const col = db.collection('users').doc(uid).collection('devices');
      const id = docId(token);
      const ref = col.doc(id);
      const existing = await ref.get();
      const now = Timestamp.now();
      const base = { token, deviceId: id, ...meta, status: 'active', lastRegisteredAt: now, lastSeenAt: now };
      if (existing.exists) await ref.set(base, { merge: true });
      else await ref.set({ ...base, registeredAt: now, createdAt: now });
      const all = await col.get();
      if (all.size > max) {
        const oldest = all.docs
          .map((d) => ({ ref: d.ref, at: d.data().lastSeenAt?.toMillis?.() ?? 0, id: d.id }))
          .filter((d) => d.id !== id)
          .sort((a, b) => a.at - b.at)
          .slice(0, all.size - max);
        await Promise.all(oldest.map((d) => d.ref.delete()));
      }
      return id;
    },
    // ── push tests (users/{uid}/pushTests, written only by the server) ──
    async createPushTest(uid, id, data) {
      await db.collection('users').doc(uid).collection('pushTests').doc(id).create({ ...data, userId: uid, requestedAt: Timestamp.now() });
    },
    async getPushTest(uid, id) {
      const d = await db.collection('users').doc(uid).collection('pushTests').doc(id).get();
      return d.exists ? { id: d.id, ...d.data() } : null;
    },
    async updatePushTest(uid, id, patch) {
      await db.collection('users').doc(uid).collection('pushTests').doc(id).set(patch, { merge: true });
    },
    /** Atomically take a scheduled test so two executions can never both send it. */
    async claimPushTest(uid, id) {
      const ref = db.collection('users').doc(uid).collection('pushTests').doc(id);
      return db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists || s.data().status !== 'scheduled') return false;
        tx.update(ref, { status: 'submitting' });
        return true;
      });
    },
    async getLatestPushTest(uid) {
      const snap = await db.collection('users').doc(uid).collection('pushTests').orderBy('requestedAt', 'desc').limit(1).get();
      return snap.empty ? null : snapData(snap.docs[0]);
    },
    async removeDevice(uid, deviceId) {
      await db.collection('users').doc(uid).collection('devices').doc(deviceId).delete();
    },
    async removeDeviceByToken(uid, token) {
      await db.collection('users').doc(uid).collection('devices').doc(docId(token)).delete();
    },
    async getUserSettings(uid) {
      const d = await db.collection('users').doc(uid).get();
      return d.exists ? d.data().settings || {} : {};
    },
    async getPlantOwner(plantId) {
      const d = await db.collection('userPlants').doc(plantId).get();
      return d.exists ? { id: d.id, ...d.data() } : null;
    },
    /** Start permanent deletion: from now on the plant counts as inactive everywhere (scheduler, weather, push). */
    async markPlantDeleting(plantId) {
      await db.collection('userPlants').doc(plantId).set({ status: 'ARCHIVED', archived: true, deletionState: 'DELETING', deletionStartedAt: Timestamp.now() }, { merge: true });
    },
    /** Delete up to `limit` documents matching the filters. Returns how many were deleted. */
    async deleteWhere(col, filters, limit = 400) {
      let q = db.collection(col);
      for (const [field, op, value] of filters) q = q.where(field, op, value);
      const snap = await q.limit(limit).get();
      if (snap.empty) return 0;
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      return snap.size;
    },
    async deletePlant(plantId) {
      await db.collection('userPlants').doc(plantId).delete();
    },

    // ── single-flight lock so overlapping scheduler calls cannot double-process ──
    async acquireLock(now, ttlMs) {
      const ref = db.collection('system').doc('cronLock');
      const holder = `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
      const ok = await db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        const until = s.exists ? s.data().until?.toMillis?.() ?? 0 : 0;
        if (until > now.getTime()) return false;
        tx.set(ref, { holder, until: Timestamp.fromMillis(now.getTime() + ttlMs) });
        return true;
      });
      return ok ? holder : null;
    },
    async releaseLock(holder) {
      const ref = db.collection('system').doc('cronLock');
      await db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        if (s.exists && s.data().holder === holder) tx.set(ref, { holder: null, until: Timestamp.fromMillis(0) });
      });
    },
    async recordRun(summary) {
      await db.collection('system').doc('lastCronRun').set({ ...summary, at: FieldValue.serverTimestamp() });
    },
  };
}

/**
 * Native Web Push sender (web-push + VAPID). A device's `token` is its subscription endpoint; the encryption
 * keys are read from the device record. Returns one result per token so callers can clean up dead devices.
 * Result codes are `push/<http status>` (or `push/network`, `push/legacy`).
 */
/** Tolerate the common copy/paste slips: surrounding quotes/spaces and a leading "NAME=". */
function cleanEnv(raw, name) {
  let v = String(raw ?? '').trim().replace(/^["']|["']$/g, '').trim();
  if (v.toUpperCase().startsWith(`${name}=`)) v = v.slice(name.length + 1).trim().replace(/^["']|["']$/g, '');
  return v;
}
const b64urlLen = (v) => (/^[A-Za-z0-9_-]+$/.test(v) ? Buffer.from(v, 'base64url').length : -1);

/** What is wrong with the VAPID configuration (names only, never values). Empty = fine. */
export function vapidProblems(env = process.env) {
  const out = [];
  const pub = cleanEnv(env.VAPID_PUBLIC_KEY, 'VAPID_PUBLIC_KEY');
  const priv = cleanEnv(env.VAPID_PRIVATE_KEY, 'VAPID_PRIVATE_KEY');
  if (!pub) out.push('VAPID_PUBLIC_KEY is missing');
  else if (b64urlLen(pub) !== 65) out.push('VAPID_PUBLIC_KEY is not a valid key (copy only the value)');
  if (!priv) out.push('VAPID_PRIVATE_KEY is missing');
  else if (b64urlLen(priv) !== 32) out.push('VAPID_PRIVATE_KEY is not a valid key (copy only the value)');
  return out;
}

export function createPushSender({ env = process.env, lib = webpush } = {}) {
  const problems = vapidProblems(env);
  if (problems.length) throw new AdminConfigError(problems.join('; '));
  const publicKey = cleanEnv(env.VAPID_PUBLIC_KEY, 'VAPID_PUBLIC_KEY');
  const privateKey = cleanEnv(env.VAPID_PRIVATE_KEY, 'VAPID_PRIVATE_KEY');
  const subject = cleanEnv(env.VAPID_SUBJECT, 'VAPID_SUBJECT') || `https://${env.VERCEL_PROJECT_PRODUCTION_URL || 'plant-aid-sandy.vercel.app'}`;
  const vapidDetails = { subject, publicKey, privateKey };
  return {
    publicKey,
    /** @returns {Promise<Array<{token:string, ok:boolean, code?:string}>>} */
    async send(tokens, { title, body, url, tag, kind, notificationId, silent, testId, priority }, devices = []) {
      if (!tokens.length) return [];
      // data-only JSON: our service worker shows the notification, so it looks the same whether the page is open, in the background or closed.
      const payload = JSON.stringify({ title, body, url: url || '/dashboard', tag: tag || notificationId || kind || 'plantaid', kind: kind || '', notificationId: notificationId || '', silent: silent ? '1' : '', testId: testId || '', ts: Date.now() });
      return Promise.all(tokens.map(async (token) => {
        const dev = devices.find((d) => d.token === token);
        if (!dev?.keys?.p256dh || !dev?.keys?.auth) return { token, ok: false, code: 'push/legacy' }; // old FCM-era record: cannot be used
        try {
          await lib.sendNotification({ endpoint: token, keys: dev.keys }, payload, { vapidDetails, TTL: 86400, urgency: priority === 'info' || priority === 'advisory' ? 'normal' : 'high', timeout: 10000 });
          return { token, ok: true };
        } catch (err) {
          return { token, ok: false, code: err?.statusCode ? `push/${err.statusCode}` : 'push/network' };
        }
      }));
    },
  };
}
