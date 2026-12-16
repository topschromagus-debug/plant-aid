// ============================================================
// weatherScheduling.js — PlantAid Weather-Based Adaptive Scheduling
//
// Pure, deterministic, explainable rules. Gemini is not involved: every
// decision names the rule that made it (ruleId) and the data it used.
// The same module runs in the browser (while the app is open) and in the
// scheduled Vercel function (when the app is closed).
//
// Rules (first match wins per watering task):
//   SOIL_DRY_KEEP            soil confirmed dry (<12 h)      -> keep, never wait for rain
//   SOIL_MOIST_DEFER         soil confirmed moist (<24 h)     -> postpone 1 day
//   INDOOR_KEEP              indoor plant                     -> keep
//   SHELTERED_KEEP           outdoor but sheltered            -> keep (rain does not reach soil)
//   PLACEMENT_UNKNOWN_KEEP   placement not answered yet       -> keep
//   RAIN_FORECAST_POSTPONE   rain-exposed outdoor + meaningful rain forecast today -> postpone 1 day
//   RAIN_UNEXPECTED_POSTPONE same, but the rain was NOT in the earlier forecast
//   RAIN_CAP_INSPECT         already postponed MAX times, or too long since
//                            last watering -> do not postpone; inspect the soil
// Extra rules (not watering-task changes):
//   HEAT_INSPECT   hot day -> add a heat-stress check (once per plant per day)
//   WIND_PROTECT   strong wind -> protective alert (once per day)
//   SEVERE_ALERT   thunderstorm / extreme weather -> alert (once per day)
//   HEAVY_RAIN_DRAINAGE  heavy rain (rain-exposed outdoor plants) -> check drainage / waterlogging (once per day)
//   HEAT_EXTREME / HEAT_INSPECT  extreme / hot day, outdoor plants -> soil + heat-stress check task + alert
//   HOT_DRY_INSPECT   hot, dry air and no rain -> moisture check task + alert (not when HEAT already fired)
//   SUN_SENSITIVE     hot, clear day and a shade-loving outdoor plant -> move-to-shade advice (no task)
//   LOW_HUMIDITY_CHECK / HIGH_HUMIDITY_CHECK  sustained humidity extremes -> leaf/airflow inspection, never a diagnosis
//   LOW_TEMP_PROTECT  cold night/day -> protect cold-sensitive outdoor plants
//   Priority when evidence conflicts: severe weather > heat/cold/humidity concerns > soil observations > rain
//   postponement > general advice. No rule ever says "water now": every instruction is "check the soil first".
//   NOT implemented (needs weather history or data the provider does not give us): extended dry-period tracking,
//   extended overcast tracking, UV index, official government warnings.
//   WEATHER_UNAVAILABLE -> change nothing, say so
//
// "Meaningful rain" and the other thresholds are PROVISIONAL (WEATHER_RULES).
// ============================================================

export const WEATHER_RULES_VERSION = 'wx-rules-2.0.0';

export const WEATHER_RULES = {
  meaningfulRainMm: 2, // forecast rain total for the day
  likelyPop: 70, // % probability of precipitation that counts as "likely" when the weather code is rain
  observedRainMm1h: 1, // mm in the last hour that counts as rain actually falling
  maxRainPostpones: 2, // consecutive postponements before we force a soil inspection
  soilDryFreshHours: 12,
  soilMoistFreshHours: 24,
  heatC: 35,
  windMs: 10, // ~36 km/h
  severeWindMs: 17, // ~61 km/h
  severeRainMmDay: 30,
  heavyRainMmDay: 20, // daily total (mm) from which rain is "heavy" for potted/bedded plants: drainage matters
  heavyRainMm1h: 7.5, // mm in one hour: the usual "heavy rain" band of tropical weather services
  staleWeatherMinutes: 120, // do not act on weather older than this
  extremeHeatC: 38,
  hotDryC: 33, // hot day...
  dryHumidityPct: 45, // ...with dry air and no rain => extra moisture inspection
  sunnyHotC: 32, // clear + this warm: shade-loving plants may scorch
  lowHumidityPct: 30, // current AND day average must both be low (sustained, not a blip)
  lowHumidityAvgPct: 40,
  highHumidityPct: 85,
  highHumidityAvgPct: 80,
  coldC: 12, // general fallback: there is no per-species temperature range in the plant data
  droughtTolerantEveryDays: 7, // PROXY: a plant watered at most weekly is treated as drought tolerant
  shadeSensitiveLight: ['low', 'shade'], // plant.sunlight values that dislike hot direct sun
  summaryDefaultHour: 7, // local hour for the optional daily weather-care summary
};

