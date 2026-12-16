// The scheduled run (every ~30 minutes, started by an authenticated request to
// /api/cron/tick). It works whether or not any browser is open:
//
//   1. retry pushes that were accepted earlier but not yet sent  (recovery)
//   2. per weather cell: fetch/reuse the weather (shared by all users there)
//   3. per user: decide weather adjustments with the PURE rule engine,
//      apply them atomically (adjustment history + notification + task update)
//   4. announce due / overdue care tasks once per schedule
//   5. dispatch Web Push notifications, remove dead tokens, retry transient failures
//
// All business rules live in src/algorithms/*. This file only orchestrates.
// Every write is idempotent (deterministic ids, create-if-absent, transactions),
// so running twice — or two overlapping runs — cannot duplicate anything.

import {
  decideWeatherActions,
  buildWeatherInput,
  summarizeCurrent,
  summarizeForecastDays,
  taskPatchForDecision,
  adjustmentRecord,
  rainAssessment,
  dayKey,
  toJsDate,
  dailyWeatherSummary,
  isCheckDue,
  WEATHER_RULES,
  WEATHER_RULES_VERSION,
} from '../../src/algorithms/weatherScheduling.js';
import {
  prefAllows,
  dueTasksToNotify,
  overdueTasksToNotify,
  messageForTask,
  groupedWeatherMessage,
  limitBurst,
  notificationId,
  classifyFcmError,
} from '../../src/algorithms/notificationPolicy.js';

import { isPlantActive } from '../../src/algorithms/plantLifecycle.js';

const OWM = 'https://api.openweathermap.org/data/2.5';
export const WEATHER_FRESH_MS = 25 * 60_000; // the cron is every 30 min: always refetch, but share within a run
export const MAX_PUSH_ATTEMPTS = 3;

// ── weather ─────────────────────────────────────────────────

function reduceForecastList(list = []) {
  return list.map((e) => ({
    dt: e.dt,
    pop: e.pop ?? 0,
    rain: e.rain?.['3h'] ? { '3h': e.rain['3h'] } : undefined,
    weather: [{ id: e.weather?.[0]?.id ?? 800 }],
    main: { temp: e.main?.temp ?? null, humidity: e.main?.humidity ?? null },
    wind: { speed: e.wind?.speed ?? 0 },
  }));
}

export async function fetchCellWeather({ lat, lon, apiKey, fetchImpl = fetch, now = new Date() }) {
  const get = async (kind) => {
    const r = await fetchImpl(`${OWM}/${kind}?lat=${lat}&lon=${lon}&units=metric&appid=${encodeURIComponent(apiKey)}`, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`weather ${kind} ${r.status}`);
    return r.json();
  };
  const [cur, fc] = await Promise.all([get('weather'), get('forecast')]);
  return { current: summarizeCurrent(cur), forecastList: reduceForecastList(fc.list), fetchedAt: now };
}

/** Fresh cache -> reuse; else fetch; on failure fall back to the old cache (the rules refuse stale data). */
async function weatherForCell(ctx, cell) {
  const { store, now } = ctx;
  const cached = await store.getWeatherCache(cell.geoKey);
  const cachedAt = toJsDate(cached?.fetchedAt);
  if (cached && cachedAt && now - cachedAt < WEATHER_FRESH_MS) return { ...cached, fetchedAt: cachedAt, source: 'cache' };
  try {
    const fresh = await ctx.fetchWeather({ lat: cell.lat, lon: cell.lon, now });
    await store.setWeatherCache(cell.geoKey, { ...fresh, lastEval: cached?.lastEval ?? null });
    ctx.stats.weatherFetches += 1;
    return { ...fresh, lastEval: cached?.lastEval ?? null, source: 'fresh' };
  } catch (err) {
    ctx.stats.weatherErrors += 1;
    ctx.log('weather fetch failed', cell.geoKey, err?.message);
    return cached ? { ...cached, fetchedAt: cachedAt, source: 'stale' } : null;
  }
}

