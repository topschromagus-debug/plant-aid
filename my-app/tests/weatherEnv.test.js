// Environmental decision rules (heat, hot-dry, humidity, cold, sun, conflicts, summary, check interval)
// and their path through the scheduled run into notifications. Fake store + fake push: this proves OUR logic,
// not delivery to a phone and not real weather.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideWeatherActions, dailyWeatherSummary, isCheckDue, checkIntervalMinutes, plantEnvProfile, WEATHER_RULES,
} from '../src/algorithms/weatherScheduling.js';
import { prefAllows } from '../src/algorithms/notificationPolicy.js';
import { runTick } from '../api/_lib/tick.js';
import { createFakeStore, createFakePush } from './helpers/fakeStore.js';

const TZ = 'Asia/Manila';
const NOW = new Date('2026-03-10T01:00:00Z'); // 09:00 Manila
const day = (o = {}) => ({ pop: 5, rainMm: 0, isRainy: false, max: 30, min: 24, windMax: 3, thunder: false, humidityAvg: 65, ...o });
const cur = (o = {}) => ({ weatherId: 800, description: 'clear sky', temp: 30, humidity: 60, wind: 3, rain1h: 0, rainingNow: false, ...o });
const wx = (c = {}, d = {}) => ({ available: true, fetchedAt: NOW, current: cur(c), today: day(d), tomorrow: day() });
const plant = (o = {}) => ({ id: 'p1', nickname: 'Rose', placement: 'outdoor', rainExposure: 'exposed', sunlight: 'direct', wateringFrequency: 3, ...o });
const run = (weather, { plants = [plant()], tasks = [], previous } = {}) => decideWeatherActions({ now: NOW, tz: TZ, tasks, plants, weather, previous });
const ruleIds = (r) => [...r.alerts.map((a) => a.ruleId), ...r.extraTasks.map((t) => t.ruleId)];
const text = (r) => JSON.stringify([r.alerts, r.extraTasks, r.decisions.map((d) => [d.reason, d.note])]);

// ── per-rule decisions ─────────────────────────────────────────────────────

test('normal sunny weather: maintain schedules, no alerts, no tasks (a sunny icon alone is not a reason)', () => {
  const r = run(wx());
  assert.deepEqual([r.alerts.length, r.extraTasks.length, r.decisions.length], [0, 0, 0]);
});

test('hot day: heat check per outdoor plant, one alert that only claims what was created; indoor plants are left out', () => {
  const r = run(wx({ temp: 36 }, { max: 36 }), { plants: [plant(), plant({ id: 'p2', nickname: 'Fern', placement: 'indoor' })] });
  assert.deepEqual(r.extraTasks.map((t) => [t.plantId, t.ruleId]), [['p1', 'HEAT_INSPECT']]);
  assert.equal(r.alerts.length, 1);
  assert.equal(r.alerts[0].kind, 'weather_heat');
  assert.equal(r.alerts[0].priority, 'advisory');
  assert.match(r.alerts[0].body, /added to your care tasks/);
  assert.match(r.alerts[0].body, /Rose/);
});

test('heat is plant-specific: a drought-tolerant plant is told to look for stress before watering', () => {
  const dry = run(wx({ temp: 36 }, { max: 36 }), { plants: [plant({ wateringFrequency: 10 })] });
  const thirsty = run(wx({ temp: 36 }, { max: 36 }), { plants: [plant({ wateringFrequency: 2 })] });
  assert.match(dry.extraTasks[0].note, /tolerates dry soil/);
  assert.doesNotMatch(thirsty.extraTasks[0].note, /tolerates dry soil/);
  assert.equal(plantEnvProfile(plant({ wateringFrequency: 10 })).droughtTolerant, true);
  assert.equal(plantEnvProfile(plant({ wateringFrequency: 2 })).droughtTolerant, false);
});

test('extreme heat escalates to a warning', () => {
  const r = run(wx({ temp: 39 }, { max: 39 }));
  assert.equal(r.alerts[0].ruleId, 'HEAT_EXTREME');
  assert.equal(r.alerts[0].priority, 'warning');
});

