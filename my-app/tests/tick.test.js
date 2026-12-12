import test from 'node:test';
import assert from 'node:assert/strict';
import { runTick } from '../api/_lib/tick.js';
import { authorizedCron } from '../api/cron/tick.js';
import { createFakeStore, createFakePush, rainyWeather, dryWeather } from './helpers/fakeStore.js';

const T0 = new Date('2026-03-10T01:00:00Z'); // 09:00 in Manila
const min = (n) => new Date(T0.getTime() + n * 60000);

const user = (over = {}) => ({ uid: 'u1', geoKey: '14.60,120.98', lat: 14.6, lon: 120.98, settings: {}, ...over });
const plant = (over = {}) => ({ id: 'p1', userId: 'u1', nickname: 'Oregano', placement: 'outdoor', rainExposure: 'exposed', ...over });
const task = (over = {}) => ({
  id: 't1', userId: 'u1', userPlantId: 'p1', type: 'WATER', title: 'Water Oregano', auto: true, completed: false, status: 'PENDING',
  recurrenceDays: 3, reminderDate: new Date('2026-03-10T08:00:00+08:00'), ...over,
});
const devs = { u1: [{ id: 'd1', token: 'tokA' }, { id: 'd2', token: 'tokB' }] };

function setup({ weather = rainyWeather, users = [user()], plants = [plant()], tasks = [task()], devices = devs, push } = {}) {
  const store = createFakeStore({ users, plants, tasks, devices });
  const p = push || createFakePush();
  let current = weather;
  let fetches = 0;
  const run = (now, over = {}) => runTick({
    store, push: p, now,
    fetchWeather: async ({ now: n }) => { fetches += 1; const w = typeof current === 'function' ? current() : current; return { ...w, fetchedAt: n }; },
    ...over,
  });
  return { store, push: p, run, fetches: () => fetches, setWeather: (w) => { current = w; } };
}

test('rain forecast: outdoor watering is moved, history + notification recorded, push sent to every device once', async () => {
  const t = setup();
  const stats = await t.run(T0);
  assert.equal(stats.adjustments, 1);
  const moved = t.store.state.tasks.get('t1');
  assert.equal(moved.reminderDate.getTime(), new Date('2026-03-11T08:00:00+08:00').getTime());
  assert.equal(moved.originalReminderDate.getTime(), new Date('2026-03-10T08:00:00+08:00').getTime());
  assert.equal(moved.weatherAdjustment.ruleId, 'RAIN_FORECAST_POSTPONE');
  assert.equal(t.store.state.adjustments.size, 1);
  const adj = [...t.store.state.adjustments.values()][0];
  assert.ok(adj.reason && adj.ruleId && adj.weatherFetchedAt && adj.previousDate && adj.newDate);

  const notifs = [...t.store.state.notifications.values()];
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].kind, 'rain_expected');
  assert.equal(notifs[0].pushStatus, 'accepted_by_push_service');
  assert.equal(t.push.sent.length, 1);
  assert.deepEqual(t.push.sent[0].tokens, ['tokA', 'tokB']);
  assert.match(t.push.sent[0].message.body, /Oregano/);
});

test('the next 30-minute run does not duplicate the adjustment, the notification or the push', async () => {
  const t = setup();
  await t.run(T0);
  const stats2 = await t.run(min(30));
  assert.equal(stats2.adjustments, 0);
  assert.equal(stats2.notifications, 0);
  assert.equal(t.push.sent.length, 1);
  assert.equal(t.store.state.adjustments.size, 1);
  assert.equal([...t.store.state.notifications.values()].length, 1);
});

test('unexpected rain: not in the earlier forecast, caught on the next check, and recorded as such', async () => {
  const t = setup({ weather: dryWeather() });
  await t.run(T0);
  assert.equal(t.store.state.tasks.get('t1').reminderDate.getTime(), new Date('2026-03-10T08:00:00+08:00').getTime());
  t.setWeather(rainyWeather({
    current: { weatherId: 502, description: 'heavy intensity rain', temp: 26, wind: 4, rain1h: 6, rainingNow: true },
    forecastList: dryWeather().forecastList,
  }));
  const stats = await t.run(min(30));
  assert.equal(stats.adjustments, 1);
  const adj = [...t.store.state.adjustments.values()][0];
  assert.equal(adj.ruleId, 'RAIN_UNEXPECTED_POSTPONE');
  assert.ok([...t.store.state.notifications.values()].some((n) => n.kind === 'rain_detected'));
});

