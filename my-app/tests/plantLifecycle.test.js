// Plant lifecycle (stop caring / restore / delete permanently): the pure rules, the scheduler's refusal to
// touch inactive plants, and the server-side permanent deletion. Fake store + fake push: this proves OUR
// logic. The Firestore rules and the browser flows are verified separately (see the report).
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  isPlantActive, isPlantArchived, activePlants, archivedPlants, archivePatch, restorePatch, cancelPatch,
  tasksToCancel, visibleTasks, isTaskOpen, planRestore, RESTORE_CHECK_AFTER_DAYS,
} from '../src/algorithms/plantLifecycle.js';
import { decideWeatherActions } from '../src/algorithms/weatherScheduling.js';
import { dueTasksToNotify } from '../src/algorithms/notificationPolicy.js';
import { plantsNeedingSchedule, wateringTasksToPostpone, careLog } from '../src/service/careLogic.js';
import { runTick } from '../api/_lib/tick.js';
import plantApi from '../api/plant.js';
import { cleanupSpecs, validPlantId } from '../api/_lib/plantCleanup.js';
import { resetRateForTests } from '../api/_lib/rateLimit.js';
import { createFakeStore, createFakePush, rainyWeather } from './helpers/fakeStore.js';

const NOW = new Date('2026-03-10T01:00:00Z'); // 09:00 in Manila
const plant = (o = {}) => ({ id: 'p1', userId: 'u1', nickname: 'Oregano', placement: 'outdoor', rainExposure: 'exposed', ...o });
const task = (o = {}) => ({
  id: 't1', userId: 'u1', userPlantId: 'p1', type: 'WATER', title: 'Water Oregano', auto: true, completed: false, status: 'PENDING',
  recurrenceDays: 3, reminderDate: new Date('2026-03-10T08:00:00+08:00'), ...o,
});

// ── pure rules ──────────────────────────────────────────────────────────────

test('lifecycle: records saved before this feature (no status) are ACTIVE; archived / deleting are not', () => {
  assert.equal(isPlantActive(plant()), true);
  assert.equal(isPlantActive(plant({ status: 'ACTIVE', archived: false })), true);
  assert.equal(isPlantActive(plant({ status: 'ARCHIVED' })), false);
  assert.equal(isPlantActive(plant({ archived: true })), false);
  assert.equal(isPlantActive(plant({ deletionState: 'DELETING' })), false); // being deleted is never schedulable
  assert.equal(isPlantActive(null), false);
  assert.equal(isPlantArchived(plant({ healthStatus: 'SICK' })), false); // sick is not archived
  const all = [plant(), plant({ id: 'p2', status: 'ARCHIVED' })];
  assert.deepEqual(activePlants(all).map((p) => p.id), ['p1']);
  assert.deepEqual(archivedPlants(all).map((p) => p.id), ['p2']);
});

test('lifecycle: archive keeps a real timestamp, restore records its own and keeps the last archive time', () => {
  const a = archivePatch(NOW);
  assert.deepEqual([a.status, a.archived, a.archivedAt], ['ARCHIVED', true, NOW]);
  const r = restorePatch(new Date('2026-06-10T00:00:00Z'), NOW);
  assert.deepEqual([r.status, r.archived, r.archivedAt, r.lastArchivedAt], ['ACTIVE', false, null, NOW]);
  assert.equal(r.restoredAt.toISOString(), '2026-06-10T00:00:00.000Z');
});

test('archiving cancels only OPEN tasks of THAT plant; completed history and other plants are untouched', () => {
  const tasks = [
    task({ id: 'open1' }),
    task({ id: 'open2', type: 'FERTILIZE' }),
    task({ id: 'done', completed: true, status: 'COMPLETED' }),
    task({ id: 'cancelled', status: 'CANCELLED' }),
    task({ id: 'other', userPlantId: 'p2' }),
    task({ id: 'note', userPlantId: '' }),
  ];
  assert.deepEqual(tasksToCancel(tasks, 'p1').map((t) => t.id), ['open1', 'open2']);
  const c = cancelPatch(NOW);
  assert.equal(c.status, 'CANCELLED');
  assert.equal(c.completed, undefined); // never marked as completed
  assert.equal(isTaskOpen({ ...task(), ...c }), false);
});