test('hot + dry air + no rain adds a moisture inspection; rain expected or humid air does not', () => {
  const r = run(wx({ temp: 33, humidity: 35 }, { max: 34, humidityAvg: 38 }));
  assert.deepEqual(ruleIds(r).sort(), ['HOT_DRY_INSPECT', 'HOT_DRY_INSPECT']);
  assert.equal(r.alerts[0].title, 'Hot and dry conditions');
  assert.equal(run(wx({ temp: 33, humidity: 35 }, { max: 34, pop: 90, rainMm: 6, isRainy: true })).alerts.filter((a) => a.ruleId === 'HOT_DRY_INSPECT').length, 0);
  assert.equal(run(wx({ temp: 33, humidity: 75 }, { max: 34 })).alerts.length, 0);
});

test('hot AND rain: one consistent decision — inspections only, never "water now" next to "do not water"', () => {
  const rainy = day({ max: 37, pop: 90, rainMm: 8, isRainy: true });
  const task = { id: 't1', userPlantId: 'p1', type: 'WATER', reminderDate: new Date('2026-03-10T08:00:00+08:00'), recurrenceDays: 3, status: 'PENDING' };
  const r = run({ available: true, fetchedAt: NOW, current: cur({ temp: 37 }), today: rainyDay(rainy), tomorrow: day() }, { tasks: [task] });
  assert.equal(r.decisions[0].action, 'postpone');
  assert.match(r.alerts[0].body, /Rain is also expected, so check the soil before watering/);
  assert.doesNotMatch(text(r), /water (now|immediately|today)/i);
});
function rainyDay(d) { return d; }

test('no rule ever tells the user to water immediately (every watering hint is "check the soil first")', () => {
  const scenarios = [
    wx({ temp: 39 }, { max: 39 }), wx({ temp: 33, humidity: 30 }, { max: 34, humidityAvg: 30 }),
    wx({ humidity: 25 }, { humidityAvg: 30 }), wx({ humidity: 92 }, { humidityAvg: 90 }), wx({ temp: 9 }, { min: 9 }),
  ];
  for (const w of scenarios) assert.doesNotMatch(text(run(w, { plants: [plant({ sunlight: 'shade' })] })), /water (now|immediately)/i);
});

test('sustained low humidity only concerns shade/indirect-light plants and needs BOTH readings; unknown data fires nothing', () => {
  const low = wx({ humidity: 25 }, { humidityAvg: 30 });
  assert.deepEqual(run(low, { plants: [plant({ sunlight: 'shade' })] }).alerts.map((a) => a.ruleId), ['LOW_HUMIDITY_CHECK']);
  assert.equal(run(low, { plants: [plant({ sunlight: 'direct' })] }).alerts.length, 0, 'sun lovers are not humidity-sensitive');
  assert.equal(run(wx({ humidity: 25 }, { humidityAvg: null }), { plants: [plant({ sunlight: 'shade' })] }).alerts.length, 0, 'missing average: not guessed');
  assert.equal(run(wx({ humidity: null }, { humidityAvg: 30 }), { plants: [plant({ sunlight: 'shade' })] }).alerts.length, 0);
});

test('sustained high humidity asks for a leaf/airflow inspection and never diagnoses a disease', () => {
  const r = run(wx({ humidity: 92 }, { humidityAvg: 88 }));
  assert.deepEqual(r.alerts.map((a) => [a.ruleId, a.kind]), [['HIGH_HUMIDITY_CHECK', 'weather_humidity']]);
  assert.equal(r.extraTasks[0].subtype, 'LEAF_CHECK');
  assert.doesNotMatch(text(r), /blight|mildew|rot\b|infection|diagnos/i);
  assert.equal(run(wx({ humidity: 92 }, { humidityAvg: 60 })).alerts.length, 0, 'a short spike is not "prolonged"');
});

