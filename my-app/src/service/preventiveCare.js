// ============================================================
// preventiveCare.js — "Keep it healthy" recommendations.
//
// ONE pure builder (no Firebase, no React) so the scan result, the
// Problems & Tips tab and the Tips page all show the same advice for the
// same plant. Everything is derived from the plant's own care guide:
//   wateringFrequency, fertilizerFrequency, sunlight, pests, diseases,
//   pruning, soil, humidity, temperature.
// A value that the care guide does not have is never invented: that item
// falls back to conservative wording and says so (`limitation`).
//
// Baseline care and temporary weather are kept apart: weather only adds
// an `adjustment` line; it never changes the baseline interval.
// ============================================================

import { PEST_CHECK_DAYS, FOLLOW_UP_PHOTO_TASK_DAYS, toDate, isReminderDone } from './careLogic.js';
import { careGuideLine } from './plantProblems.js';

/** How often the app suggests a follow-up photo (a documented default, not from the care guide). */
export const FOLLOW_UP_PHOTO_DAYS = FOLLOW_UP_PHOTO_TASK_DAYS;

const SUN_ADVICE = {
  direct:   'Keep it where it gets full sun, about 4 to 6 hours of direct sun a day.',
  partial:  'Give it morning sun and afternoon shade. Strong afternoon sun can burn its leaves.',
  indirect: 'Keep it in bright light but out of direct sun, for example near a window with a curtain.',
  low:      'It does well in low light. Keep it away from harsh direct sun.',
  shade:    'Keep it in shade, away from direct sun.',
};

const validDays = (n) => Number.isFinite(Number(n)) && Number(n) > 0 && Number(n) <= 365;
const cleanList = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const everyDays = (n) => (n === 1 ? 'every day' : `about every ${n} days`);

/**
 * Temporary weather note for the watering item. Never touches the interval.
 * @param {{ isRainy?: boolean, hot?: boolean }|null} weather
 * @param {boolean} sheltered  indoor / under a roof: rain does not reach the plant
 */
export function weatherAdjustment(weather, { sheltered = false } = {}) {
  if (!weather) return '';
  if (weather.isRainy && !sheltered) {
    return 'Rain is expected today, so outdoor watering tasks are moved to tomorrow. Check the soil first.';
  }
  if (weather.hot) {
    return 'It is hot today, so the soil may dry faster. Check the soil early in the morning and water only if it is dry.';
  }
  return '';
}

/**
 * @param {object} args
 * @param {object} args.plant        care guide / catalog plant (name, sunlight, wateringFrequency, …)
 * @param {{isRainy?:boolean,hot?:boolean}|null} [args.weather]  current weather (optional)
 * @param {string} [args.weatherNote]  reason of an ACTUAL weather adjustment already applied to this plant's watering task (wins over `weather`)
 * @param {boolean} [args.sheltered] indoor plant: ignore rain
 * @param {boolean} [args.inGarden]  the plant is in the user's garden (so the tasks exist)
 * @returns {{ name:string, summary:string, items:object[], limitations:string[] }}
 */
