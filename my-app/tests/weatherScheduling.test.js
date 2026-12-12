import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideWeatherActions,
  taskPatchForDecision,
  adjustmentRecord,
  summarizeCurrent,
  summarizeForecastDays,
  buildWeatherInput,
  rainAssessment,
  dayKey,
  WEATHER_RULES,
} from '../src/algorithms/weatherScheduling.js';

const TZ = 'Asia/Manila';
// 2026-03-10 09:00 Manila = 01:00Z
const NOW = new Date('2026-03-10T01:00:00Z');
const at = (iso) => new Date(iso);

const water = (over = {}) => ({
  id: 't1', userPlantId: 'p1', type: 'WATER', title: 'Water Oregano', auto: true,
  reminderDate: at('2026-03-10T08:00:00+08:00'), recurrenceDays: 3, completed: false, status: 'PENDING', ...over,
});
const plant = (over = {}) => ({ id: 'p1', nickname: 'Oregano', placement: 'outdoor', rainExposure: 'exposed', ...over });
const rainyDay = { pop: 90, rainMm: 8, isRainy: true, max: 29, min: 24, windMax: 4, thunder: false };
const dryDay = { pop: 10, rainMm: 0, isRainy: false, max: 31, min: 25, windMax: 3, thunder: false };
const wx = (over = {}) => ({
  available: true, fetchedAt: NOW,
  current: { weatherId: 800, temp: 30, wind: 3, rain1h: 0, rainingNow: false, description: 'clear sky' },
  today: dryDay, tomorrow: dryDay, ...over,
});
const run = (o = {}) => decideWeatherActions({ now: NOW, tz: TZ, tasks: [water()], plants: [plant()], weather: wx({ today: rainyDay }), ...o });

test('forecast rain + rain-exposed outdoor plant: watering moves to the following day, same time', () => {
  const r = run();
  assert.equal(r.decisions.length, 1);
  const d = r.decisions[0];
  assert.equal(d.action, 'postpone');
  assert.equal(d.ruleId, 'RAIN_FORECAST_POSTPONE');
  assert.equal(dayKey(d.newDate, TZ), '2026-03-11');
  assert.equal(d.newDate.getTime() - d.previousDate.getTime(), 86400000);
  assert.equal(d.notification.kind, 'rain_expected');
  assert.match(d.notification.body, /Oregano/);
  assert.match(d.reason, /Rain is expected/);
  // the original schedule and the reason are recorded
  const patch = taskPatchForDecision(water(), d, NOW, TZ);
  assert.equal(patch.originalReminderDate.getTime(), at('2026-03-10T08:00:00+08:00').getTime());
  assert.equal(patch.postponeCount, 1);
  assert.equal(patch.weatherAdjustment.ruleId, 'RAIN_FORECAST_POSTPONE');
  assert.equal(patch.reminderSentFor, null);
  const rec = adjustmentRecord({ userId: 'u1', decision: d, now: NOW, tz: TZ });
  assert.equal(rec.ruleId, 'RAIN_FORECAST_POSTPONE');
  assert.ok(rec.previousDate && rec.newDate && rec.weatherFetchedAt && rec.createdAt);
});

test('re-running the same weather does not postpone again (idempotent across 30-minute ticks)', () => {
  const first = run();
  const task = { ...water(), ...taskPatchForDecision(water(), first.decisions[0], NOW, TZ) };
  const later = new Date(NOW.getTime() + 30 * 60000);
  const again = decideWeatherActions({ now: later, tz: TZ, tasks: [task], plants: [plant()], weather: wx({ today: rainyDay, fetchedAt: later }) });
  assert.equal(again.decisions.length, 0);
});

test('indoor, sheltered and unknown placement keep their schedule', () => {
  assert.equal(run({ plants: [plant({ placement: 'indoor' })] }).decisions.length, 0);
  assert.equal(run({ plants: [plant({ placement: 'indoor' })] }).kept[0].ruleId, 'INDOOR_KEEP');
  assert.equal(run({ plants: [plant({ rainExposure: 'sheltered' })] }).kept[0].ruleId, 'SHELTERED_KEEP');
  const unknown = run({ plants: [plant({ placement: undefined })] });
  assert.equal(unknown.decisions.length, 0);
  assert.equal(unknown.kept[0].ruleId, 'PLACEMENT_UNKNOWN_KEEP');
});

test('rain does not postpone every plant: only the rain-exposed outdoor one', () => {
  const r = run({
    tasks: [water(), water({ id: 't2', userPlantId: 'p2' }), water({ id: 't3', userPlantId: 'p3' })],
    plants: [plant(), plant({ id: 'p2', placement: 'indoor' }), plant({ id: 'p3', rainExposure: 'sheltered' })],
  });
  assert.deepEqual(r.decisions.map((d) => d.taskId), ['t1']);
});