test('cold: protect outdoor plants only, using the documented fallback threshold', () => {
  const r = run(wx({ temp: 11 }, { min: 10 }), { plants: [plant(), plant({ id: 'p2', placement: 'indoor' })] });
  assert.deepEqual(r.extraTasks.map((t) => t.plantId), ['p1']);
  assert.equal(r.alerts[0].ruleId, 'LOW_TEMP_PROTECT');
  assert.equal(run(wx({ temp: WEATHER_RULES.coldC + 4 }, { min: WEATHER_RULES.coldC + 4 })).alerts.length, 0);
});

test('strong sun matters only for shade-loving outdoor plants', () => {
  const w = wx({ temp: 33 }, { max: 33 });
  assert.deepEqual(run(w, { plants: [plant({ sunlight: 'low' })] }).alerts.map((a) => a.ruleId), ['SUN_SENSITIVE']);
  assert.equal(run(w, { plants: [plant({ sunlight: 'direct' })] }).alerts.length, 0);
});

test('severe weather has priority and replaces the lesser alerts; it puts safety first', () => {
  const r = run(wx({ weatherId: 781, temp: 37, wind: 20 }, { max: 37 }));
  assert.deepEqual(r.alerts.map((a) => [a.ruleId, a.priority]), [['SEVERE_ALERT', 'urgent']]);
  assert.match(r.alerts[0].body, /Stay safe first/);
});

test('heavy rain: drainage check task + warning for exposed plants only', () => {
  const r = run(wx({ weatherId: 502, rain1h: 9, rainingNow: true }, { rainMm: 25, pop: 90, isRainy: true }), { plants: [plant(), plant({ id: 'p2', rainExposure: 'sheltered' })] });
  assert.deepEqual(r.extraTasks.map((t) => [t.plantId, t.subtype]), [['p1', 'DRAINAGE_CHECK']]);
  assert.equal(r.alerts.find((a) => a.ruleId === 'HEAVY_RAIN_DRAINAGE').priority, 'warning');
});

test('missing or stale weather: nothing is generated, and unknown measurements are never invented', () => {
  assert.equal(run({ available: false }).alerts.length, 0);
  assert.equal(run({ ...wx({ temp: 40 }, { max: 40 }), fetchedAt: new Date(NOW.getTime() - 5 * 3600_000) }).extraTasks.length, 0);
  const partial = run({ available: true, fetchedAt: NOW, current: { weatherId: 800 }, today: null, tomorrow: null });
  assert.deepEqual([partial.alerts.length, partial.extraTasks.length], [0, 0]);
});

test('an inspection that already exists today is not created again', () => {
  const existing = { id: 'x', userPlantId: 'p1', type: 'CUSTOM', subtype: 'HEAT_CHECK', reminderDate: new Date('2026-03-10T10:00:00+08:00'), status: 'PENDING' };
  const r = run(wx({ temp: 36 }, { max: 36 }), { tasks: [existing] });
  assert.equal(r.extraTasks.length, 0);
  assert.equal(r.alerts.length, 1, 'the alert is still true: the check exists in the task list');
});

// ── daily summary ──────────────────────────────────────────────────────────

test('daily summary is built from the decisions, stays silent on calm days, and is not sent without data', () => {
  const calm = run(wx());
  assert.equal(dailyWeatherSummary({ result: calm, weather: wx(), now: NOW, tz: TZ }), null);
  const hotW = wx({ temp: 36 }, { max: 36 });
  const hot = dailyWeatherSummary({ result: run(hotW), weather: hotW, now: NOW, tz: TZ });
  assert.equal(hot.title, "Today's plant care forecast");
  assert.match(hot.body, /Hot weather/);
  assert.equal(hot.priority, 'info');
  assert.equal(hot.slot, '2026-03-10');
  assert.equal(dailyWeatherSummary({ result: run({ available: false }), weather: { available: false }, now: NOW, tz: TZ }), null);
});

// ── check interval ─────────────────────────────────────────────────────────

