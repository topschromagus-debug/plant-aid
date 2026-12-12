// Firestore access for the scheduled function and the push endpoint (Admin SDK).
// tick.js depends only on the methods of this object, so tests can use an
// in-memory fake instead of Firebase.
//
// Idempotency: every write that must happen once uses a deterministic document
// id + create() (fails if it exists) inside a transaction or batch.

import { createHash } from 'node:crypto';
import { Timestamp, FieldValue } from 'firebase-admin/firestore';
import { getAdminDb, getAdminMessaging } from './firebaseAdmin.js';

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
        };
      });
    },
    async getPlants(uid) {
      const snap = await db.collection('userPlants').where('userId', '==', uid).get();
      return snap.docs.map(snapData).filter((p) => !p.archived);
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

    /** Create a system task once (deterministic id). */
    async createTaskOnce(uid, key, data) {
      try {
        await db.collection('reminders').doc(docId(`${uid}:${key}`)).create({ ...data, userId: uid, createdAt: Timestamp.now() });
        return true;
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
    async registerDevice(uid, token, meta = {}, max = 10) {
      const col = db.collection('users').doc(uid).collection('devices');
      const id = docId(token);
      await col.doc(id).set({ token, ...meta, lastSeenAt: Timestamp.now(), createdAt: FieldValue.serverTimestamp() }, { merge: true });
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

/** FCM sender. Returns one result per token so callers can clean up dead tokens. */
export function createFcmSender(messaging = getAdminMessaging()) {
  return {
    /** @returns {Promise<Array<{token:string, ok:boolean, code?:string}>>} */
    async send(tokens, { title, body, url, tag, kind, notificationId, silent }) {
      if (!tokens.length) return [];
      const res = await messaging.sendEachForMulticast({
        tokens,
        // data-only: our service worker shows the notification, so it looks the same
        // whether the page is open, in the background or closed.
        data: { title, body, url: url || '/dashboard', tag: tag || notificationId || kind || 'plantaid', kind: kind || '', notificationId: notificationId || '', silent: silent ? '1' : '' },
        webpush: { headers: { Urgency: 'high', TTL: '86400' } },
      });
      return res.responses.map((r, i) => ({ token: tokens[i], ok: r.success, code: r.error?.code }));
    },
  };
}
