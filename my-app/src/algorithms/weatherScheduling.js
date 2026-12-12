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
//   WEATHER_UNAVAILABLE -> change nothing, say so
//
// "Meaningful rain" and the other thresholds are PROVISIONAL (WEATHER_RULES).
// ============================================================

export const WEATHER_RULES_VERSION = 'wx-rules-1.0.0';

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
};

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
    const d = (days[key] ??= { pop: 0, rainMm: 0, isRainy: false, max: -Infinity, min: Infinity, windMax: 0, thunder: false, entries: 0 });
    const id = e.weather?.[0]?.id ?? 800;
    d.pop = Math.max(d.pop, Math.round((e.pop ?? 0) * 100));
    d.rainMm += Number(e.rain?.['3h'] ?? 0) || 0;
    if (isThunderOrRainCode(id)) d.isRainy = true;
    if (id >= 200 && id < 300) d.thunder = true;
    d.max = Math.max(d.max, e.main?.temp ?? -Infinity);
    d.min = Math.min(d.min, e.main?.temp ?? Infinity);
    d.windMax = Math.max(d.windMax, e.wind?.speed ?? 0);
    d.entries += 1;
  }
  for (const d of Object.values(days)) d.rainMm = Math.round(d.rainMm * 10) / 10;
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

  // ── heat stress inspection ─────────────────────────────────
  const hotNow = (weather.current?.temp ?? -Infinity) >= R.heatC;
  const hotDay = (weather.today?.max ?? -Infinity) >= R.heatC;
  if (hotNow || hotDay) {
    for (const plant of plants) {
      if (plant.placement !== 'outdoor') continue;
      const name = plantLabel(plant);
      const pending = tasks.some((t) => t.userPlantId === plant.id && t.subtype === 'HEAT_CHECK' && !isDone(t) && dayKey(toJsDate(t.reminderDate) || now, tz) === todayKey);
      if (pending) continue;
      out.extraTasks.push({
        plantId: plant.id,
        plantName: name,
        ruleId: 'HEAT_INSPECT',
        title: `Check ${name} for heat stress`,
        note: 'It is very hot. Look for drooping or crispy leaves and check that the soil is not completely dry.',
        subtype: 'HEAT_CHECK',
        dueAt: new Date(now.getTime() + 30 * 60000),
        reason: `It is ${Math.round(Math.max(weather.current?.temp ?? -Infinity, weather.today?.max ?? -Infinity))}°C today.`,
        dedupeKey: `${plant.id}:HEAT_INSPECT:${todayKey}`,
      });
    }
  }

  // ── wind / severe weather alerts (only for people with outdoor plants) ──
  const outdoor = plants.filter((p) => p.placement === 'outdoor');
  if (outdoor.length) {
    const wind = Math.max(weather.current?.wind ?? 0, weather.current?.gust ?? 0, weather.today?.windMax ?? 0);
    const id = weather.current?.weatherId ?? 800;
    const severe = wind >= R.severeWindMs || [781, 900, 901, 902, 962].includes(id) || (weather.today?.rainMm ?? 0) >= R.severeRainMmDay || (weather.today?.thunder && rain.any && (weather.today?.pop ?? 0) >= 80);
    const ids = outdoor.map((p) => p.id);
    // drainage only matters where the rain reaches the soil: sheltered plants are excluded
    const exposed = outdoor.filter((p) => p.rainExposure !== 'sheltered');
    const heavy = (weather.today?.rainMm ?? 0) >= R.heavyRainMmDay || (weather.current?.rain1h ?? 0) >= R.heavyRainMm1h;
    if (severe) {
      out.alerts.push({
        ruleId: 'SEVERE_ALERT',
        kind: 'weather_alert',
        title: 'Severe weather today',
        body: 'Severe weather is expected. Move pots to a sheltered spot, stake tall plants and avoid watering until it passes.',
        plantIds: ids,
        url: '/dashboard',
        dedupeKey: `SEVERE_ALERT:${todayKey}`,
      });
    } else {
      if (heavy && exposed.length) {
        out.alerts.push({
          ruleId: 'HEAVY_RAIN_DRAINAGE',
          kind: 'weather_alert',
          title: 'Heavy rain today',
          body: 'Heavy rain is expected. Check that pots and beds drain well, empty saucers and protect delicate plants from waterlogging.',
          plantIds: exposed.map((p) => p.id),
          url: '/dashboard',
          dedupeKey: `HEAVY_RAIN_DRAINAGE:${todayKey}`,
        });
      }
      if (wind >= R.windMs) out.alerts.push({
        ruleId: 'WIND_PROTECT',
        kind: 'weather_alert',
        title: 'Strong wind today',
        body: 'It will be windy. Move small pots to a safe spot and support tall or climbing plants.',
        plantIds: ids,
        url: '/dashboard',
        dedupeKey: `WIND_PROTECT:${todayKey}`,
      });
    }
  }

  return out;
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
  })[ruleId] || 'Weather';
}