// ── notifications ───────────────────────────────────────────

async function dispatchPush(ctx, uid, settings, notif, opts = {}) {
  const { store, push } = ctx;
  const { id, doc } = notif;
  if (!prefAllows(settings, doc.kind)) {
    await store.updateNotification(id, { pushStatus: 'skipped_pref' });
    return 'skipped_pref';
  }
  let devices = ctx.deviceCache.get(uid);
  if (!devices) {
    devices = await store.getDevices(uid);
    ctx.deviceCache.set(uid, devices);
  }
  if (opts.tokens) devices = devices.filter((d) => opts.tokens.includes(d.token)); // e.g. the single device being tested
  if (!devices.length) {
    await store.updateNotification(id, { pushStatus: 'no_devices' });
    return 'no_devices';
  }
  const attempts = (doc.pushAttempts || 0) + 1;
  let results;
  try {
    results = await push.send(devices.map((d) => d.token), { title: doc.title, body: doc.body, url: doc.url, kind: doc.kind, notificationId: id, tag: doc.tag, silent: settings?.notificationSoundEnabled === false, testId: opts.testId, priority: doc.priority }, devices);
  } catch (err) {
    ctx.log('fcm send failed', err?.code || err?.message);
    results = devices.map((d) => ({ token: d.token, ok: false, code: err?.code || 'push/network' }));
  }
  ctx.lastFcmResults = results;
  let accepted = 0;
  let transient = 0;
  for (const r of results) {
    if (r.ok) { accepted += 1; continue; }
    const action = classifyFcmError(r.code);
    if (action === 'remove') {
      const dev = devices.find((d) => d.token === r.token);
      if (dev) await store.removeDevice(uid, dev.id);
      ctx.deviceCache.delete(uid);
      ctx.stats.tokensRemoved += 1;
    } else if (action === 'retry') transient += 1;
  }
  let status;
  if (accepted > 0) status = 'accepted_by_push_service'; // the push service took it; this is NOT proof the phone showed it
  else if (transient > 0 && attempts < MAX_PUSH_ATTEMPTS) status = 'pending';
  else status = 'failed';
  ctx.stats.push[status === 'accepted_by_push_service' ? 'accepted' : status === 'pending' ? 'retry' : 'failed'] += 1;
  await store.updateNotification(id, { pushStatus: status, pushAttempts: attempts, pushedAt: new Date(), pushAccepted: accepted, pushFailed: results.length - accepted });
  return status;
}

/** Hour of day (0-23) in the user's timezone. */
function localHour(date, tz) {
  const h = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(date);
  return Number(h);
}

function makeNotification({ uid, kind, ref, slot, title, body, url, extra = {} }) {
  return {
    id: notificationId({ kind, ref, slot }),
    doc: { userId: uid, kind, title, body, url: url || '/dashboard', read: false, pushStatus: 'pending', pushAttempts: 0, ...extra },
  };
}

async function emit(ctx, uid, settings, notif) {
  const created = await ctx.store.createNotificationOnce(notif);
  if (!created) return false; // same event already recorded (and pushed or queued for retry)
  ctx.stats.notifications += 1;
  await dispatchPush(ctx, uid, settings, notif);
  return true;
}

// ── per user ────────────────────────────────────────────────