test('weak rain signals do not postpone (low probability, tiny amount)', () => {
  const weak = { pop: 40, rainMm: 0.4, isRainy: true, max: 30, min: 25, windMax: 3, thunder: false };
  assert.equal(run({ weather: wx({ today: weak }) }).decisions.length, 0);
  assert.equal(rainAssessment(wx({ today: weak })).any, false);
  assert.equal(rainAssessment(wx({ today: { ...dryDay, rainMm: 2.5 } })).forecastRain, true);
});

test('unexpected rain: not in the earlier forecast, detected on the next check', () => {
  const observed = wx({ today: dryDay, current: { weatherId: 502, temp: 27, wind: 4, rain1h: 6, rainingNow: true, description: 'heavy intensity rain' } });
  const r = run({ weather: observed, previous: { rainExpectedToday: false } });
  assert.equal(r.decisions.length, 1);
  assert.equal(r.decisions[0].ruleId, 'RAIN_UNEXPECTED_POSTPONE');
  assert.equal(r.decisions[0].notification.kind, 'rain_detected');
  assert.match(r.decisions[0].notification.body, /may have received rainwater/);
  // when rain WAS forecast, the same observation is just the forecast coming true
  const forecasted = run({ weather: observed, previous: { rainExpectedToday: true } });
  assert.equal(forecasted.decisions[0].ruleId, 'RAIN_FORECAST_POSTPONE');
});

test('completed, cancelled and not-yet-due tasks are never rescheduled', () => {
  const r = run({ tasks: [water({ completed: true, status: 'COMPLETED' }), water({ id: 't2', status: 'CANCELLED' }), water({ id: 't3', reminderDate: at('2026-03-12T08:00:00+08:00') })] });
  assert.equal(r.decisions.length, 0);
});

test('an overdue task from an earlier day still moves to tomorrow (not to a past date)', () => {
  const r = run({ tasks: [water({ reminderDate: at('2026-03-08T08:00:00+08:00') })] });
  assert.equal(dayKey(r.decisions[0].newDate, TZ), '2026-03-11');
});

test('consecutive rainy days cannot postpone watering forever', () => {
  const capped = run({ tasks: [water({ postponeCount: WEATHER_RULES.maxRainPostpones })] });
  assert.equal(capped.decisions[0].action, 'inspect');
  assert.equal(capped.decisions[0].ruleId, 'RAIN_CAP_INSPECT');
  assert.equal(capped.decisions[0].newDate.getTime(), at('2026-03-10T08:00:00+08:00').getTime());

  const longGap = run({
    tasks: [water({ postponeCount: 0 }), water({ id: 'old', completed: true, status: 'COMPLETED', completedAt: at('2026-02-28T08:00:00+08:00') })],
  });
  assert.equal(longGap.decisions.find((d) => d.taskId === 't1').action, 'inspect');
});

test('soil observations: dry soil is never left waiting for rain; moist soil defers watering', () => {
  const dry = run({ plants: [plant({ soilMoisture: { state: 'dry', observedAt: at('2026-03-10T07:00:00+08:00') } })] });
  assert.equal(dry.decisions.length, 0);
  assert.equal(dry.kept[0].ruleId, 'SOIL_DRY_KEEP');
  // an old "dry" observation is ignored
  const stale = run({ plants: [plant({ soilMoisture: { state: 'dry', observedAt: at('2026-03-05T07:00:00+08:00') } })] });
  assert.equal(stale.decisions[0].ruleId, 'RAIN_FORECAST_POSTPONE');
  // moist soil defers even an indoor plant on a dry day
  const moist = run({ weather: wx(), plants: [plant({ placement: 'indoor', soilMoisture: { state: 'moist', observedAt: at('2026-03-10T07:30:00+08:00') } })] });
  assert.equal(moist.decisions[0].ruleId, 'SOIL_MOIST_DEFER');
});

test('weather unavailable or stale: no schedule change, and it says so', () => {
  const none = decideWeatherActions({ now: NOW, tz: TZ, tasks: [water()], plants: [plant()], weather: { available: false } });
  assert.equal(none.disclosure, 'weather_unavailable');
  assert.equal(none.decisions.length, 0);
  const stale = run({ weather: wx({ today: rainyDay, fetchedAt: new Date(NOW.getTime() - 5 * 3600000) }) });
  assert.equal(stale.disclosure, 'weather_unavailable');
  assert.equal(stale.decisions.length, 0);
});

test('high temperature adds one heat check for outdoor plants only, and never duplicates it', () => {
  const hot = wx({ current: { weatherId: 800, temp: 37, wind: 2, rainingNow: false }, today: { ...dryDay, max: 38 } });
  const r = run({ weather: hot, tasks: [], plants: [plant(), plant({ id: 'p2', placement: 'indoor' })] });
  assert.equal(r.extraTasks.length, 1);
  assert.equal(r.extraTasks[0].plantId, 'p1');
  assert.equal(r.extraTasks[0].ruleId, 'HEAT_INSPECT');
  const existing = { id: 'h', userPlantId: 'p1', subtype: 'HEAT_CHECK', type: 'CUSTOM', reminderDate: at('2026-03-10T10:00:00+08:00'), status: 'PENDING' };
  assert.equal(run({ weather: hot, tasks: [existing] }).extraTasks.length, 0);
});

