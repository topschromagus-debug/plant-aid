// ============================================================
// DashboardService.js
// Centralised data layer for the Dashboard (Today) screen.
// Mirrors the pattern used in AuthContext – pure async functions
// that the UI can call directly or wrap in useEffect / custom hooks.
// ============================================================

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../../../firebase/firebase';
import { markReminderDone } from '../../../service/careSchedule';
import { getSeasonalTip } from '../utils/season';
import { apiFetch } from '../../../service/apiClient';
import { isPlantActive, visibleTasks } from '../../../algorithms/plantLifecycle';

// All OpenWeatherMap traffic goes through our own /api/weather proxy: the key
// stays on the server and identical requests are cached/shared there.
async function weatherApi(params, { timeoutMs = 12_000 } = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await apiFetch(`/api/weather?${qs}`, { timeoutMs });
  if (res.status === 503) throw new Error('Weather is not configured on the server yet.');
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);
  const fetchedAt = Number(res.headers.get('X-PlantAid-Fetched-At')) || Date.now();
  return { data: await res.json(), fetchedAt };
}

// ─────────────────────────────────────────────────────────────
// 1. WEATHER  (OpenWeatherMap via /api/weather)
// ─────────────────────────────────────────────────────────────

export async function fetchWeather(lat, lon, nameOverride, countryOverride) {
  const { data, fetchedAt } = await weatherApi({ kind: 'current', lat, lon });

  const weatherId = data.weather?.[0]?.id ?? 800;
  const isRainy   = weatherId >= 200 && weatherId < 700;
  const isSunny   = weatherId >= 800;
  const humidity  = data.main?.humidity ?? 0;

  // OpenWeatherMap's `data.name` is just the nearest station (e.g. a
  // barangay like "Inicbulan"), so it must never override the place the
  // user pinned. Callers that don't pass an override (dashboard card,
  // garden strip, climate modal) fall back to the saved home location
  // when the coordinates match it.
  const home = getHomeLocation();
  const matchesHome =
    home && Math.abs(home.lat - lat) < 1e-6 && Math.abs(home.lon - lon) < 1e-6;
  const cityName = nameOverride || (matchesHome ? home.name : '') || data.name || '';
  const country  = countryOverride || (matchesHome ? home.country : '') || data.sys?.country || '';

  return {
    temp:        Math.round(data.main?.temp ?? 0),
    tempMax:     Math.round(data.main?.temp_max ?? data.main?.temp ?? 0),
    tempMin:     Math.round(data.main?.temp_min ?? data.main?.temp ?? 0),
    feelsLike:   Math.round(data.main?.feels_like ?? 0),
    humidity,
    description: data.weather?.[0]?.description ?? '',
    icon:        data.weather?.[0]?.icon ?? '01d',
    cityName,
    country,
    lat,
    lon,
    wind:        Math.round(data.wind?.speed ?? 0),
    isRainy,
    isSunny,
    isHumid:     humidity >= 70,
    // Used by the schedule rules and the weather details view
    weatherId,
    rain1h:      Number(data.rain?.['1h'] ?? 0) || 0,
    rainingNow:  weatherId >= 200 && weatherId < 600,
    pressure:    data.main?.pressure ?? null,
    // When the provider data was REALLY fetched (not when the screen drew it)
    fetchedAt:   new Date(fetchedAt),
  };
}