async function processUser(ctx, user, weatherData) {
  const { store, now } = ctx;
  const { uid, settings, tz } = user;
  const plants = await store.getPlants(uid);
  let tasks = await store.getPendingTasks(uid);
  const plantName = new Map(plants.map((p) => [p.id, p.nickname || p.commonName || 'your plant']));

  // 1. weather-based decisions
  const forecastDays = weatherData ? summarizeForecastDays({ list: weatherData.forecastList || [] }, tz) : null;
  const weather = weatherData
    ? buildWeatherInput({ current: weatherData.current, forecastDays, now, tz, fetchedAt: weatherData.fetchedAt })
    : { available: false };
  const todayKey = dayKey(now, tz);
  const prevEval = weatherData?.lastEval;
  const previous = { rainExpectedToday: prevEval?.dayKey === todayKey ? prevEval.forecastRain : null };
  const result = decideWeatherActions({ now, tz, tasks, plants, weather, previous });
  if (result.disclosure) ctx.stats.weatherUnavailableUsers += 1;

  const adjustedNotifs = [];
  for (const d of result.decisions) {
    const task = tasks.find((t) => t.id === d.taskId);
    if (!task) continue;
    const patch = taskPatchForDecision(task, d, now, tz);
    const record = adjustmentRecord({ userId: uid, decision: d, now, tz });
    const n = d.notification || { kind: 'schedule_changed', title: 'Check the soil', body: d.reason, url: `/plants/${d.plantId}` };
    const notif = makeNotification({
      uid, kind: n.kind, ref: d.taskId, slot: todayKey, title: n.title, body: n.body, url: n.url || `/plants/${d.plantId}`,
      extra: { taskId: d.taskId, plantId: d.plantId, ruleId: d.ruleId, priority: 'advisory', rulesVersion: WEATHER_RULES_VERSION },
    });
    const applied = await store.applyAdjustment(uid, { task, patch, record, notification: notif });
    if (!applied) continue;
    ctx.stats.adjustments += 1;
    ctx.stats.notifications += 1;
    tasks = tasks.map((t) => (t.id === task.id ? { ...t, ...patch } : t));
    adjustedNotifs.push(notif);
  }

  // Several plants hit by the same weather event: one phone alert, every in-app record kept.
  const byKind = new Map();
  for (const n of adjustedNotifs) byKind.set(n.doc.kind, [...(byKind.get(n.doc.kind) || []), n]);
  for (const [kind, list] of byKind) {
    if (list.length < 2) { await dispatchPush(ctx, uid, settings, list[0]); continue; }
    const [first, ...rest] = list;
    for (const n of rest) await store.updateNotification(n.id, { pushStatus: 'grouped', groupedInto: first.id });
    const g = groupedWeatherMessage(kind, list.length);
    await dispatchPush(ctx, uid, settings, { id: first.id, doc: { ...first.doc, title: g.title, body: g.body, url: g.url } });
  }

  for (const extra of result.extraTasks) {
    const created = await store.createTaskOnce(uid, extra.dedupeKey, {
      userPlantId: extra.plantId,
      title: extra.title,
      type: 'CUSTOM',
      subtype: extra.subtype,
      reminderDate: extra.dueAt,
      completed: false,
      status: 'PENDING',
      auto: true,
      source: 'WEATHER',
      note: extra.note,
      weatherRule: extra.ruleId,
      weatherReason: extra.reason,
      rulesVersion: WEATHER_RULES_VERSION,
    });
    if (created) {
      ctx.stats.extraTasks += 1;
      tasks.push({ id: 'new', userPlantId: extra.plantId, type: 'CUSTOM', subtype: extra.subtype, reminderDate: extra.dueAt, status: 'PENDING', title: extra.title });
    }
  }

  for (const alert of result.alerts) {
    await emit(ctx, uid, settings, makeNotification({
      uid, kind: alert.kind, ref: `${uid}_${alert.ruleId}`, slot: todayKey, title: alert.title, body: alert.body, url: alert.url,
      extra: { ruleId: alert.ruleId, plantIds: alert.plantIds, priority: alert.priority || 'advisory', rulesVersion: WEATHER_RULES_VERSION, weather: alert.evidence },
    }));
  }

  // optional once-a-day plant-care forecast, built from the same decisions (opt-in; never repeated that day)
  if (settings?.dailyWeatherSummary === true && localHour(now, tz) >= (Number(settings.dailySummaryHour) || WEATHER_RULES.summaryDefaultHour)) {
    const sum = dailyWeatherSummary({ result, weather, now, tz });
    if (sum) {
      await emit(ctx, uid, settings, makeNotification({
        uid, kind: 'weather_summary', ref: uid, slot: sum.slot, title: sum.title, body: sum.body, url: sum.url,
        extra: { priority: 'info', rulesVersion: WEATHER_RULES_VERSION },
      }));
    }
  }

  // 2. due + overdue care tasks
  const known = new Set(plants.map((p) => p.id));
  const gone = new Set(tasks.filter((t) => t.userPlantId && !known.has(t.userPlantId)).map((t) => t.userPlantId));
  const fresh = tasks.filter((t) => t.id !== 'new' && t.source !== 'WEATHER'); // weather tasks are already announced by their alert
  const due = dueTasksToNotify({ tasks: fresh, now, archivedPlantIds: gone });
  const overdue = overdueTasksToNotify({ tasks: fresh, now, archivedPlantIds: gone });

  const prepared = [
    ...due.map(({ task, slot }) => ({ task, slot, overdue: false })),
    ...overdue.map(({ task, slot }) => ({ task, slot, overdue: true })),
  ].map((x) => {
    const m = messageForTask(x.task, plantName.get(x.task.userPlantId), { overdue: x.overdue });
    // A watering task that rain pushed back is now due and the rain has passed: ask for a soil check, not blind watering.
    const recovered = !x.overdue && x.task.type === 'WATER' && Number(x.task.postponeCount) > 0 && weather.available && !rainAssessment(weather).any;
    if (recovered) {
      const nm = plantName.get(x.task.userPlantId) || 'your plant';
      return { ...x, message: { ...m, title: 'Watering schedule reassessment', body: `Rainfall conditions have improved. Check ${nm}'s soil before completing its postponed watering task.` } };
    }
    return { ...x, message: m };
  });

  const { individual, summary } = limitBurst(prepared);
  for (const x of prepared) {
    // history for every task; the push may be grouped into one summary
    const notif = makeNotification({
      uid, kind: x.message.kind, ref: x.task.id, slot: `${x.overdue ? 'o' : 'd'}${x.slot}`,
      title: x.message.title, body: x.message.body, url: x.message.url, extra: { taskId: x.task.id, plantId: x.task.userPlantId || null },
    });
    const grouped = summary && !individual.includes(x);
    if (grouped) notif.doc.pushStatus = 'grouped';
    const created = await store.createNotificationOnce(notif);
    if (created) {
      ctx.stats.notifications += 1;
      if (!grouped) await dispatchPush(ctx, uid, settings, notif);
    }
    await store.markTask(x.task.id, x.overdue ? { overdueSentFor: x.slot } : { reminderSentFor: x.slot });
  }
  if (summary && prepared.length) {
    const slot = String(Math.floor(now.getTime() / (30 * 60_000)));
    await emit(ctx, uid, settings, makeNotification({ uid, kind: summary.kind, ref: `${uid}_summary`, slot, title: summary.title, body: summary.body, url: summary.url }));
  }

  return { rain: rainAssessment(weather) };
}