export function buildPreventiveCare({ plant = {}, weather = null, weatherNote = '', sheltered = false, inGarden = false } = {}) {
  const name = text(plant.name) || 'Your plant';
  const items = [];
  const limitations = [];

  // 1. Watering and soil moisture
  const water = validDays(plant.wateringFrequency) ? Math.round(Number(plant.wateringFrequency)) : null;
  items.push({
    id: 'watering',
    category: 'watering',
    title: 'Watering',
    message: water
      ? `Keep watering ${everyDays(water)}. Before watering, press a finger 2 to 3 cm into the soil and water only if the top is dry.`
      : 'Check the top of the soil before watering and water only when it feels dry. Make sure extra water can drain out of the pot.',
    source: water ? 'wateringFrequency' : null,
    intervalDays: water,
    taskType: 'WATER',
    adjustment: text(weatherNote) || weatherAdjustment(weather, { sheltered }),
    limitation: water ? null : 'No watering interval is saved for this plant yet.',
  });

  // 2. Sunlight and placement
  const sun = text(plant.sunlight).toLowerCase();
  items.push({
    id: 'sunlight',
    category: 'sunlight',
    title: 'Light and placement',
    message: SUN_ADVICE[sun] ?? 'Keep it in bright light without harsh midday sun, and watch the leaves: pale or scorched leaves mean the light needs changing.',
    source: SUN_ADVICE[sun] ? 'sunlight' : null,
    intervalDays: null,
    taskType: null,
    adjustment: '',
    limitation: SUN_ADVICE[sun] ? null : 'No light requirement is saved for this plant yet.',
  });

  // 3. Fertilizing
  const feed = validDays(plant.fertilizerFrequency) ? Math.round(Number(plant.fertilizerFrequency)) : null;
  items.push({
    id: 'fertilizer',
    category: 'fertilizer',
    title: 'Fertilizing',
    message: feed
      ? `Fertilize ${everyDays(feed)}. Never use more than the amount on the product label.`
      : 'No set fertilizing schedule is saved for this plant. If you feed it, follow the product label and never use more than it says.',
    source: feed ? 'fertilizerFrequency' : null,
    intervalDays: feed,
    taskType: 'FERTILIZE',
    adjustment: '',
    limitation: feed ? null : 'No fertilizing interval is saved for this plant yet.',
  });

  // 4. Pest and disease prevention (things to LOOK FOR, not things it has)
  const pests = cleanList(plant.pests).slice(0, 4);
  const diseases = cleanList(plant.diseases).slice(0, 3);
  const watch = [...pests, ...diseases];
  items.push({
    id: 'pests',
    category: 'pests',
    title: 'Pest and disease check',
    message: watch.length
      ? `${pests.length ? `About every ${PEST_CHECK_DAYS} days` : 'Once in a while'}, look under the leaves and along the stems for signs of ${watch.join(', ')}. This is only a check: it does not mean your plant has these now.`
      : 'Once in a while, look under the leaves and along the stems for tiny bugs, webs, or unusual spots.',
    source: watch.length ? 'pests' : null,
    intervalDays: pests.length ? PEST_CHECK_DAYS : null,
    taskType: pests.length ? 'CUSTOM' : null,
    adjustment: '',
    limitation: watch.length ? null : 'No common pests or diseases are saved for this plant yet.',
  });

  // 5. Routine maintenance (kept conservative: no automatic pruning/repotting/rotating)
  const pruning = text(plant.pruning);
  items.push({
    id: 'maintenance',
    category: 'maintenance',
    title: 'Routine care',
    message: pruning
      ? `${pruning.replace(/\.?$/, '.')} Also remove leaves that are completely dry or dead, using clean scissors.`
      : 'Remove leaves that are completely dry or dead with clean scissors, and make sure the hole at the bottom of the pot is not blocked.',
    source: pruning ? 'pruning' : null,
    intervalDays: null,
    taskType: null,
    adjustment: '',
    limitation: null,
  });

  // 6. Follow-up photo
  items.push({
    id: 'follow-up',
    category: 'monitoring',
    title: 'Follow-up photo',
    message: `Take a follow-up photo of ${name} about once a week and scan it again, to see whether it stays healthy.`,
    source: null,
    intervalDays: FOLLOW_UP_PHOTO_DAYS,
    taskType: 'CUSTOM',
    adjustment: '',
    limitation: null,
  });

  for (const it of items) if (it.limitation) limitations.push(it.limitation);

  return {
    name,
    summary: careGuideLine(plant).replace(/^.*?care guide: /, ''),
    items,
    limitations,
    footer: inGarden
      ? 'PlantAid makes the watering, fertilizing and plant-check tasks for you. See them in Daily Care. Only you can mark a task as done.'
      : 'Add this plant to My Garden and PlantAid will make the watering, fertilizing and plant-check tasks for you.',
  };
}

/**
 * The reason of the most recent weather adjustment (last 24 h) that the
 * weather-adaptive scheduler applied to a pending watering task of this plant.
 * Reads what the scheduler already decided, so the advice never contradicts the schedule.
 */
export function currentWeatherNote(reminders = [], now = new Date()) {
  let best = null;
  for (const r of reminders) {
    if (r?.type !== 'WATER' || isReminderDone(r) || !r.weatherAdjustment?.reason) continue;
    const at = toDate(r.weatherAdjustment.adjustedAt);
    if (!at || now - at > 24 * 3600 * 1000 || at > now) continue;
    if (!best || at > best.at) best = { at, reason: String(r.weatherAdjustment.reason) };
  }
  return best?.reason ?? '';
}