// 5-day forecast (3-hourly steps) aggregated into daily buckets.
// Free OpenWeatherMap tier → today + 4 upcoming days.
// Returns [{ key, day, fullDate, icon, description, temp, max, min, humidity,
//            isRainy, pop, rainMm, wind, hourly[] }]
// (ordered oldest → newest; first entry is today).
export async function fetchForecast(lat, lon) {
  const { data, fetchedAt } = await weatherApi({ kind: 'forecast', lat, lon });
  const list = data.list ?? [];
  if (!list.length) throw new Error('Forecast API returned no data');

  // Group the 3-hourly entries into local calendar days.
  const byDay = new Map();
  for (const entry of list) {
    const date = new Date(entry.dt * 1000);
    const key = date.toDateString();
    if (!byDay.has(key)) byDay.set(key, { date, entries: [] });
    byDay.get(key).entries.push(entry);
  }

  const days = Array.from(byDay.values()).map(({ date, entries }) => {
    const temps    = entries.map((e) => e.main?.temp ?? 0);
    const max      = Math.round(Math.max(...temps));
    const min      = Math.round(Math.min(...temps));
    const humidity = Math.round(
      entries.reduce((sum, e) => sum + (e.main?.humidity ?? 0), 0) / entries.length,
    );
    const isRainy = entries.some((e) => {
      const id = e.weather?.[0]?.id ?? 800;
      return id >= 200 && id < 700;
    });

    // Representative icon/description: the entry closest to 1 PM (midday).
    const mid = entries.reduce((best, e) =>
      Math.abs(new Date(e.dt * 1000).getHours() - 13) <
      Math.abs(new Date(best.dt * 1000).getHours() - 13) ? e : best,
    entries[0]);

    // Extra detail for the clickable day view.
    const pop    = Math.round(Math.max(...entries.map((e) => e.pop ?? 0)) * 100); // % chance of rain
    const rainMm = Math.round(entries.reduce((sum, e) => sum + (e.rain?.['3h'] ?? 0), 0) * 10) / 10;
    const wind   = Math.round(Math.max(...entries.map((e) => e.wind?.speed ?? 0)));
    const hourly = entries.map((e) => ({
      time:   new Date(e.dt * 1000).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true }),
      icon:   e.weather?.[0]?.icon ?? '01d',
      temp:   Math.round(e.main?.temp ?? 0),
      pop:    Math.round((e.pop ?? 0) * 100),
      isRainy: (() => { const id = e.weather?.[0]?.id ?? 800; return id >= 200 && id < 700; })(),
    }));

    return {
      key:         date.toDateString(),              // local-day key for comparisons
      day:         date.toLocaleDateString('en-US', { weekday: 'short' }),
      fullDate:    date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
      icon:        mid.weather?.[0]?.icon ?? '01d',
      description: mid.weather?.[0]?.description ?? '',
      temp:        max,
      max,
      min,
      humidity,
      isRainy,
      pop,
      rainMm,
      wind,
      hourly,
    };
  });
  days.fetchedAt = new Date(fetchedAt);
  return days;
}


// ─────────────────────────────────────────────────────────────
// 1b. HOME LOCATION (user-chosen — always wins over auto-detection)
//
// Auto-detected coordinates (GPS or IP) are only ever approximate —
// IP geolocation in particular can land tens of kilometres away.
// A location the user explicitly picked (city search or a precise
// GPS fix) is persisted and takes priority over everything else.
// ─────────────────────────────────────────────────────────────

const HOME_LOCATION_KEY = 'plantAid.homeLocation';

export function getHomeLocation() {
  try {
    const raw = localStorage.getItem(HOME_LOCATION_KEY);
    const home = raw ? JSON.parse(raw) : null;
    if (
      home &&
      typeof home.lat === 'number' &&
      typeof home.lon === 'number' &&
      typeof home.label === 'string'
    ) {
      return home;
    }
  } catch {
    /* corrupted cache — ignore */
  }
  return null;
}

export function saveHomeLocation(loc) {
  try {
    localStorage.setItem(HOME_LOCATION_KEY, JSON.stringify(loc));
  } catch {
    /* storage unavailable (private mode) — non-fatal */
  }
  return loc;
}

export function clearHomeLocation() {
  try {
    localStorage.removeItem(HOME_LOCATION_KEY);
  } catch {
    /* ignore */
  }
}