test('indoor and sheltered plants keep their schedule while it rains', async () => {
  const t = setup({
    plants: [plant({ placement: 'indoor' }), plant({ id: 'p2', rainExposure: 'sheltered' })],
    tasks: [task(), task({ id: 't2', userPlantId: 'p2' })],
  });
  const stats = await t.run(T0);
  assert.equal(stats.adjustments, 0);
  assert.equal(t.store.state.adjustments.size, 0);
});

test('a due task is announced once; completed or cancelled tasks never are', async () => {
  const dueNow = new Date('2026-03-10T07:00:00+08:00'); // due 09:00 -> already due at T0=09:00? use 08:00 local
  const t = setup({
    weather: dryWeather(),
    tasks: [
      task({ id: 'due', reminderDate: new Date('2026-03-10T08:30:00+08:00'), type: 'FERTILIZE', title: 'Fertilize Oregano' }),
      task({ id: 'done', completed: true, status: 'COMPLETED', reminderDate: dueNow }),
      task({ id: 'cancelled', status: 'CANCELLED', reminderDate: dueNow }),
      task({ id: 'future', reminderDate: new Date('2026-03-12T08:00:00+08:00') }),
    ],
  });
  await t.run(T0);
  const kinds = [...t.store.state.notifications.values()].map((n) => `${n.kind}:${n.taskId}`);
  assert.deepEqual(kinds, ['fertilize_due:due']);
  assert.equal(t.push.sent.length, 1);
  await t.run(min(30));
  assert.equal(t.push.sent.length, 1);
});

test('a task moved by rain is not announced at its old time, and is announced at the new one', async () => {
  const t = setup();
  await t.run(T0); // moved to tomorrow 08:00
  assert.ok(![...t.store.state.notifications.values()].some((n) => n.kind === 'task_due'));
  t.setWeather(dryWeather());
  const tomorrow = new Date('2026-03-11T01:00:00Z');
  await t.run(tomorrow);
  const due = [...t.store.state.notifications.values()].filter((n) => n.kind === 'task_due');
  assert.equal(due.length, 1);
});

test('preferences: a switched-off kind is recorded in-app but not pushed; master off sends nothing', async () => {
  const a = setup({ users: [user({ settings: { weatherAdjustments: false } })] });
  await a.run(T0);
  assert.equal([...a.store.state.notifications.values()][0].pushStatus, 'skipped_pref');
  assert.equal(a.push.sent.length, 0);

  const b = setup({ users: [user({ settings: { pushNotifications: false } })] });
  await b.run(T0);
  assert.equal(b.push.sent.length, 0);
  assert.equal(b.store.state.adjustments.size, 1); // the schedule itself still adapts
});

test('no registered device: history is kept, nothing is sent, and the status says so', async () => {
  const t = setup({ devices: {} });
  await t.run(T0);
  assert.equal([...t.store.state.notifications.values()][0].pushStatus, 'no_devices');
  assert.equal(t.push.sent.length, 0);
});

test('dead tokens are removed; the live device still gets the push', async () => {
  const push = createFakePush((tok) => (tok === 'tokB' ? 'messaging/registration-token-not-registered' : null));
  const t = setup({ push });
  const stats = await t.run(T0);
  assert.equal(stats.tokensRemoved, 1);
  assert.deepEqual(t.store.state.devices.u1.map((d) => d.token), ['tokA']);
  assert.equal([...t.store.state.notifications.values()][0].pushStatus, 'accepted_by_push_service');
});

test('transient FCM failure is retried on the next run (recovery), then gives up after 3 attempts', async () => {
  let fail = true;
  const push = createFakePush(() => (fail ? 'messaging/server-unavailable' : null));
  const t = setup({ push });
  await t.run(T0);
  const id = [...t.store.state.notifications.keys()][0];
  assert.equal(t.store.state.notifications.get(id).pushStatus, 'pending');
  fail = false;
  const stats2 = await t.run(min(30));
  assert.equal(stats2.push.recovered, 1);
  assert.equal(t.store.state.notifications.get(id).pushStatus, 'accepted_by_push_service');

  const always = setup({ push: createFakePush(() => 'messaging/server-unavailable') });
  await always.run(T0); await always.run(min(30)); await always.run(min(60)); await always.run(min(90));
  assert.equal([...always.store.state.notifications.values()][0].pushStatus, 'failed');
});