// Every value above is a PROVISIONAL general-purpose default taken from common horticultural guidance and
// local weather-service bands. None is a validated per-species requirement: PlantAid has no species
// temperature/humidity ranges, so plant-specific behaviour is limited to the placement, exposure, light and
// watering-frequency fields the plant record really has.

// OpenWeatherMap condition codes
const isThunderOrRainCode = (id) => (id >= 200 && id < 300) || (id >= 500 && id < 600);
// light rain (500) and drizzle (3xx) rarely wet the soil enough to skip watering
const isMeaningfulObservedCode = (id) =>
  (id >= 200 && id < 300) || [501, 502, 503, 504, 511, 520, 521, 522, 531].includes(id);

// ── date helpers (timezone-aware, no DST assumptions) ────────

export function dayKey(date, tz = 'UTC') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export const daysBetweenKeys = (a, b) => dayNumber(b) - dayNumber(a);

export function toJsDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

import { isPlantActive } from './plantLifecycle.js';

const isDone = (t) => t?.completed === true || t?.status === 'COMPLETED' || t?.status === 'CANCELLED' || t?.status === 'ARCHIVED';

// ── weather summaries (shared by browser + server) ───────────

/** Reduce an OpenWeatherMap /weather response to what the rules need. */
export function summarizeCurrent(raw) {
  if (!raw) return null;
  const weatherId = raw.weather?.[0]?.id ?? 800;
  const rain1h = Number(raw.rain?.['1h'] ?? 0) || 0;
  return {
    weatherId,
    description: raw.weather?.[0]?.description ?? '',
    temp: raw.main?.temp ?? null,
    humidity: raw.main?.humidity ?? null,
    clouds: raw.clouds?.all ?? null,
    wind: raw.wind?.speed ?? 0,
    gust: raw.wind?.gust ?? null,
    rain1h,
    rainingNow: isMeaningfulObservedCode(weatherId) || rain1h >= WEATHER_RULES.observedRainMm1h,
    observedAt: raw.dt ? new Date(raw.dt * 1000) : null,
  };
}

/**
 * Reduce an OpenWeatherMap /forecast response to per-day summaries keyed by
 * the USER's local day (tz), so "today" means the user's today.
 * @returns {Record<string, {pop:number, rainMm:number, isRainy:boolean, max:number, min:number, windMax:number, thunder:boolean, entries:number}>}
 */
export function summarizeForecastDays(raw, tz = 'UTC') {
  const days = {};
  for (const e of raw?.list ?? []) {
    const key = dayKey(new Date(e.dt * 1000), tz);
    const d = (days[key] ??= { pop: 0, rainMm: 0, isRainy: false, max: -Infinity, min: Infinity, windMax: 0, thunder: false, entries: 0, humSum: 0, humN: 0 });
    const id = e.weather?.[0]?.id ?? 800;
    d.pop = Math.max(d.pop, Math.round((e.pop ?? 0) * 100));
    d.rainMm += Number(e.rain?.['3h'] ?? 0) || 0;
    if (isThunderOrRainCode(id)) d.isRainy = true;
    if (id >= 200 && id < 300) d.thunder = true;
    d.max = Math.max(d.max, e.main?.temp ?? -Infinity);
    d.min = Math.min(d.min, e.main?.temp ?? Infinity);
    d.windMax = Math.max(d.windMax, e.wind?.speed ?? 0);
    if (Number.isFinite(e.main?.humidity)) { d.humSum += e.main.humidity; d.humN += 1; }
    d.entries += 1;
  }
  for (const d of Object.values(days)) {
    d.rainMm = Math.round(d.rainMm * 10) / 10;
    d.humidityAvg = d.humN ? Math.round(d.humSum / d.humN) : null; // null = not provided: never guessed
    delete d.humSum;
    delete d.humN;
  }
  return days;
}