// City search via OpenWeatherMap Geocoding (free with the same API key).
// Results are restricted to the Philippines: the ", PH" suffix biases
// the lookup first, and anything outside 'PH' is filtered out.
// Returns [{ label, name, state, country, lat, lon }] sorted by relevance.
export async function searchLocationOptions(searchQuery) {
  const q = String(searchQuery ?? '').trim();
  if (!q) return [];

  const attempt = async (qStr) => {
    try {
      return (await weatherApi({ kind: 'direct', q: qStr, limit: 5 })).data;
    } catch (err) {
      console.warn(err);
      return [];
    }
  };

  let data = await attempt(`${q},PH`);
  let list = (data ?? []).filter((c) => c?.country?.toUpperCase() === 'PH');
  if (!list.length) {
    data = await attempt(q);
    list = (data ?? []).filter((c) => c?.country?.toUpperCase() === 'PH');
  }
  return list.map((place) => ({
    label:   [place.name, place.state, place.country].filter(Boolean).join(', '),
    name:    place.name ?? '',
    state:   place.state ?? '',
    country: place.country ?? '',
    lat:     place.lat,
    lon:     place.lon,
  }));
}

// Resolve a place picked from the bundled PH list (philippines-locations.json)
// into coordinates. The city name is looked up via OpenWeatherMap
// Geocoding (restricted to "PH"), with the picked province/region used
// to disambiguate same-named municipalities (e.g. "San Jose").
export async function geocodePHPlace({ name, provinceName, regionName }) {
  const { data } = await weatherApi({ kind: 'direct', q: `${name},PH`, limit: 10 });
  const candidates = (data ?? []).filter((c) => c.country === 'PH');
  if (!candidates.length) throw new Error(`Could not resolve coordinates for ${name}.`);

  const normalize = (s) =>
    String(s ?? '').toLowerCase().replace(/\bcity of\b|\bcity\b/g, '').trim();

  const best = candidates.reduce((best, c) => {
    const scoreOf = (c) => {
      let score = normalize(c.name) === normalize(name) ? 4 : 0;
      const state = String(c.state ?? '').toLowerCase();
      if (provinceName && state.includes(provinceName.toLowerCase())) score += 2;
      if (regionName && state.includes(regionName.toLowerCase()))    score += 1;
      return score;
    };
    return scoreOf(c) > scoreOf(best) ? c : best;
  }, candidates[0]);

  return { lat: best.lat, lon: best.lon };
}

// Reverse geocode a coordinate pair into a human-readable label.
export async function reverseGeocoding(lat, lon) {
  try {
    const { data } = await weatherApi({ kind: 'reverse', lat, lon });
    const place = data?.[0];
    if (!place) return null;
    return {
      label: [place.name, place.state, place.country].filter(Boolean).join(', '),
      name:  place.name ?? '',
      state: place.state ?? '',
      country: place.country ?? '',
      lat,
      lon,
    };
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// Location detection.
//
// Resolution order (first success wins):
//   1. User-chosen home location (search result or saved GPS fix)
//   2. Fresh cached fix from this device (no prompt, no delay)
//   3. Browser geolocation  (most accurate)
//   4. IP-based geolocation (city-level, works when permission
//      is denied / unsupported / times out)
//   5. Stale cached fix
//   6. Manila last-resort fallback (never silently preferred over
//      a better source)
//
// The resolved object carries a `source` field so the UI can
// show an "approximate" hint when the fix is coarse.
// ─────────────────────────────────────────────────────────────

const MANILA_FALLBACK = { lat: 14.5995, lon: 120.9842 };
const LOCATION_CACHE_KEY = 'plantAid.lastLocation';
// A cached GPS fix is considered "fresh" (good enough to skip the
// permission prompt) for 30 minutes.
const FRESH_CACHE_MS = 30 * 60 * 1000;

function readCachedLocation() {
  try {
    const raw = localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (
      typeof cached?.lat === 'number' &&
      typeof cached?.lon === 'number' &&
      typeof cached?.savedAt === 'number'
    ) {
      return cached;
    }
  } catch {
    /* corrupted cache — ignore */
  }
  return null;
}

function cacheLocation(location) {
  try {
    localStorage.setItem(
      LOCATION_CACHE_KEY,
      JSON.stringify({
        lat: location.lat,
        lon: location.lon,
        source: location.source,
        savedAt: Date.now(),
      }),
    );
  } catch {
    /* storage unavailable (private mode) — non-fatal */
  }
}

// Single IP-geo provider attempt: resolves to {lat, lon} or null.
async function fetchFromProvider(url, parse) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return parse(await res.json());
  } catch {
    return null;
  }
}