test('check interval: only 5/20/30/60 are accepted, default 30, and a user is due after their interval (minus jitter grace)', () => {
  assert.equal(checkIntervalMinutes({}), 30);
  assert.equal(checkIntervalMinutes({ weatherCheckMinutes: 7 }), 30);
  for (const m of [5, 20, 30, 60]) assert.equal(checkIntervalMinutes({ weatherCheckMinutes: m }), m);
  const base = new Date('2026-03-10T00:00:00Z');
  const at = (min) => new Date(base.getTime() + min * 60_000);
  assert.equal(isCheckDue({ settings: { weatherCheckMinutes: 60 }, checkedAt: base, now: at(30) }), false);
  assert.equal(isCheckDue({ settings: { weatherCheckMinutes: 60 }, checkedAt: base, now: at(59) }), true);
  assert.equal(isCheckDue({ settings: { weatherCheckMinutes: 20 }, checkedAt: base, now: at(30) }), true);
  assert.equal(isCheckDue({ settings: { weatherCheckMinutes: 5 }, checkedAt: base, now: at(4) }), true);
  assert.equal(isCheckDue({ settings: { weatherCheckMinutes: 5 }, checkedAt: base, now: at(2) }), false);
  assert.equal(isCheckDue({ settings: {}, checkedAt: null, now: base }), true);
});

test('the daily summary is opt-in; heat/humidity alerts follow their own preferences', () => {
  assert.equal(prefAllows({}, 'weather_summary'), false);
  assert.equal(prefAllows({ dailyWeatherSummary: true }, 'weather_summary'), true);
  assert.equal(prefAllows({}, 'weather_heat'), true);
  assert.equal(prefAllows({ heatAlerts: false }, 'weather_heat'), false);
  assert.equal(prefAllows({ humidityAlerts: false }, 'weather_humidity'), false);
  assert.equal(prefAllows({ pushNotifications: false, dailyWeatherSummary: true }, 'weather_summary'), false);
});

// ── through the scheduled run: decision -> task -> notification -> push ─────

const user = (over = {}) => ({ uid: 'u1', geoKey: '14.60,120.98', lat: 14.6, lon: 120.98, settings: {}, ...over });
const hotWeather = () => ({
  current: { weatherId: 800, description: 'clear sky', temp: 37, humidity: 40, wind: 2, rain1h: 0, rainingNow: false },
  forecastList: [
    { dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.05, weather: [{ id: 800 }], main: { temp: 37, humidity: 40 }, wind: { speed: 2 } },
    { dt: Date.parse('2026-03-10T09:00:00Z') / 1000, pop: 0.05, weather: [{ id: 800 }], main: { temp: 35, humidity: 42 }, wind: { speed: 2 } },
  ],
});
const devs = { u1: [{ id: 'd1', token: 'tokA' }] };
function setup({ users = [user()], plants = [plant({ userId: 'u1' })], tasks = [], weather = hotWeather } = {}) {
  const store = createFakeStore({ users, plants, tasks, devices: devs });
  const push = createFakePush();
  const go = (now) => runTick({ store, push, now, fetchWeather: async ({ now: n }) => ({ ...weather(), fetchedAt: n }) });
  return { store, push, go };
}

test('hot day end to end: heat task created, ONE alert pushed (priority recorded), no duplicate "due" push, nothing new 30 min later', async () => {
  const t = setup();
  const stats = await t.go(NOW);
  assert.equal(stats.extraTasks, 1);
  const task = [...t.store.state.tasks.values()].find((x) => x.subtype === 'HEAT_CHECK');
  assert.ok(task && task.source === 'WEATHER' && task.weatherRule === 'HEAT_INSPECT' && task.weatherReason);
  const notes = [...t.store.state.notifications.values()];
  assert.equal(notes.length, 1);
  assert.equal(notes[0].kind, 'weather_heat');
  assert.equal(notes[0].priority, 'advisory');
  assert.equal(notes[0].rulesVersion, 'wx-rules-2.0.0');
  assert.equal(t.push.sent.length, 1);
  // the heat task becomes "due" half an hour later: the alert already told the user, so no second push
  await t.go(new Date(NOW.getTime() + 31 * 60_000));
  assert.equal(t.push.sent.length, 1);
  assert.equal([...t.store.state.tasks.values()].filter((x) => x.subtype === 'HEAT_CHECK').length, 1);
  assert.equal([...t.store.state.notifications.values()].length, 1);
});