/** Build the single `weather` object that decideWeatherActions() needs. */
export function buildWeatherInput({ current, forecastDays, now, tz, fetchedAt }) {
  const todayKey = dayKey(now, tz);
  return {
    available: Boolean(current || (forecastDays && forecastDays[todayKey])),
    fetchedAt: fetchedAt ?? now,
    current: current ?? null,
    today: forecastDays?.[todayKey] ?? null,
    tomorrow: forecastDays?.[dayKey(new Date(now.getTime() + 86400000), tz)] ?? null,
  };
}

/** Is there meaningful rain today (forecast), and is it falling now (observed)? */
export function rainAssessment(weather) {
  const R = WEATHER_RULES;
  const today = weather?.today;
  const forecastRain = Boolean(
    today && (today.rainMm >= R.meaningfulRainMm || (today.pop >= R.likelyPop && today.isRainy)),
  );
  const observedRain = Boolean(weather?.current?.rainingNow);
  return { forecastRain, observedRain, any: forecastRain || observedRain };
}

// ── core decision function ───────────────────────────────────

const plantLabel = (plant) => plant?.nickname || plant?.commonName || plant?.name || 'your plant';

function freshWithin(obs, hours, now) {
  const at = toJsDate(obs?.observedAt);
  return Boolean(at && now - at <= hours * 3600000 && now - at >= -60000);
}

function daysSinceLastWatered(plant, tasks, now) {
  let last = toJsDate(plant?.lastWateredAt);
  for (const t of tasks) {
    if (t.userPlantId !== plant.id || t.type !== 'WATER' || !isDone(t)) continue;
    const at = toJsDate(t.completedAt) || toJsDate(t.reminderDate);
    if (at && (!last || at > last)) last = at;
  }
  return last ? (now - last) / 86400000 : null;
}

/**
 * @param {object} input
 * @param {Date}   input.now
 * @param {string} input.tz               IANA timezone of the user
 * @param {Array}  input.tasks            reminder docs (id, userPlantId, type, reminderDate, ...)
 * @param {Array}  input.plants           userPlants docs (id, nickname, placement, rainExposure, soilMoisture, ...)
 * @param {object} input.weather          buildWeatherInput()
 * @param {{rainExpectedToday?:boolean|null}} [input.previous]  earlier forecast, to spot "unexpected" rain
 * @returns {{ decisions:Array, kept:Array, alerts:Array, extraTasks:Array, disclosure:string|null, rulesVersion:string }}
 */