// ── recovery ────────────────────────────────────────────────

async function retryPending(ctx) {
  const pending = await ctx.store.getPendingPushes(50);
  for (const n of pending) {
    if ((n.pushAttempts || 0) >= MAX_PUSH_ATTEMPTS) {
      await ctx.store.updateNotification(n.id, { pushStatus: 'failed' });
      continue;
    }
    // never push about a task that was finished or cancelled in the meantime
    if (n.taskId) {
      const t = await ctx.store.getTask(n.taskId);
      if (!t || t.completed === true || ['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(t.status)) {
        await ctx.store.updateNotification(n.id, { pushStatus: 'cancelled' });
        continue;
      }
    }
    // ...nor about a plant the user stopped caring for (or deleted) after the push was queued
    const plantRef = n.plantId || n.userPlantId;
    if (plantRef) {
      const plant = await ctx.store.getPlantOwner(plantRef);
      if (!isPlantActive(plant)) {
        await ctx.store.updateNotification(n.id, { pushStatus: 'cancelled' });
        continue;
      }
    }
    const settings = await ctx.store.getUserSettings(n.userId);
    const { id, ...doc } = n;
    await dispatchPush(ctx, n.userId, settings, { id, doc });
    ctx.stats.push.recovered += 1;
  }
}

// ── entry point ─────────────────────────────────────────────

/**
 * @param {object} deps
 * @param {object} deps.store           createAdminStore() or a fake
 * @param {{send:Function}} deps.push   createPushSender() or a fake
 * @param {Function} deps.fetchWeather  ({lat,lon,now}) => {current, forecastList, fetchedAt}
 */
export function newStats() {
  return {
    users: 0, usersNotDue: 0, weatherFetches: 0, weatherErrors: 0, weatherUnavailableUsers: 0, adjustments: 0, extraTasks: 0, notifications: 0, tokensRemoved: 0,
    push: { accepted: 0, failed: 0, retry: 0, recovered: 0 }, partial: false, skipped: null, errors: 0,
  };
}

/** Context for sending a single notification outside a full run (push endpoint). */
export function makeSendContext(store, push, log = () => {}) {
  return { store, push, now: new Date(), log, deviceCache: new Map(), stats: newStats() };
}

export { emit, makeNotification, dispatchPush };

export async function runTick({ store, push, fetchWeather, now = new Date(), budgetMs = 50_000, log = () => {} }) {
  const startedAt = Date.now();
  const stats = newStats();
  const holder = await store.acquireLock(now, budgetMs + 15_000);
  if (!holder) return { ...stats, skipped: 'locked' };
  const ctx = { store, push, fetchWeather, now, log, stats, deviceCache: new Map() };
  try {
    try { await retryPending(ctx); } catch (err) { stats.errors += 1; log('retryPending failed', err?.message); }

    const allUsers = await store.listUsers();
    // each user decides how often background checks run (5 / 20 / 30 / 60 min); the scheduler may be slower than that
    const users = allUsers.filter((u) => isCheckDue({ settings: u.settings, checkedAt: u.weatherCheckedAt, now }));
    stats.usersNotDue = allUsers.length - users.length;
    const cells = new Map();
    for (const u of users) {
      if (!cells.has(u.geoKey)) cells.set(u.geoKey, { geoKey: u.geoKey, lat: u.lat, lon: u.lon, users: [] });
      cells.get(u.geoKey).users.push(u);
    }

    for (const cell of cells.values()) {
      if (Date.now() - startedAt > budgetMs) { stats.partial = true; break; }
      const weatherData = await weatherForCell(ctx, cell);
      const tzForCell = cell.users[0].tz;
      let evalNow = null;
      for (const user of cell.users) {
        if (Date.now() - startedAt > budgetMs) { stats.partial = true; break; }
        try {
          const r = await processUser(ctx, user, weatherData);
          stats.users += 1;
          await store.markWeatherChecked?.(user.uid, now);
          evalNow = r.rain;
        } catch (err) {
          stats.errors += 1;
          log('user failed', user.uid, err?.message);
        }
      }
      if (weatherData && evalNow) {
        try {
          await store.setWeatherCache(cell.geoKey, { lastEval: { dayKey: dayKey(now, tzForCell), forecastRain: evalNow.forecastRain, observedRain: evalNow.observedRain, at: now } });
        } catch (err) { log('cache update failed', err?.message); }
      }
    }
  } finally {
    await store.releaseLock(holder);
  }
  try {
    await store.recordRun?.({ ...stats, durationMs: Date.now() - startedAt });
  } catch (err) {
    log('recordRun failed', err?.message);
  }
  return stats;
}