test('turning heat alerts off keeps the task and the in-app record, only the phone alert stops', async () => {
  const t = setup({ users: [user({ settings: { heatAlerts: false } })] });
  await t.go(NOW);
  assert.equal([...t.store.state.tasks.values()].filter((x) => x.subtype === 'HEAT_CHECK').length, 1);
  assert.equal([...t.store.state.notifications.values()][0].pushStatus, 'skipped_pref');
  assert.equal(t.push.sent.length, 0);
});

test('check interval is honoured per user: 60 min skips the next 30-min run, 5/20/30 do not', async () => {
  const slow = setup({ users: [user({ settings: { weatherCheckMinutes: 60 } })] });
  await slow.go(NOW);
  const skipped = await slow.go(new Date(NOW.getTime() + 30 * 60_000));
  assert.equal(skipped.users, 0);
  assert.equal(skipped.usersNotDue, 1);
  const due = await slow.go(new Date(NOW.getTime() + 60 * 60_000));
  assert.equal(due.users, 1);
  const quick = setup({ users: [user({ settings: { weatherCheckMinutes: 20 } })] });
  await quick.go(NOW);
  assert.equal((await quick.go(new Date(NOW.getTime() + 30 * 60_000))).users, 1);
});

test('daily summary: off by default, one per day when on, not before the chosen local hour, never on a calm day', async () => {
  const off = setup();
  await off.go(NOW);
  assert.equal([...off.store.state.notifications.values()].filter((n) => n.kind === 'weather_summary').length, 0);

  const on = setup({ users: [user({ settings: { dailyWeatherSummary: true } })] });
  await on.go(NOW);
  await on.go(new Date(NOW.getTime() + 31 * 60_000));
  const sums = [...on.store.state.notifications.values()].filter((n) => n.kind === 'weather_summary');
  assert.equal(sums.length, 1);
  assert.equal(sums[0].priority, 'info');
  assert.match(sums[0].body, /Hot weather/);

  const early = setup({ users: [user({ settings: { dailyWeatherSummary: true } })] });
  await early.go(new Date('2026-03-09T21:00:00Z')); // 05:00 Manila on the 10th
  assert.equal([...early.store.state.notifications.values()].filter((n) => n.kind === 'weather_summary').length, 0);

  const calm = setup({ users: [user({ settings: { dailyWeatherSummary: true } })], weather: () => ({
    current: { weatherId: 800, temp: 28, humidity: 60, wind: 2, rain1h: 0, rainingNow: false },
    forecastList: [{ dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.05, weather: [{ id: 800 }], main: { temp: 28, humidity: 60 }, wind: { speed: 2 } }],
  }) });
  await calm.go(NOW);
  assert.equal([...calm.store.state.notifications.values()].length, 0);
});

test('a rain-postponed watering task that comes due after the rain gets a soil-reassessment reminder, not a blind "water now"', async () => {
  const calmDry = () => ({
    current: { weatherId: 800, temp: 28, humidity: 60, wind: 2, rain1h: 0, rainingNow: false },
    forecastList: [{ dt: Date.parse('2026-03-10T03:00:00Z') / 1000, pop: 0.05, weather: [{ id: 800 }], main: { temp: 28, humidity: 60 }, wind: { speed: 2 } }],
  });
  const task = { id: 't1', userId: 'u1', userPlantId: 'p1', type: 'WATER', title: 'Water Rose', status: 'PENDING', completed: false, recurrenceDays: 3, postponeCount: 1, reminderDate: new Date('2026-03-10T08:00:00+08:00') };
  const t = setup({ tasks: [task], weather: calmDry });
  await t.go(NOW);
  assert.equal(t.push.sent.length, 1);
  assert.equal(t.push.sent[0].message.title, 'Watering schedule reassessment');
  assert.match(t.push.sent[0].message.body, /Rainfall conditions have improved. Check Rose's soil before completing its postponed watering task/);
  assert.equal(t.store.state.tasks.get('t1').completed, false, 'the system never marks physical care as done');
});
