// Weather-adaptive scheduling on the CLIENT.
//
// Uses exactly the same pure rule engine as the scheduled server run
// (src/algorithms/weatherScheduling.js), so the app behaves the same whether
// or not the background scheduler has run. Every adjustment is written to
// `scheduleAdjustments` with its reason, rule and weather data, and a
// notification is added to the user's history. Ids are deterministic and
// match the server's, so the client and the server can never apply (or
// announce) the same adjustment twice.

import { collection, query, where, getDocs, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { remoteThenLocal, updateDocOnlineFirst } from '../offline/offlineStore';
import { apiFetch } from './apiClient';
import { isPlantActive, isTaskCancelled } from '../algorithms/plantLifecycle';
import {
  decideWeatherActions, buildWeatherInput, summarizeCurrent, summarizeForecastDays,
  taskPatchForDecision, adjustmentRecord, rainAssessment, dayKey,
} from '../algorithms/weatherScheduling';
import { notificationId } from '../algorithms/notificationPolicy';

const lastEvalKey = (uid) => `plantaid.weather.lastEval.${uid}`;

// Same id the server derives (api/_lib/store.js: sha1(...).slice(0, 28)), so a
// client write and a server write of the same adjustment hit ONE document.
async function docId(text) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 28);
}

/** Deep-convert JS Dates to Firestore Timestamps and drop undefined. */
function toFirestore(value) {
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (Array.isArray(value)) return value.map(toFirestore);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toFirestore(v)]));
  }
  return value;
}

async function fetchRaw(kind, lat, lon) {
  const res = await apiFetch(`/api/weather?kind=${kind}&lat=${lat}&lon=${lon}`, { timeoutMs: 12_000 });
  if (!res.ok) throw new Error(`weather ${kind} ${res.status}`);
  const fetchedAt = Number(res.headers.get('X-PlantAid-Fetched-At')) || Date.now();
  return { data: await res.json(), fetchedAt: new Date(fetchedAt) };
}

async function createOnce(ref, data) {
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) return false;
    await setDoc(ref, toFirestore(data));
    return true;
  } catch (err) {
    // A concurrent write by the server (or another tab) wins: already recorded.
    if (err?.code === 'permission-denied') return false;
    throw err;
  }
}

/**
 * @returns {Promise<{ applied:Array, unknownPlacement:Array, alerts:Array, disclosure:string|null }>}
 */
export async function adaptScheduleToWeather(userId, { lat, lon, now = new Date(), tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila' } = {}) {
  const empty = { applied: [], unknownPlacement: [], alerts: [], disclosure: null };
  if (!userId || !Number.isFinite(lat) || !Number.isFinite(lon)) return empty;

  let cur;
  let fc;
  try {
    [cur, fc] = await Promise.all([fetchRaw('current', lat, lon), fetchRaw('forecast', lat, lon)]);
  } catch {
    return { ...empty, disclosure: 'weather_unavailable' }; // never adjust on missing weather
  }

  const weather = buildWeatherInput({
    current: summarizeCurrent(cur.data),
    forecastDays: summarizeForecastDays(fc.data, tz),
    now, tz,
    fetchedAt: new Date(Math.min(cur.fetchedAt.getTime(), fc.fetchedAt.getTime())),
  });

  const [plants, tasksAll] = await Promise.all([
    remoteThenLocal(userId, 'userPlants', async () => (await getDocs(query(collection(db, 'userPlants'), where('userId', '==', userId)))).docs.map((d) => ({ id: d.id, ...d.data() }))),
    remoteThenLocal(userId, 'reminders', async () => (await getDocs(query(collection(db, 'reminders'), where('userId', '==', userId)))).docs.map((d) => ({ id: d.id, ...d.data() }))),
  ]);

  const todayKey = dayKey(now, tz);
  let previous = { rainExpectedToday: null };
  try {
    const saved = JSON.parse(localStorage.getItem(lastEvalKey(userId)) || 'null');
    if (saved?.dayKey === todayKey) previous = { rainExpectedToday: saved.forecastRain };
  } catch { /* ignore */ }

  const result = decideWeatherActions({ now, tz, tasks: tasksAll.filter((t) => !isTaskCancelled(t)), plants: plants.filter(isPlantActive), weather, previous });
  if (result.disclosure) return { ...empty, disclosure: result.disclosure };

  const applied = [];
  for (const d of result.decisions) {
    const task = tasksAll.find((t) => t.id === d.taskId);
    if (!task) continue;
    const record = adjustmentRecord({ userId, decision: d, now, tz });
    const wrote = await createOnce(doc(db, 'scheduleAdjustments', await docId(record.dedupeKey)), record);
    if (!wrote) continue; // already adjusted (by this app, another tab, or the server)
    await updateDocOnlineFirst(userId, 'reminders', task.id, toFirestore(taskPatchForDecision(task, d, now, tz)));
    const n = d.notification;
    if (n) {
      await createOnce(doc(db, 'notifications', notificationId({ kind: n.kind, ref: d.taskId, slot: todayKey })), {
        userId, kind: n.kind, title: n.title, body: n.body, url: n.url || `/plants/${d.plantId}`,
        taskId: d.taskId, plantId: d.plantId, ruleId: d.ruleId, read: false, pushStatus: 'client', createdAt: now,
      });
    }
    applied.push({ ...d, notification: n });
  }

  // Heat-check tasks: created once per plant and day.
  for (const x of result.extraTasks) {
    await createOnce(doc(db, 'reminders', await docId(`${userId}:${x.dedupeKey}`)), {
      userId, userPlantId: x.plantId, title: x.title, type: 'CUSTOM', subtype: x.subtype,
      reminderDate: x.dueAt, completed: false, status: 'PENDING', auto: true, source: 'WEATHER', note: x.note, weatherRule: x.ruleId, createdAt: now,
    });
  }

  const rain = rainAssessment(weather);
  try { localStorage.setItem(lastEvalKey(userId), JSON.stringify({ dayKey: todayKey, forecastRain: rain.forecastRain })); } catch { /* ignore */ }

  return {
    applied,
    unknownPlacement: result.kept.filter((k) => k.ruleId === 'PLACEMENT_UNKNOWN_KEEP'),
    alerts: result.alerts,
    disclosure: null,
  };
}