test('active views: cancelled tasks and tasks of archived plants are hidden; plain notes stay', () => {
  const plants = [plant(), plant({ id: 'p2', archived: true })];
  const tasks = [task({ id: 'a' }), task({ id: 'b', userPlantId: 'p2' }), task({ id: 'c', status: 'CANCELLED' }), task({ id: 'd', userPlantId: '' })];
  assert.deepEqual(visibleTasks(tasks, plants).map((t) => t.id), ['a', 'd']);
  assert.deepEqual(visibleTasks(tasks).map((t) => t.id), ['a', 'b', 'd']);
});

test('care logic: archived plants get no schedule; cancelled watering is never postponed; cancelled is not "next"', () => {
  assert.deepEqual(plantsNeedingSchedule([plant({ id: 'x', archived: true }), plant({ id: 'y' })], []).map((p) => p.id), ['y']);
  assert.equal(plantsNeedingSchedule([plant({ id: 'z', deletionState: 'DELETING' })], []).length, 0);
  const today = new Date('2026-03-10T08:00:00+08:00');
  assert.equal(wateringTasksToPostpone([task({ status: 'CANCELLED' })], today).length, 0);
  assert.equal(wateringTasksToPostpone([task()], today).length, 1);
  assert.equal(careLog([task({ status: 'CANCELLED' })], 'WATER').next, null);
});

// ── restore ─────────────────────────────────────────────────────────────────

const guide = { wateringFrequency: 3, fertilizerFrequency: 30, pests: ['Aphids'] };
const ARCHIVED_3_MONTHS_AGO = new Date('2025-12-10T00:00:00Z');
const NOW_R = new Date('2026-03-10T02:00:00Z'); // 10:00 Manila

test('restore after 3 months: one current schedule, nothing overdue, no backlog of old tasks', () => {
  const old = [
    task({ id: 'o1', status: 'CANCELLED', reminderDate: new Date('2026-01-01T00:00:00Z') }),
    task({ id: 'o2', status: 'CANCELLED', reminderDate: new Date('2026-02-01T00:00:00Z') }),
    task({ id: 'o3', status: 'CANCELLED', reminderDate: new Date('2026-02-20T00:00:00Z') }),
  ];
  const plan = planRestore({ plant: plant(), allTasks: old, guide, archivedAt: ARCHIVED_3_MONTHS_AGO, now: NOW_R });
  assert.equal(plan.skipped, null);
  assert.ok(plan.tasks.length <= 4, `a handful of tasks, not dozens (got ${plan.tasks.length})`);
  assert.equal(plan.tasks.filter((t) => t.type === 'WATER').length, 1);
  for (const t of plan.tasks) assert.ok(t.reminderDate >= NOW_R, `${t.title} is not overdue`);
  assert.equal(plan.needsCheck, true); // uncertain condition: asks for a soil check + new photo
  assert.ok(plan.tasks.some((t) => /soil and take a new photo/.test(t.title)));
});

test('restore soon after archiving: no inspection task; the last real watering sets the next one', () => {
  const lastWatered = new Date('2026-03-09T00:00:00Z');
  const history = [task({ id: 'w', completed: true, status: 'COMPLETED', completedAt: lastWatered })];
  const plan = planRestore({ plant: plant(), allTasks: history, guide, archivedAt: new Date('2026-03-08T00:00:00Z'), now: NOW_R });
  assert.equal(plan.needsCheck, false);
  const water = plan.tasks.find((t) => t.type === 'WATER');
  assert.ok(water.reminderDate >= NOW_R);
  assert.equal(RESTORE_CHECK_AFTER_DAYS, 14);
});

test('restoring twice never doubles the schedule', () => {
  const first = planRestore({ plant: plant(), allTasks: [], guide, archivedAt: ARCHIVED_3_MONTHS_AGO, now: NOW_R });
  assert.ok(first.tasks.length > 0);
  const created = first.tasks.map((t, i) => ({ ...t, id: `n${i}`, auto: true, completed: false, status: 'PENDING' }));
  const second = planRestore({ plant: plant(), allTasks: created, guide, archivedAt: ARCHIVED_3_MONTHS_AGO, now: NOW_R });
  assert.deepEqual([second.tasks.length, second.skipped], [0, 'already_scheduled']);
});