export function decideWeatherActions({ now = new Date(), tz = 'UTC', tasks = [], plants = [], weather, previous = {} }) {
  const R = WEATHER_RULES;
  const out = { decisions: [], kept: [], alerts: [], extraTasks: [], disclosure: null, rulesVersion: WEATHER_RULES_VERSION };

  const fetchedAt = toJsDate(weather?.fetchedAt);
  const stale = fetchedAt ? now - fetchedAt > R.staleWeatherMinutes * 60000 : true;
  if (!weather?.available || stale) {
    out.disclosure = 'weather_unavailable';
    return out; // never change a schedule based on missing/old weather
  }

  const todayKey = dayKey(now, tz);
  plants = plants.filter(isPlantActive); // archived / deleted plants get no weather tasks, alerts or adjustments
  const plantById = new Map(plants.map((p) => [p.id, p]));
  const rain = rainAssessment(weather);
  // Unexpected = rain is actually falling now, but the earlier forecast said no meaningful rain today.
  const unexpected = rain.observedRain && previous?.rainExpectedToday === false;
  const weatherInfo = {
    condition: weather.current?.description || (weather.today?.isRainy ? 'rain' : ''),
    pop: weather.today?.pop ?? null,
    rainMm: weather.today?.rainMm ?? null,
    temp: weather.current?.temp ?? null,
    fetchedAt,
  };

  // ── watering tasks ─────────────────────────────────────────
  for (const task of tasks) {
    if (task?.type !== 'WATER' || isDone(task)) continue;
    const plant = plantById.get(task.userPlantId);
    if (!plant) continue;
    const due = toJsDate(task.reminderDate);
    if (!due) continue;
    const dueKey = dayKey(due, tz);
    if (daysBetweenKeys(todayKey, dueKey) > 0) continue; // not due yet / already moved: reassessed on its day
    const name = plantLabel(plant);
    const base = { taskId: task.id, plantId: plant.id, plantName: name, previousDate: due, weather: weatherInfo };
    const keep = (ruleId, reason) => out.kept.push({ ...base, ruleId, reason });

    // soil observations beat the weather
    if (plant.soilMoisture?.state === 'dry' && freshWithin(plant.soilMoisture, R.soilDryFreshHours, now)) {
      keep('SOIL_DRY_KEEP', `The soil was checked and is dry, so watering stays on schedule even if rain is coming.`);
      continue;
    }

    const postponeCount = Number(task.postponeCount) || 0;
    const sinceWater = daysSinceLastWatered(plant, tasks, now);
    const every = Number(task.recurrenceDays) || null;
    const tooLong = sinceWater != null && every ? sinceWater > Math.max(2 * every, every + 3) : false;

    const moist = plant.soilMoisture?.state === 'moist' && freshWithin(plant.soilMoisture, R.soilMoistFreshHours, now);
    let ruleId;
    let kind;

    if (moist) {
      ruleId = 'SOIL_MOIST_DEFER';
      kind = 'moist';
    } else if (rain.any) {
      const place = plant.placement;
      if (place === 'indoor') { keep('INDOOR_KEEP', 'Indoor plants do not get rain, so watering stays on schedule.'); continue; }
      if (place === 'outdoor' && plant.rainExposure === 'sheltered') {
        keep('SHELTERED_KEEP', 'This plant is sheltered, so rain is not assumed to reach its soil.');
        continue;
      }
      if (place !== 'outdoor') {
        keep('PLACEMENT_UNKNOWN_KEEP', 'PlantAid does not know if this plant is indoors or outdoors yet, so the schedule was not changed.');
        continue;
      }
      ruleId = unexpected ? 'RAIN_UNEXPECTED_POSTPONE' : 'RAIN_FORECAST_POSTPONE';
      kind = unexpected ? 'unexpected' : 'forecast';
    } else {
      continue;
    }

    // never postpone forever
    if (postponeCount >= R.maxRainPostpones || tooLong) {
      out.decisions.push({
        ...base,
        action: 'inspect',
        ruleId: 'RAIN_CAP_INSPECT',
        newDate: due,
        reason: tooLong
          ? 'It has been a while since this plant was watered, so PlantAid will not postpone it again. Check the soil and water if it is dry.'
          : 'This task was already moved for rain more than once. Check the soil and water if it is dry.',
        note: 'Check the soil first. Water only if the top of the soil is dry.',
        dedupeKey: `${task.id}:RAIN_CAP_INSPECT:${todayKey}`,
      });
      continue;
    }

    // postpone to the following day, keeping the time of day
    const shift = Math.max(0, daysBetweenKeys(dueKey, todayKey)) + 1;
    const newDate = new Date(due.getTime() + shift * 86400000);
    const reason = kind === 'moist'
      ? `The soil was checked and is moist, so watering ${name} was moved to tomorrow.`
      : kind === 'unexpected'
        ? `Rain was detected in your area and was not in the earlier forecast, so watering ${name} was moved to tomorrow.`
        : `Rain is expected today and ${name} is outdoors in the open, so watering was moved to tomorrow.`;
    const notification = kind === 'moist'
      ? { kind: 'schedule_changed', title: 'Watering moved', body: `The soil is still moist, so ${name}'s watering was moved to tomorrow.` }
      : kind === 'unexpected'
        ? { kind: 'rain_detected', title: 'Rain detected', body: `Your ${name} may have received rainwater. Check the soil before watering again.` }
        : { kind: 'rain_expected', title: 'Rain expected today', body: `Rain is expected in your area. Your ${name}'s watering schedule has been moved to tomorrow for reassessment. Check the soil before watering again.` };
    out.decisions.push({
      ...base,
      action: 'postpone',
      ruleId,
      newDate,
      reason,
      note: 'Moved to tomorrow because of rain. Check the soil before watering.',
      postponeCount: postponeCount + 1,
      notification: { ...notification, url: `/plants/${plant.id}` },
      dedupeKey: `${task.id}:${ruleId}:${todayKey}`,
    });
  }

  environmentRules({ out, weather, plants, tasks, now, tz, todayKey, rain });

  return out;
}

// ── plant-specific interpretation (only from fields the plant record really has) ──