test('a pending push for a task that was completed in the meantime is cancelled, not sent', async () => {
  let fail = true;
  const push = createFakePush(() => (fail ? 'messaging/server-unavailable' : null));
  const t = setup({
    weather: dryWeather(), push,
    tasks: [task({ reminderDate: new Date('2026-03-10T08:30:00+08:00') })],
  });
  await t.run(T0);
  const id = [...t.store.state.notifications.keys()][0];
  assert.equal(t.store.state.notifications.get(id).pushStatus, 'pending');
  Object.assign(t.store.state.tasks.get('t1'), { completed: true, status: 'COMPLETED' });
  fail = false;
  const before = push.sent.length;
  await t.run(min(30));
  assert.equal(t.store.state.notifications.get(id).pushStatus, 'cancelled');
  assert.equal(push.sent.length, before);
});

test('weather provider failure: no schedule change, nothing sent, no crash', async () => {
  const t = setup({ users: [user()] });
  const stats = await runTick({
    store: t.store.constructor === Object ? t.store : t.store, push: t.push, now: T0,
    fetchWeather: async () => { throw new Error('provider down'); },
  });
  assert.equal(stats.weatherErrors, 1);
  assert.equal(stats.weatherUnavailableUsers, 1);
  assert.equal(stats.adjustments, 0);
  assert.equal(t.store.state.tasks.get('t1').reminderDate.getTime(), new Date('2026-03-10T08:00:00+08:00').getTime());
});

test('weather provider failure with a stale (>2 h) cache is treated as unavailable; a fresh cache is reused without calling the provider', async () => {
  const stale = setup();
  stale.store.state.weatherCache['14.60,120.98'] = { ...rainyWeather(), fetchedAt: new Date(T0.getTime() - 5 * 3600000) };
  const s1 = await runTick({ store: stale.store, push: stale.push, now: T0, fetchWeather: async () => { throw new Error('down'); } });
  assert.equal(s1.adjustments, 0);
  assert.equal(s1.weatherUnavailableUsers, 1);

  const fresh = setup();
  fresh.store.state.weatherCache['14.60,120.98'] = { ...rainyWeather(), fetchedAt: new Date(T0.getTime() - 10 * 60000) };
  const s2 = await fresh.run(T0);
  assert.equal(fresh.fetches(), 0);
  assert.equal(s2.adjustments, 1);
});

test('users in the same weather cell share one provider call', async () => {
  const t = setup({
    users: [user(), user({ uid: 'u2' })],
    plants: [plant(), plant({ id: 'p9', userId: 'u2' })],
    tasks: [task(), task({ id: 't9', userId: 'u2', userPlantId: 'p9' })],
    devices: { u1: [{ id: 'd1', token: 'A' }], u2: [{ id: 'd9', token: 'Z' }] },
  });
  const stats = await t.run(T0);
  assert.equal(t.fetches(), 1);
  assert.equal(stats.adjustments, 2);
  assert.deepEqual(t.push.sent.map((s) => s.tokens[0]).sort(), ['A', 'Z']); // no cross-account delivery
});

test('overlapping runs cannot both process (single-flight lock)', async () => {
  const t = setup();
  const [a, b] = await Promise.all([t.run(T0), t.run(T0)]);
  assert.ok(a.skipped === 'locked' || b.skipped === 'locked');
  assert.equal(t.store.state.adjustments.size, 1);
  assert.equal(t.push.sent.length, 1);
});

test('a burst of due tasks becomes one summary push (history keeps every task)', async () => {
  const many = ['a', 'b', 'c', 'd'].map((id) => task({ id, userPlantId: 'p1', type: 'CUSTOM', title: `Task ${id}`, reminderDate: new Date('2026-03-10T08:10:00+08:00') }));
  const t = setup({ weather: dryWeather(), tasks: many });
  await t.run(T0);
  assert.equal(t.push.sent.length, 1);
  assert.match(t.push.sent[0].message.body, /4 plant care tasks/);
  assert.equal([...t.store.state.notifications.values()].filter((n) => n.taskId).length, 4);
});

test('overdue task (24 h+) gets one overdue notification, respecting its own preference', async () => {
  const old = task({ id: 'old', type: 'CUSTOM', title: 'Check Oregano for pests', reminderDate: new Date('2026-03-08T08:00:00+08:00') });
  const t = setup({ weather: dryWeather(), tasks: [old] });
  await t.run(T0);
  assert.equal([...t.store.state.notifications.values()][0].kind, 'task_overdue');
  const off = setup({ weather: dryWeather(), tasks: [old], users: [user({ settings: { overdueReminders: false } })] });
  await off.run(T0);
  assert.equal(off.push.sent.length, 0);
});

test('deleted/archived plants: their tasks are not announced', async () => {
  const t = setup({ weather: dryWeather(), plants: [], tasks: [task({ reminderDate: new Date('2026-03-10T08:30:00+08:00') })] });
  await t.run(T0);
  assert.equal(t.store.state.notifications.size, 0);
});