// City-level accuracy via the visitor's IP. Two free providers are
// tried in order so one being down doesn't fall through to Manila.
async function fetchIPLocation() {
  const providers = [
    {
      url: 'https://get.geojs.io/v1/ip/geo.json',
      parse: (d) =>
        d?.latitude && d?.longitude
          ? { lat: parseFloat(d.latitude), lon: parseFloat(d.longitude) }
          : null,
    },
    {
      url: 'https://ipapi.co/json/',
      parse: (d) =>
        typeof d?.latitude === 'number' && typeof d?.longitude === 'number'
          ? { lat: d.latitude, lon: d.longitude }
          : null,
    },
  ];

  for (const { url, parse } of providers) {
    const result = await fetchFromProvider(url, parse);
    if (result) return { ...result, source: 'ip' };
  }
  return null;
}

export function getUserLocation() {
  // 1. User-chosen home location — always respected first.
  const home = getHomeLocation();
  if (home) {
    return Promise.resolve({
      lat: home.lat,
      lon: home.lon,
      name: home.name,
      country: home.country,
      source: 'saved',
    });
  }

  return new Promise((resolve) => {
    const cached = readCachedLocation();

    // 1. Fresh cache → skip the whole detection dance.
    if (cached && Date.now() - cached.savedAt < FRESH_CACHE_MS) {
      resolve({ lat: cached.lat, lon: cached.lon, source: cached.source });
      return;
    }

    // 2. Browser geolocation (wifi-based fixes are plenty for weather,
    //    and `enableHighAccuracy: false` resolves much faster).
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const location = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            source: 'gps',
          };
          cacheLocation(location);
          resolve(location);
        },
        (err) => {
          console.warn('[weather] geolocation failed:', err?.message, '— falling back to IP lookup');
          // 3. IP lookup, then stale cache, then Manila.
          fetchIPLocation().then((ipLocation) => {
            const location =
              ipLocation
              ?? (cached && { lat: cached.lat, lon: cached.lon, source: cached.source })
              ?? { ...MANILA_FALLBACK, source: 'fallback' };
            if (ipLocation) cacheLocation(location);
            resolve(location);
          });
        },
        { timeout: 10000, enableHighAccuracy: false, maximumAge: 5 * 60 * 1000 },
      );
      return;
    }

    // 2b. Geolocation unsupported → IP lookup, then cache, then Manila.
    console.warn('[weather] geolocation unsupported — falling back to IP lookup');
    fetchIPLocation().then((ipLocation) => {
      const location =
        ipLocation
        ?? (cached && { lat: cached.lat, lon: cached.lon, source: cached.source })
        ?? { ...MANILA_FALLBACK, source: 'fallback' };
      if (ipLocation) cacheLocation(location);
      resolve(location);
    });
  });
}