/** @returns {{outdoor:boolean, exposed:boolean, droughtTolerant:boolean, shadeSensitive:boolean}} */
export function plantEnvProfile(plant, tasks = []) {
  const every = Number(plant?.wateringFrequency) || Number(tasks.find((t) => t.userPlantId === plant?.id && t.type === 'WATER')?.recurrenceDays) || null;
  return {
    outdoor: plant?.placement === 'outdoor',
    exposed: plant?.placement === 'outdoor' && plant?.rainExposure !== 'sheltered',
    droughtTolerant: every != null && every >= WEATHER_RULES.droughtTolerantEveryDays,
    shadeSensitive: WEATHER_RULES.shadeSensitiveLight.includes(String(plant?.sunlight || '').toLowerCase()),
  };
}

const finite = (v) => (Number.isFinite(v) ? v : null);

function namesOf(list) {
  const names = list.map((p) => plantLabel(p));
  if (names.length <= 2) return names.join(' and ');
  return `${names.length} outdoor plants`;
}

/**
 * All non-rain environmental rules. One consistent decision per plant per day: tasks are inspections
 * ("check the soil first"), never "water now", so heat and rain advice cannot contradict each other.
 */
function environmentRules({ out, weather, plants, tasks, now, tz, todayKey, rain }) {
  const R = WEATHER_RULES;
  const cur = weather.current || {};
  const today = weather.today || {};
  const temp = finite(cur.temp);
  const maxT = finite(today.max);
  const minT = finite(today.min);
  const hot = Math.max(temp ?? -Infinity, maxT ?? -Infinity);
  const coldest = Math.min(temp ?? Infinity, minT ?? Infinity);
  const humNow = finite(cur.humidity);
  const humAvg = finite(today.humidityAvg);
  const id = cur.weatherId ?? 800;
  const clear = id === 800 || id === 801;
  const outdoor = plants.filter((p) => plantEnvProfile(p).outdoor);
  if (!outdoor.length) return;

  const wind = Math.max(cur.wind ?? 0, cur.gust ?? 0, today.windMax ?? 0);
  const severe = wind >= R.severeWindMs || [781, 900, 901, 902, 962].includes(id) || (today.rainMm ?? 0) >= R.severeRainMmDay || (today.thunder && rain.any && (today.pop ?? 0) >= 80);
  const dryAir = humNow != null && humNow <= R.dryHumidityPct;
  const noRain = !rain.any && (today.pop ?? 0) < 40;

  const evidence = { temp, max: maxT, min: minT, humidity: humNow, humidityAvg: humAvg, rainMm: finite(today.rainMm), pop: finite(today.pop), wind: finite(wind), fetchedAt: toJsDate(weather.fetchedAt) };
  const alert = (a) => out.alerts.push({ kind: 'weather_alert', url: '/dashboard', evidence, ...a });
  // The alert may only say "a check was added" because this task is created now or already exists today.
  const addTask = (plant, ruleId, subtype, title, note, reason, dueMinutes = 30) => {
    const dedupeKey = `${plant.id}:${ruleId}:${todayKey}`;
    const exists = tasks.some((t) => t.userPlantId === plant.id && t.subtype === subtype && !isDone(t) && dayKey(toJsDate(t.reminderDate) || now, tz) === todayKey);
    if (exists) return;
    out.extraTasks.push({ plantId: plant.id, plantName: plantLabel(plant), ruleId, title, note, subtype, reason, dueAt: new Date(now.getTime() + dueMinutes * 60000), dedupeKey });
  };

  // 1. severe weather: personal safety first, and it replaces the lesser alerts
  if (severe) {
    alert({
      ruleId: 'SEVERE_ALERT', priority: 'urgent', title: 'Severe weather today',
      body: 'Severe weather is expected. Stay safe first: if it is safe, move pots to a sheltered spot and stake tall plants. Avoid watering until it passes.',
      plantIds: outdoor.map((p) => p.id), dedupeKey: `SEVERE_ALERT:${todayKey}`,
    });
    return;
  }

  // 2. heat (hot day, extreme heat)
  let heatFired = false;
  if (hot >= R.heatC) {
    heatFired = true;
    const extreme = hot >= R.extremeHeatC;
    for (const plant of outdoor) {
      const dry = plantEnvProfile(plant, tasks).droughtTolerant;
      addTask(
        plant, 'HEAT_INSPECT', 'HEAT_CHECK', `Check ${plantLabel(plant)} for heat stress`,
        dry
          ? 'It is very hot. This plant tolerates dry soil, so look for scorched or drooping leaves before deciding to water.'
          : 'It is very hot. Look for drooping or crispy leaves and check that the soil is not completely dry. Water only if it is dry.',
        `It is ${Math.round(hot)}°C today.`,
      );
    }
    const rainNote = rain.any && outdoor.some((p) => plantEnvProfile(p).exposed) ? ' Rain is also expected, so check the soil before watering.' : '';
    const who = outdoor.length === 1 ? `Your ${plantLabel(outdoor[0])} may` : `${namesOf(outdoor)} may`;
    alert({
      ruleId: extreme ? 'HEAT_EXTREME' : 'HEAT_INSPECT', kind: 'weather_heat', priority: extreme ? 'warning' : 'advisory',
      title: extreme ? 'Extreme heat alert' : 'Hot weather alert',
      body: `${who} need extra attention at ${Math.round(hot)}°C today. A heat-stress and soil check was added to your care tasks.${rainNote}`,
      plantIds: outdoor.map((p) => p.id), dedupeKey: `HEAT:${todayKey}`,
    });
  }

  // 3. hot, dry air and no rain (below the heat threshold; otherwise heat already covered it)
  if (!heatFired && maxT != null && maxT >= R.hotDryC && dryAir && noRain) {
    for (const plant of outdoor) {
      addTask(plant, 'HOT_DRY_INSPECT', 'MOISTURE_CHECK', `Check soil moisture for ${plantLabel(plant)}`, 'Hot, dry air dries soil faster. Check the top of the soil and water only if it is dry.', `Hot (${Math.round(maxT)}°C) and dry air (${humNow}% humidity) with no rain expected.`);
    }
    alert({
      ruleId: 'HOT_DRY_INSPECT', kind: 'weather_heat', priority: 'advisory', title: 'Hot and dry conditions',
      body: `${namesOf(outdoor)} may dry out faster today. A soil moisture check was added to your care tasks. Water only the plants that need it.`,
      plantIds: outdoor.map((p) => p.id), dedupeKey: `HOT_DRY:${todayKey}`,
    });
  }

  // 4. clear, warm day and shade-loving plants (advice only: no task, and not when heat already spoke)
  if (!heatFired && clear && hot >= R.sunnyHotC) {
    const sensitive = outdoor.filter((p) => plantEnvProfile(p).shadeSensitive);
    if (sensitive.length) {
      alert({
        ruleId: 'SUN_SENSITIVE', kind: 'weather_heat', priority: 'advisory', title: 'Strong sun today',
        body: `${namesOf(sensitive)} prefer${sensitive.length === 1 ? 's' : ''} shade. Move ${sensitive.length === 1 ? 'it' : 'them'} out of direct afternoon sun if you can, and check the soil before watering.`,
        plantIds: sensitive.map((p) => p.id), dedupeKey: `SUN_SENSITIVE:${todayKey}`,
      });
    }
  }

  // 5. sustained low humidity: only plants that like shade/indirect light (a proxy for humidity-loving foliage)
  if (humNow != null && humAvg != null && humNow <= R.lowHumidityPct && humAvg <= R.lowHumidityAvgPct) {
    const sensitive = outdoor.filter((p) => plantEnvProfile(p).shadeSensitive || String(p.sunlight || '').toLowerCase() === 'indirect');
    if (sensitive.length) {
      for (const plant of sensitive) {
        addTask(plant, 'LOW_HUMIDITY_CHECK', 'HUMIDITY_CHECK', `Check ${plantLabel(plant)} for dry leaf edges`, 'The air is very dry today. Look for crispy leaf edges and check the soil before watering.', `Humidity is ${humNow}%.`);
      }
      alert({
        ruleId: 'LOW_HUMIDITY_CHECK', kind: 'weather_humidity', priority: 'advisory', title: 'Low humidity today',
        body: `Dry air may affect ${namesOf(sensitive)}. A leaf and soil check was added to your care tasks.`,
        plantIds: sensitive.map((p) => p.id), dedupeKey: `LOW_HUMIDITY:${todayKey}`,
      });
    }
  }

  // 6. sustained high humidity: inspect, never diagnose
  if (humNow != null && humAvg != null && humNow >= R.highHumidityPct && humAvg >= R.highHumidityAvgPct) {
    for (const plant of outdoor) {
      addTask(plant, 'HIGH_HUMIDITY_CHECK', 'LEAF_CHECK', `Inspect ${plantLabel(plant)}'s leaves`, 'It is very humid. Look for unusual spots or visible growth and make sure air can move around the plant. If something looks wrong, scan it for a health check.', `Humidity is ${humNow}% (day average ${humAvg}%).`);
    }
    alert({
      ruleId: 'HIGH_HUMIDITY_CHECK', kind: 'weather_humidity', priority: 'advisory', title: 'High humidity today',
      body: `Prolonged humid conditions may raise the risk of fungal problems. Inspect ${namesOf(outdoor)} for unusual spots or visible growth and keep air moving. A leaf check was added to your care tasks.`,
      plantIds: outdoor.map((p) => p.id), dedupeKey: `HIGH_HUMIDITY:${todayKey}`,
    });
  }

  // 7. cold
  if (coldest <= R.coldC) {
    for (const plant of outdoor) {
      addTask(plant, 'LOW_TEMP_PROTECT', 'COLD_CHECK', `Protect ${plantLabel(plant)} from the cold`, 'It is unusually cool. Move sensitive potted plants to shelter and check for cold damage on tender leaves.', `Temperatures down to ${Math.round(coldest)}°C.`, 60);
    }
    alert({
      ruleId: 'LOW_TEMP_PROTECT', priority: 'advisory', title: 'Unusually cool conditions',
      body: `Temperatures may drop to ${Math.round(coldest)}°C. Protect cold-sensitive plants such as ${namesOf(outdoor)} and review their growing conditions. A cold check was added to your care tasks.`,
      plantIds: outdoor.map((p) => p.id), dedupeKey: `LOW_TEMP:${todayKey}`,
    });
  }

  // 8. heavy rain (drainage matters only where rain reaches the soil)
  const exposed = outdoor.filter((p) => plantEnvProfile(p).exposed);
  if (exposed.length && ((today.rainMm ?? 0) >= R.heavyRainMmDay || (cur.rain1h ?? 0) >= R.heavyRainMm1h)) {
    for (const plant of exposed) {
      addTask(plant, 'HEAVY_RAIN_DRAINAGE', 'DRAINAGE_CHECK', `Check ${plantLabel(plant)}'s drainage`, 'Heavy rain: make sure the pot or bed drains, empty saucers and look for standing water.', 'Heavy rain today.', 120);
    }
    alert({
      ruleId: 'HEAVY_RAIN_DRAINAGE', priority: 'warning', title: 'Heavy rain today',
      body: 'Heavy rain is expected. Check that pots and beds drain well, empty saucers and protect delicate plants from waterlogging. A drainage check was added to your care tasks.',
      plantIds: exposed.map((p) => p.id), dedupeKey: `HEAVY_RAIN_DRAINAGE:${todayKey}`,
    });
  }

  // 9. wind
  if (wind >= R.windMs) {
    alert({
      ruleId: 'WIND_PROTECT', priority: 'advisory', title: 'Strong wind today',
      body: 'It will be windy. Move small pots to a safe spot and support tall or climbing plants.',
      plantIds: outdoor.map((p) => p.id), dedupeKey: `WIND_PROTECT:${todayKey}`,
    });
  }
}

