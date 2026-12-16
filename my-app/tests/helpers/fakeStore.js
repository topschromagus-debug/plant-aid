// In-memory stand-in for api/_lib/store.js with the same semantics that matter:
// create-if-absent, "task changed since decision" checks, locks.

import { isPlantActive } from '../../src/algorithms/plantLifecycle.js';

const ms = (v) => (v?.getTime ? v.getTime() : v?.toMillis ? v.toMillis() : v ?? null);
const clone = (o) => structuredClone(o);

export function createFakeStore({ users = [], plants = [], tasks = [], devices = {}, weatherCache = {} } = {}) {
  const s = {
    users: clone(users),
    plants: clone(plants),
    tasks: new Map(tasks.map((t) => [t.id, clone(t)])),
    notifications: new Map(),
    adjustments: new Map(),
    devices: clone(devices), // uid -> [{id, token}]
    weatherCache: clone(weatherCache),
    pushTests: {}, // uid -> Map(id -> record)
    lock: null,
    runs: [],
    calls: { getWeatherCache: 0 },
  };

  const keyOf = (k) => k; // deterministic ids are passed in already

  return {
    state: s,
    async listUsers() { return s.users.map((u) => ({ settings: {}, tz: 'Asia/Manila', ...u })); },
    async markWeatherChecked(uid, now) { const u = s.users.find((x) => x.uid === uid); if (u) u.weatherCheckedAt = now; },
    async getPlants(uid) { return s.plants.filter((p) => p.userId === uid && isPlantActive(p)).map(clone); },
    async getPendingTasks(uid) {
      return [...s.tasks.values()].filter((t) => t.userId === uid && t.completed !== true && !['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(t.status)).map(clone);
    },
    async getWeatherCache(k) { s.calls.getWeatherCache += 1; return s.weatherCache[k] ? clone(s.weatherCache[k]) : null; },
    async setWeatherCache(k, data) { s.weatherCache[k] = { ...(s.weatherCache[k] || {}), geoKey: k, ...clone(data) }; },
    async applyAdjustment(uid, { task, patch, record, notification }) {
      const id = keyOf(record.dedupeKey);
      if (s.adjustments.has(id)) return false;
      const t = s.tasks.get(task.id);
      if (!t || t.userId !== uid || t.completed === true || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(t.status)) return false;
      if (ms(t.reminderDate) !== record.previousDate.getTime()) return false;
      s.adjustments.set(id, clone(record));
      Object.assign(t, clone(patch));
      if (notification) {
        if (s.notifications.has(notification.id)) return false;
        s.notifications.set(notification.id, clone(notification.doc));
      }
      return true;
    },
    async createTaskOnce(uid, key, data) {
      const id = `auto_${uid}_${key}`;
      if (s.tasks.has(id)) return false;
      if (data.userPlantId) {
        const plant = s.plants.find((p) => p.id === data.userPlantId);
        if (!plant || plant.userId !== uid || !isPlantActive(plant)) return false; // plant archived / deleted: no new task
      }
      s.tasks.set(id, { id, userId: uid, ...clone(data) });
      return true;
    },
    async getPlantOwner(id) { const p = s.plants.find((x) => x.id === id); return p ? clone(p) : null; },
    async markPlantDeleting(id) { const p = s.plants.find((x) => x.id === id); if (p) Object.assign(p, { status: 'ARCHIVED', archived: true, deletionState: 'DELETING' }); },
    async deleteWhere(col, filters, limit = 400) {
      const matches = (d) => filters.every(([f, , v]) => d[f] === v);
      const keys = { reminders: s.tasks, notifications: s.notifications, scheduleAdjustments: s.adjustments };
      let n = 0;
      if (keys[col]) {
        for (const [k, d] of [...keys[col].entries()]) { if (n >= limit) break; if (matches(d)) { keys[col].delete(k); n += 1; } }
      } else {
        const list = (s.extra = s.extra || {})[col] || [];
        const keep = []; for (const d of list) { if (n < limit && matches(d)) n += 1; else keep.push(d); }
        s.extra[col] = keep;
      }
      return n;
    },
    async deletePlant(id) { s.plants = s.plants.filter((p) => p.id !== id); },
    async getTask(id) { const t = s.tasks.get(id); return t ? clone(t) : null; },
    async markTask(id, patch) { Object.assign(s.tasks.get(id), clone(patch)); },
    async createNotificationOnce(n) {
      if (s.notifications.has(n.id)) return false;
      s.notifications.set(n.id, clone(n.doc));
      return true;
    },
    async updateNotification(id, patch) { Object.assign(s.notifications.get(id), clone(patch)); },
    async getPendingPushes() {
      return [...s.notifications.entries()].filter(([, d]) => d.pushStatus === 'pending').map(([id, d]) => ({ id, ...clone(d) }));
    },
    async getDevices(uid) { return clone(s.devices[uid] || []); },
    async getDeviceByToken(uid, token) { return clone((s.devices[uid] || []).find((d) => d.token === token) || null); },
    async registerDevice(uid, token, meta = {}) {
      const list = (s.devices[uid] = s.devices[uid] || []);
      const found = list.find((d) => d.token === token);
      if (found) Object.assign(found, meta, { lastRegisteredAt: new Date() });
      else list.push({ id: `dev${list.length + 1}`, token, ...meta, status: 'active', registeredAt: new Date(), lastRegisteredAt: new Date() });
      return (found || list[list.length - 1]).id;
    },
    async removeDeviceByToken(uid, token) { s.devices[uid] = (s.devices[uid] || []).filter((d) => d.token !== token); },
    async createPushTest(uid, id, data) {
      const m = (s.pushTests[uid] = s.pushTests[uid] || new Map());
      if (m.has(id)) throw new Error('exists');
      m.set(id, { ...clone(data), userId: uid, requestedAt: new Date(data.requestedAt || Date.now()) });
    },
    async getPushTest(uid, id) { const t = s.pushTests[uid]?.get(id); return t ? { id, ...clone(t) } : null; },
    async updatePushTest(uid, id, patch) { Object.assign(s.pushTests[uid].get(id), patch); },
    async claimPushTest(uid, id) {
      const t = s.pushTests[uid]?.get(id);
      if (!t || t.status !== 'scheduled') return false;
      t.status = 'submitting';
      return true;
    },
    async getLatestPushTest(uid) {
      const all = [...(s.pushTests[uid]?.entries() || [])].map(([id, t]) => ({ id, ...clone(t) }));
      all.sort((a, b) => b.requestedAt - a.requestedAt);
      return all[0] || null;
    },
    async removeDevice(uid, id) { s.devices[uid] = (s.devices[uid] || []).filter((d) => d.id !== id); },
    async getUserSettings(uid) { return clone(s.users.find((u) => u.uid === uid)?.settings || {}); },
    async acquireLock(now, ttl) {
      if (s.lock && s.lock.until > now.getTime()) return null;
      s.lock = { holder: 'h', until: now.getTime() + ttl };
      return 'h';
    },
    async releaseLock() { s.lock = null; },
    async recordRun(r) { s.runs.push(r); },
  };
}

/** Records every push; `behave(token)` may return an error code to simulate failures. */
export function createFakePush(behave = () => null) {
  const sent = [];
  return {
    sent,
    async send(tokens, message) {
      sent.push({ tokens: [...tokens], message });
      return tokens.map((token) => {
        const code = behave(token, message);
        return code ? { token, ok: false, code } : { token, ok: true };
      });
    },
  };
}

export const rainyWeather = (over = {}) => ({
  current: { weatherId: 500, description: 'light rain', temp: 27, wind: 3, rain1h: 0.3, rainingNow: false },
  forecastList: [
    { dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.9, rain: { '3h': 9 }, weather: [{ id: 501 }], main: { temp: 27 }, wind: { speed: 4 } },
    { dt: Date.parse('2026-03-10T09:00:00Z') / 1000, pop: 0.8, rain: { '3h': 5 }, weather: [{ id: 501 }], main: { temp: 26 }, wind: { speed: 4 } },
  ],
  ...over,
});

export const dryWeather = (over = {}) => ({
  current: { weatherId: 800, description: 'clear sky', temp: 31, wind: 3, rain1h: 0, rainingNow: false },
  forecastList: [
    { dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.05, weather: [{ id: 800 }], main: { temp: 31 }, wind: { speed: 3 } },
    { dt: Date.parse('2026-03-10T09:00:00Z') / 1000, pop: 0.1, weather: [{ id: 801 }], main: { temp: 29 }, wind: { speed: 3 } },
  ],
  ...over,
});