export function getBotanicalInsight(weather) {
  if (!weather) return 'Check on your plants today. Make sure they have enough light and water.';

  const seasonalTip = getSeasonalTip(weather);
  const withSeason = (text) => (seasonalTip ? `${text} ${seasonalTip}` : text);

  if (weather.isRainy)
    return withSeason('Rain is coming! No need to water your plants outside today. Make sure your pots are not filling up with water.');

  if (weather.isHumid && weather.isSunny)
    return withSeason(`The air is humid (${weather.humidity}%) and sunny. Leafy plants will like a light spray of water on their leaves this afternoon.`);

  if (weather.temp >= 32)
    return withSeason(`It's ${weather.temp}°C. Very hot! Move delicate plants out of the afternoon sun and check if they need more water today.`);

  if (weather.temp <= 18)
    return withSeason(`It's cool today (${weather.temp}°C). Keep delicate plants away from cold wind and wait for warmer days before adding fertilizer.`);

  if (weather.isHumid)
    return withSeason(`The air is humid (${weather.humidity}%). Water a little less, and check thick, leafy plants for spots or mold.`);

  return withSeason(`${weather.temp}°C with ${weather.description}. A good day to care for your plants or move them to bigger pots.`);
}


// ─────────────────────────────────────────────────────────────
// 2. REMINDERS
// ─────────────────────────────────────────────────────────────

export async function fetchUpcomingReminders(userId) {
  const q = query(
    collection(db, 'reminders'),
    where('userId', '==', userId),
    where('completed', '==', false),
    orderBy('reminderDate', 'asc'),
    limit(30), // headroom: cancelled tasks of archived plants are dropped afterwards
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchTodayReminders(userId) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const q = query(
    collection(db, 'reminders'),
    where('userId',        '==', userId),
    where('reminderDate',  '>=', Timestamp.fromDate(start)),
    where('reminderDate',  '<=', Timestamp.fromDate(end)),
    orderBy('reminderDate', 'asc'),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}


export async function completeReminder(reminderId) {
  await markReminderDone(reminderId, true);
}

/**
 * Mark a reminder as MISSED.
 *
 * @param {string} reminderId
 * @returns {Promise<void>}
 */
export async function missReminder(reminderId) {
  await updateDoc(doc(db, 'reminders', reminderId), { status: 'MISSED' });
}


// ─────────────────────────────────────────────────────────────
// 3. USER PLANTS (for daily care list)
// ─────────────────────────────────────────────────────────────


export async function fetchUserPlants(userId) {
  const q = query(
    collection(db, 'userPlants'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter(isPlantActive); // active garden only
}


export async function fetchUserPlantById(userPlantId) {
  const snap = await getDoc(doc(db, 'userPlants', userPlantId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}


export async function updatePlantHealth(userPlantId, healthStatus) {
  await updateDoc(doc(db, 'userPlants', userPlantId), { healthStatus });
}


// ─────────────────────────────────────────────────────────────
// 4. JOURNALS (latest entries for the dashboard)
// ─────────────────────────────────────────────────────────────


export async function fetchRecentJournals(userId, maxItems = 5) {
  const q = query(
    collection(db, 'journals'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(maxItems),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}


// ─────────────────────────────────────────────────────────────
// 5. IDENTIFICATION HISTORY
// ─────────────────────────────────────────────────────────────


export async function fetchIdentificationHistory(userId, maxItems = 5) {
  const q = query(
    collection(db, 'identificationHistory'),
    where('userId', '==', userId),
    orderBy('scannedAt', 'desc'),
    limit(maxItems),
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}


// ─────────────────────────────────────────────────────────────
// 6. AGGREGATE – single call that loads everything the dashboard needs
// ─────────────────────────────────────────────────────────────


export async function loadDashboardData(userId) {
  const [userPlants, todayReminders, upcomingReminders, recentJournals] =
    await Promise.all([
      fetchUserPlants(userId),
      fetchTodayReminders(userId),
      fetchUpcomingReminders(userId, 5),
      fetchRecentJournals(userId, 3),
    ]);

  // Tasks of archived plants, and cancelled tasks, never reach Daily Care / Upcoming.
  const active = new Set(userPlants.map((p) => p.id));
  const keep = (r) => !r.userPlantId || active.has(r.userPlantId);
  return {
    userPlants,
    todayReminders: visibleTasks(todayReminders).filter(keep),
    upcomingReminders: visibleTasks(upcomingReminders).filter(keep).slice(0, 2),
    recentJournals,
  };
}