// ── scheduler / weather / notifications ─────────────────────────────────────

test('weather rules ignore an archived plant even if a stale open task still points at it', () => {
  const weather = { available: true, fetchedAt: NOW, current: { weatherId: 800, description: 'clear sky', temp: 37, humidity: 60, wind: 3 }, today: { pop: 5, rainMm: 0, isRainy: false, max: 37, min: 25, windMax: 3, humidityAvg: 60 }, tomorrow: { pop: 5, rainMm: 0, max: 33, min: 25, windMax: 3, humidityAvg: 65 } };
  const live = decideWeatherActions({ now: NOW, tz: 'Asia/Manila', tasks: [], plants: [plant()], weather });
  assert.ok(live.extraTasks.length > 0, 'sanity: an active outdoor plant gets a heat check');
  const gone = decideWeatherActions({ now: NOW, tz: 'Asia/Manila', tasks: [task()], plants: [plant({ status: 'ARCHIVED' })], weather });
  assert.deepEqual([gone.extraTasks.length, gone.alerts.length, gone.decisions.length], [0, 0, 0]);
});

test('due-task notifications skip cancelled tasks and tasks of archived plants', () => {
  const tasks = [task({ id: 'a' }), task({ id: 'b', status: 'CANCELLED' }), task({ id: 'c', userPlantId: 'p2' })];
  const out = dueTasksToNotify({ tasks, now: new Date('2026-03-10T09:00:00+08:00'), archivedPlantIds: new Set(['p2']) });
  assert.deepEqual(out.map((x) => x.task.id), ['a']);
});

function setup({ plants, tasks, push = createFakePush() }) {
  const store = createFakeStore({
    users: [{ uid: 'u1', geoKey: 'g', lat: 14.6, lon: 120.98, settings: {} }], plants, tasks,
    devices: { u1: [{ id: 'd1', token: 'tokA' }] },
  });
  const run = (now = NOW) => runTick({ store, push, now, fetchWeather: async ({ now: n }) => ({ ...rainyWeather(), fetchedAt: n }) });
  return { store, push, run };
}

test('scheduler run: an archived plant gets no rain adjustment, no notification and no push; an active plant still does', async () => {
  const archived = setup({ plants: [plant({ status: 'ARCHIVED', archived: true })], tasks: [task()] });
  const s1 = await archived.run();
  assert.equal(s1.adjustments, 0);
  assert.equal(archived.push.sent.length, 0);
  assert.equal(archived.store.state.notifications.size, 0);
  assert.equal(archived.store.state.tasks.get('t1').reminderDate.getTime(), task().reminderDate.getTime()); // untouched

  const active = setup({ plants: [plant()], tasks: [task()] });
  assert.equal((await active.run()).adjustments, 1);
  assert.equal(active.push.sent.length, 1);
});

test('scheduler run: one plant archived, the other keeps its reminders (no cross-plant effect)', async () => {
  const t = setup({
    plants: [plant({ id: 'p1', archived: true }), plant({ id: 'p2', nickname: 'Basil' })],
    tasks: [task({ id: 't1', userPlantId: 'p1' }), task({ id: 't2', userPlantId: 'p2', title: 'Water Basil' })],
  });
  const s = await t.run();
  assert.equal(s.adjustments, 1);
  assert.match(t.push.sent[0].message.body, /Basil/);
  assert.doesNotMatch(JSON.stringify(t.push.sent), /Oregano/);
});

test('scheduler cannot create a task for a plant archived a moment earlier (the check is part of the create)', async () => {
  const store = createFakeStore({ plants: [plant({ archived: true }), plant({ id: 'p2' })] });
  assert.equal(await store.createTaskOnce('u1', 'k1', { userPlantId: 'p1', title: 'Heat check' }), false);
  assert.equal(await store.createTaskOnce('u1', 'k2', { userPlantId: 'ghost', title: 'Heat check' }), false); // deleted plant
  assert.equal(await store.createTaskOnce('u1', 'k3', { userPlantId: 'p2', title: 'Heat check' }), true);
  assert.equal(await store.createTaskOnce('u1', 'k3', { userPlantId: 'p2', title: 'Heat check' }), false); // still once only
});