test('wind and severe-weather alerts only exist for people with outdoor plants', () => {
  const windy = wx({ current: { weatherId: 800, temp: 28, wind: 12, rainingNow: false }, today: { ...dryDay, windMax: 12 } });
  const a = run({ weather: windy, tasks: [] });
  assert.equal(a.alerts[0].ruleId, 'WIND_PROTECT');
  assert.deepEqual(a.alerts[0].plantIds, ['p1']);
  assert.equal(run({ weather: windy, tasks: [], plants: [plant({ placement: 'indoor' })] }).alerts.length, 0);
  const storm = wx({ current: { weatherId: 781, temp: 28, wind: 20, rainingNow: false }, today: dryDay });
  assert.equal(run({ weather: storm, tasks: [] }).alerts[0].ruleId, 'SEVERE_ALERT');
});

test('forecast summaries use the USER day, not UTC (late evening UTC is tomorrow in Manila)', () => {
  const raw = {
    list: [
      { dt: Date.parse('2026-03-10T10:00:00Z') / 1000, pop: 0.2, rain: {}, weather: [{ id: 800 }], main: { temp: 30 }, wind: { speed: 3 } }, // 18:00 Manila, same day
      { dt: Date.parse('2026-03-10T17:00:00Z') / 1000, pop: 0.9, rain: { '3h': 7 }, weather: [{ id: 501 }], main: { temp: 26 }, wind: { speed: 5 } }, // 01:00 Mar 11 Manila
    ],
  };
  const days = summarizeForecastDays(raw, TZ);
  assert.equal(days['2026-03-10'].pop, 20);
  assert.equal(days['2026-03-11'].pop, 90);
  assert.equal(days['2026-03-11'].rainMm, 7);
  assert.equal(days['2026-03-11'].isRainy, true);
  const cur = summarizeCurrent({ weather: [{ id: 501, description: 'moderate rain' }], main: { temp: 27 }, wind: { speed: 3 }, rain: { '1h': 3.2 }, dt: 1 });
  assert.equal(cur.rainingNow, true);
  assert.equal(summarizeCurrent({ weather: [{ id: 500 }], main: {}, wind: {}, rain: { '1h': 0.2 } }).rainingNow, false);
  const input = buildWeatherInput({ current: cur, forecastDays: days, now: new Date('2026-03-10T05:00:00Z'), tz: TZ });
  assert.equal(input.available, true);
  assert.equal(input.today.pop, 20);
  assert.equal(input.tomorrow.pop, 90);
});

test('heavy rain: drainage alert for rain-exposed outdoor plants only; severe supersedes it; sheltered/indoor get none', () => {
  const heavy = wx({ current: { weatherId: 502, temp: 27, wind: 3, rain1h: 2, rainingNow: true, description: 'heavy rain' }, today: { ...rainyDay, rainMm: 22 } });
  const a = run({ weather: heavy, tasks: [] });
  assert.deepEqual(a.alerts.map((x) => x.ruleId), ['HEAVY_RAIN_DRAINAGE']);
  assert.deepEqual(a.alerts[0].plantIds, ['p1']);
  assert.equal(run({ weather: heavy, tasks: [], plants: [plant({ rainExposure: 'sheltered' })] }).alerts.length, 0);
  assert.equal(run({ weather: heavy, tasks: [], plants: [plant({ placement: 'indoor' })] }).alerts.length, 0);
  const moderate = wx({ today: { ...rainyDay, rainMm: WEATHER_RULES.heavyRainMmDay - 1 } });
  assert.equal(run({ weather: moderate, tasks: [] }).alerts.length, 0);
  const severe = wx({ today: { ...rainyDay, rainMm: WEATHER_RULES.severeRainMmDay + 1 } });
  assert.deepEqual(run({ weather: severe, tasks: [] }).alerts.map((x) => x.ruleId), ['SEVERE_ALERT']);
  const byHour = wx({ current: { weatherId: 503, temp: 27, wind: 3, rain1h: WEATHER_RULES.heavyRainMm1h, rainingNow: true }, today: rainyDay });
  assert.equal(run({ weather: byHour, tasks: [] }).alerts[0].ruleId, 'HEAVY_RAIN_DRAINAGE');
});

test('thresholds are explicit, ordered and documented in one place', () => {
  const R = WEATHER_RULES;
  assert.ok(R.meaningfulRainMm < R.heavyRainMmDay && R.heavyRainMmDay < R.severeRainMmDay);
  assert.ok(R.windMs < R.severeWindMs);
  for (const k of ['meaningfulRainMm', 'heavyRainMmDay', 'heavyRainMm1h', 'heatC', 'windMs', 'severeWindMs', 'staleWeatherMinutes']) assert.ok(Number.isFinite(R[k]) && R[k] > 0, k);
});