/**
 * Optional once-a-day plant-care forecast built from the SAME decisions (never from raw weather labels).
 * Returns null when nothing actionable applies, so a calm day sends nothing.
 */
export function dailyWeatherSummary({ result, weather, now = new Date(), tz = 'UTC' }) {
  if (!weather?.available || !result || result.disclosure) return null;
  const lines = [];
  const moved = result.decisions.filter((d) => d.action === 'postpone').length;
  if (moved) lines.push(`Rain is expected: ${moved} watering ${moved === 1 ? 'task was' : 'tasks were'} moved to tomorrow.`);
  const rules = new Set([...result.alerts.map((a) => a.ruleId), ...result.extraTasks.map((t) => t.ruleId)]);
  if (rules.has('SEVERE_ALERT')) lines.push('Severe weather is expected: shelter vulnerable plants if it is safe.');
  if (rules.has('HEAT_EXTREME') || rules.has('HEAT_INSPECT')) lines.push('Hot weather: check soil moisture for your outdoor plants and shade sensitive ones.');
  else if (rules.has('HOT_DRY_INSPECT')) lines.push('Hot and dry: check soil moisture for your outdoor plants.');
  else if (rules.has('SUN_SENSITIVE')) lines.push('Sunny and warm: shade-loving plants may need a shadier spot.');
  if (rules.has('HEAVY_RAIN_DRAINAGE')) lines.push('Heavy rain: check pot drainage.');
  if (rules.has('HIGH_HUMIDITY_CHECK')) lines.push('Very humid: inspect leaves and keep air moving.');
  if (rules.has('LOW_HUMIDITY_CHECK')) lines.push('Dry air: check humidity-loving plants.');
  if (rules.has('LOW_TEMP_PROTECT')) lines.push('Cool weather: protect cold-sensitive plants.');
  if (rules.has('WIND_PROTECT')) lines.push('Windy: secure small pots.');
  if (!lines.length) return null;
  return { title: "Today's plant care forecast", body: lines.slice(0, 3).join(' '), url: '/dashboard', priority: 'info', slot: dayKey(now, tz) };
}