test('a push queued BEFORE the plant was archived is cancelled instead of sent; other plants still send', async () => {
  const t = setup({ plants: [plant({ id: 'p1', archived: true }), plant({ id: 'p2' })], tasks: [] });
  t.store.state.notifications.set('n_old', { userId: 'u1', kind: 'task_due', title: 'Water Oregano', body: 'x', url: '/plants/p1', pushStatus: 'pending', pushAttempts: 0, plantId: 'p1' });
  t.store.state.notifications.set('n_ok', { userId: 'u1', kind: 'task_due', title: 'Water Basil', body: 'x', url: '/plants/p2', pushStatus: 'pending', pushAttempts: 0, plantId: 'p2' });
  await t.run();
  assert.equal(t.store.state.notifications.get('n_old').pushStatus, 'cancelled');
  assert.notEqual(t.store.state.notifications.get('n_ok').pushStatus, 'cancelled');
  assert.equal(t.push.sent.filter((s) => /Oregano/.test(s.message.title)).length, 0);
  assert.equal(t.store.state.devices.u1.length, 1); // the user's push subscription is never removed
});

// ── permanent deletion (server) ─────────────────────────────────────────────

const realFetch = globalThis.fetch;
beforeEach(() => {
  process.env.FIREBASE_API_KEY = 'fb-public-key';
  resetRateForTests();
  globalThis.fetch = async (url) => {
    if (String(url).includes('identitytoolkit')) return new Response(JSON.stringify({ users: [{ localId: 'u1' }] }), { status: 200 });
    throw new Error(`unexpected network call to ${url}`);
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

function call(body, { token = 'good-token-123', deps } = {}) {
  const raw = body === undefined ? '' : JSON.stringify(body);
  const req = Object.assign(Readable.from(raw ? [Buffer.from(raw)] : []), { method: 'POST', url: '/', headers: token ? { authorization: `Bearer ${token}` } : {} });
  const res = { statusCode: 200, headers: {}, body: '', setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(t) { this.body = t ?? ''; } };
  return plantApi(req, res, deps).then(() => ({ status: res.statusCode, json: () => JSON.parse(res.body || 'null') }));
}

function deletionFixture() {
  const store = createFakeStore({
    plants: [plant({ id: 'p1', scanId: 's1' }), plant({ id: 'p2', nickname: 'Basil' }), plant({ id: 'x1', userId: 'someone-else' })],
    tasks: [task({ id: 't1' }), task({ id: 't2', userPlantId: 'p2' }), task({ id: 't3', userPlantId: 'x1', userId: 'someone-else' })],
    devices: { u1: [{ id: 'd1', token: 'tokA' }] },
  });
  store.state.notifications.set('n1', { userId: 'u1', plantId: 'p1', kind: 'task_due' });
  store.state.notifications.set('n2', { userId: 'u1', plantId: 'p2', kind: 'task_due' });
  store.state.notifications.set('n3', { userId: 'u1', plantIds: ['p1', 'p2'], kind: 'weather_alert' }); // shared by two plants
  store.state.adjustments.set('a1', { userId: 'u1', userPlantId: 'p1' });
  store.state.extra = {
    journals: [{ userId: 'u1', userPlantId: 'p1' }, { userId: 'u1', userPlantId: 'p2' }],
    plantPhotos: [{ userId: 'u1', userPlantId: 'p1' }],
    identificationHistory: [{ userId: 'u1', userPlantId: 'p1' }, { userId: 'u1', scanId: 's1' }, { userId: 'u1', userPlantId: 'p2' }],
    plantAnalysis: [{ userId: 'u1', scanId: 's1' }, { userId: 'u1', scanId: 's9' }],
    stageLogs: [{ userPlantId: 'p1' }, { userPlantId: 'p2' }],
    plants: [{ id: 'catalog1' }], // shared catalog is not even in the cleanup list
  };
  return store;
}

test('permanent delete: removes only this plant\'s records; other plants, other users, shared data and push devices stay', async () => {
  const store = deletionFixture();
  const r = await call({ action: 'delete', plantId: 'p1' }, { deps: { store } });
  assert.equal(r.status, 200);
  assert.equal(r.json().complete, true);
  assert.deepEqual(store.state.plants.map((p) => p.id).sort(), ['p2', 'x1']);
  assert.deepEqual([...store.state.tasks.keys()].sort(), ['t2', 't3']);
  assert.deepEqual([...store.state.notifications.keys()].sort(), ['n2', 'n3']); // n3 mentions several plants: kept
  assert.equal(store.state.adjustments.size, 0);
  assert.deepEqual(store.state.extra.journals, [{ userId: 'u1', userPlantId: 'p2' }]);
  assert.equal(store.state.extra.plantPhotos.length, 0);
  assert.deepEqual(store.state.extra.identificationHistory, [{ userId: 'u1', userPlantId: 'p2' }]);
  assert.deepEqual(store.state.extra.plantAnalysis, [{ userId: 'u1', scanId: 's9' }]);
  assert.deepEqual(store.state.extra.stageLogs, [{ userPlantId: 'p2' }]);
  assert.equal(store.state.extra.plants.length, 1); // shared catalog untouched
  assert.equal(store.state.devices.u1.length, 1); // push subscription untouched
});

test('permanent delete: another user\'s plant is refused and nothing at all is touched', async () => {
  const store = deletionFixture();
  const before = JSON.stringify([store.state.plants, [...store.state.tasks.values()], store.state.extra]);
  const r = await call({ action: 'delete', plantId: 'x1' }, { deps: { store } });
  assert.equal(r.status, 403);
  assert.equal(JSON.stringify([store.state.plants, [...store.state.tasks.values()], store.state.extra]), before);
});

test('permanent delete: needs sign-in, a valid plant id, and the right action', async () => {
  const store = deletionFixture();
  assert.equal((await call({ action: 'delete', plantId: 'p1' }, { token: null, deps: { store } })).status, 401);
  assert.equal((await call({ action: 'delete', plantId: '../../users/u1' }, { deps: { store } })).status, 400);
  assert.equal((await call({ action: 'delete' }, { deps: { store } })).status, 400);
  assert.equal((await call({ action: 'wipe', plantId: 'p1' }, { deps: { store } })).status, 400);
  assert.equal(validPlantId('abc_DEF-123'), true);
  assert.equal(store.state.plants.length, 3);
});

test('permanent delete: a failure part-way is NOT reported as success; the plant stays marked DELETING and a retry finishes', async () => {
  const store = deletionFixture();
  const realDelete = store.deleteWhere;
  let calls = 0;
  store.deleteWhere = async (...a) => { calls += 1; if (calls === 3) throw new Error('boom'); return realDelete(...a); };
  const failed = await call({ action: 'delete', plantId: 'p1' }, { deps: { store } });
  assert.equal(failed.status, 500);
  assert.equal(failed.json().complete, false);
  assert.ok(!JSON.stringify(failed.json()).includes('boom'), 'no internal error text for the user');
  const half = store.state.plants.find((p) => p.id === 'p1');
  assert.equal(half.deletionState, 'DELETING'); // still there, and inactive for every scheduler
  assert.equal(isPlantActive(half), false);

  store.deleteWhere = realDelete;
  const retry = await call({ action: 'delete', plantId: 'p1' }, { deps: { store } });
  assert.equal(retry.json().complete, true);
  assert.equal(store.state.plants.some((p) => p.id === 'p1'), false);
  const again = await call({ action: 'delete', plantId: 'p1' }, { deps: { store } }); // repeating is safe
  assert.equal(again.json().complete, true);
});

test('cleanup specs are always scoped to the caller uid; legacy growth logs only for a verified plant', () => {
  const specs = cleanupSpecs({ uid: 'u1', plantId: 'p1', scanId: 's1', plantVerified: true });
  for (const s of specs.filter((x) => x.col !== 'stageLogs')) assert.ok(s.filters.some(([f, , v]) => f === 'userId' && v === 'u1'), `${s.col} is scoped to the uid`);
  assert.ok(specs.some((s) => s.col === 'stageLogs'));
  assert.ok(!cleanupSpecs({ uid: 'u1', plantId: 'p1', plantVerified: false }).some((s) => s.col === 'stageLogs'));
  const cols = new Set(specs.map((s) => s.col));
  for (const never of ['plants', 'plantTips', 'weatherCache', 'users']) assert.ok(!cols.has(never));
});