test('hot day adds one heat-check task for outdoor plants, once', async () => {
  const hot = dryWeather({ current: { weatherId: 800, description: 'clear', temp: 38, wind: 2, rainingNow: false } });
  const t = setup({ weather: hot, tasks: [] });
  const s1 = await t.run(T0);
  assert.equal(s1.extraTasks, 1);
  const s2 = await t.run(min(30));
  assert.equal(s2.extraTasks, 0);
});

test('cron endpoint authorisation: secret required, constant-time compare', () => {
  const secret = 'a-very-long-cron-secret-123';
  assert.equal(authorizedCron(`Bearer ${secret}`, secret), true);
  assert.equal(authorizedCron('Bearer wrong-secret-of-same-len!!', secret), false);
  assert.equal(authorizedCron(undefined, secret), false);
  assert.equal(authorizedCron(`Bearer ${secret}`, ''), false);
  assert.equal(authorizedCron(`Bearer short`, 'short'), false); // secrets under 16 chars are refused outright
});

test('several plants hit by the same rain: every task adjusted and recorded, ONE grouped push (no spam)', async () => {
  const plants = [plant(), plant({ id: 'p2', nickname: 'Rose' }), plant({ id: 'p3', nickname: 'Mint' }), plant({ id: 'p4', nickname: 'Fern', placement: 'indoor' })];
  const tasks = [task(), task({ id: 't2', userPlantId: 'p2' }), task({ id: 't3', userPlantId: 'p3' }), task({ id: 't4', userPlantId: 'p4' })];
  const t = setup({ plants, tasks });
  const stats = await t.run(T0);
  assert.equal(stats.adjustments, 3, 'the indoor plant is not adjusted');
  assert.equal(t.store.state.adjustments.size, 3, 'each plant keeps its own adjustment record');
  const notifs = [...t.store.state.notifications.values()].filter((n) => n.kind === 'rain_expected');
  assert.equal(notifs.length, 3, 'each plant keeps its own in-app notification');
  const rainPushes = t.push.sent.filter((x) => x.message.kind === 'rain_expected');
  assert.equal(rainPushes.length, 1, 'but the phone gets one rain alert');
  assert.equal(rainPushes[0].message.title, 'Rain expected today');
  assert.match(rainPushes[0].message.body, /3 outdoor plants/);
  assert.equal(t.push.sent.length, 2, 'plus the normal reminder for the indoor plant, whose watering is still due');
  assert.equal(notifs.filter((n) => n.pushStatus === 'grouped').length, 2);
  // the next 30-minute run neither moves them again nor re-sends
  await t.run(min(30));
  assert.equal(t.push.sent.length, 2);
  assert.equal(t.store.state.adjustments.size, 3);
});

test('turning weather push off never stops the weather algorithm from adjusting schedules', async () => {
  const t = setup({ users: [user({ settings: { weatherAdjustments: false, weatherAlerts: false } })] });
  const stats = await t.run(T0);
  assert.equal(stats.adjustments, 1);
  assert.equal(t.store.state.tasks.get('t1').weatherAdjustment.ruleId, 'RAIN_FORECAST_POSTPONE');
  assert.equal(t.push.sent.length, 0);
  assert.equal([...t.store.state.notifications.values()][0].pushStatus, 'skipped_pref'); // still in the bell
});

test('heavy rain / strong wind produce one alert per day each, only for outdoor owners, and respect the weather-alert preference', async () => {
  const heavyWind = () => ({
    current: { weatherId: 502, description: 'heavy rain', temp: 26, wind: 12, rain1h: 8, rainingNow: true },
    forecastList: [{ dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.9, rain: { '3h': 22 }, weather: [{ id: 502 }], main: { temp: 26 }, wind: { speed: 12 } }],
  });
  const a = setup({ weather: heavyWind, tasks: [] });
  await a.run(T0);
  await a.run(min(30));
  const alerts = [...a.store.state.notifications.values()].filter((n) => n.kind === 'weather_alert');
  assert.deepEqual(alerts.map((n) => n.ruleId).sort(), ['HEAVY_RAIN_DRAINAGE', 'WIND_PROTECT']);
  assert.equal(a.push.sent.length, 2, 'two alerts today, none repeated on the next run');
  const off = setup({ weather: heavyWind, tasks: [], users: [user({ settings: { weatherAlerts: false } })] });
  await off.run(T0);
  assert.equal(off.push.sent.length, 0);
  const indoor = setup({ weather: heavyWind, tasks: [], plants: [plant({ placement: 'indoor' })] });
  await indoor.run(T0);
  assert.equal([...indoor.store.state.notifications.values()].length, 0);
});