// ── how often the user wants background checks ──

export const CHECK_INTERVAL_OPTIONS = [5, 20, 30, 60]; // minutes the user may choose
export const DEFAULT_CHECK_MINUTES = 30;

export function checkIntervalMinutes(settings) {
  const v = Number(settings?.weatherCheckMinutes);
  return CHECK_INTERVAL_OPTIONS.includes(v) ? v : DEFAULT_CHECK_MINUTES;
}

/**
 * Is this user due for a background check? `graceMs` absorbs scheduler jitter so a 30-minute scheduler
 * can honour a 30-minute choice. A user never checked before is always due.
 */
export function isCheckDue({ settings, checkedAt, now = new Date(), graceMs = 120_000 }) {
  const last = toJsDate(checkedAt);
  if (!last) return true;
  return now - last >= checkIntervalMinutes(settings) * 60_000 - graceMs;
}

/**
 * The patch to write on a reminder doc for a decision. Dates stay JS Dates:
 * the caller converts them (Firestore Timestamp / Admin Timestamp).
 */
export function taskPatchForDecision(task, decision, now = new Date(), tz = 'UTC') {
  const originalDate = toJsDate(task.originalReminderDate) || decision.previousDate;
  const adjustment = {
    ruleId: decision.ruleId,
    action: decision.action,
    previousDate: decision.previousDate,
    newDate: decision.newDate,
    reason: decision.reason,
    adjustedAt: now,
    dayKey: dayKey(now, tz),
    weather: decision.weather,
  };
  if (decision.action === 'postpone') {
    return {
      reminderDate: decision.newDate,
      originalReminderDate: originalDate,
      postponeCount: decision.postponeCount,
      weatherAdjustment: adjustment,
      note: decision.note,
      reminderSentFor: null, // a moved task must be announced again at its new time
    };
  }
  return { weatherAdjustment: adjustment, note: decision.note };
}

/** The adjustment-history record (collection `scheduleAdjustments`). */
export function adjustmentRecord({ userId, decision, now = new Date(), tz = 'UTC' }) {
  return {
    userId,
    userPlantId: decision.plantId,
    taskId: decision.taskId,
    plantName: decision.plantName,
    action: decision.action,
    previousDate: decision.previousDate,
    newDate: decision.newDate,
    reason: decision.reason,
    ruleId: decision.ruleId,
    weather: decision.weather,
    weatherFetchedAt: decision.weather?.fetchedAt ?? null,
    dayKey: dayKey(now, tz),
    createdAt: now,
    dedupeKey: decision.dedupeKey,
  };
}

/** Plain-language label for a rule id (shown to users instead of the id). */
export function ruleLabel(ruleId) {
  return ({
    RAIN_FORECAST_POSTPONE: 'Rain forecast',
    RAIN_UNEXPECTED_POSTPONE: 'Unexpected rain',
    RAIN_CAP_INSPECT: 'Check the soil',
    SOIL_MOIST_DEFER: 'Soil was moist',
    HEAT_INSPECT: 'Hot weather',
    WIND_PROTECT: 'Strong wind',
    SEVERE_ALERT: 'Severe weather',
    HEAVY_RAIN_DRAINAGE: 'Heavy rain',
    HEAT_EXTREME: 'Extreme heat',
    HOT_DRY_INSPECT: 'Hot and dry',
    SUN_SENSITIVE: 'Strong sun',
    LOW_HUMIDITY_CHECK: 'Low humidity',
    HIGH_HUMIDITY_CHECK: 'High humidity',
    LOW_TEMP_PROTECT: 'Cold weather',
  })[ruleId] || 'Weather';
}
