// ============================================================
// growthLogic.js
// Decides the plant's growth stage automatically from what happens
// in PlantAid (pure, unit-tested):
//   • time since the plant was added vs. its growth period (care guide)
//   • completed care tasks (watering, fertilizing, pest checks)
//   • what the user writes in the journal ("bagong dahon", "namulaklak")
// The stage only moves forward automatically; the user can still
// change it by hand on the Growth page.
// ============================================================

import { toDate, isReminderDone } from './careLogic.js';

export const STAGE_ORDER = ['Early Growth', 'Vegetative Growth', 'Flowering', 'Mature'];
const LEGACY = { 'Fruit Formation': 'Mature', 'Mature Fruiting': 'Mature' };

const FLOWER_WORDS = /\b(bulaklak|namulaklak|bumulaklak|nagbulaklak|flower(s|ing|ed)?|bloom(s|ing|ed)?|buds?)\b/i;
const LEAF_WORDS   = /(bagong dahon|new lea(f|ves)|tumubo|sumibol|usbong|new shoots?|new growth)/i;

export function stageIndex(stage) {
  const key = LEGACY[stage] ?? stage;
  const i = STAGE_ORDER.indexOf(key);
  return i === -1 ? 0 : i;
}

export function daysSince(ts, now = new Date()) {
  const d = toDate(ts);
  if (!d || Number.isNaN(d.getTime())) return 0;
  return Math.max(0, Math.floor((now - d) / 86400000));
}

/**
 * @returns {{ stage: string, note: string } | null}  null = no change
 */
export function autoStageFor({ plant = {}, userPlant = {}, journals = [], reminders = [], now = new Date() }) {
  const current = stageIndex(userPlant.currentStage);
  const days = daysSince(userPlant.plantedDate || userPlant.createdAt, now);
  const growthDays = Number(plant.growthDays) > 0 ? Number(plant.growthDays) : 90;
  const doneCare = reminders.filter((r) => isReminderDone(r) && ['WATER', 'FERTILIZE', 'CUSTOM'].includes(r.type)).length;
  const text = journals.map((j) => `${j.title || ''} ${j.content || ''}`).join(' ');
  const isFloweringPlant = String(plant.category || '').toLowerCase() === 'flowering';

  const candidates = [];
  if (days >= growthDays) {
    candidates.push({ stage: 'Mature', note: `Auto: ${days} days in your garden. It is now older than its ${growthDays}-day growing time.` });
  }
  if (FLOWER_WORDS.test(text)) {
    candidates.push({ stage: 'Flowering', note: 'Auto: your journal says it has flowers or buds.' });
  } else if (isFloweringPlant && days >= 14 && days >= growthDays * 0.5) {
    candidates.push({ stage: 'Flowering', note: `Auto: ${days} days in your garden. Flowering plants usually start to bloom around now.` });
  }
  if (LEAF_WORDS.test(text)) {
    candidates.push({ stage: 'Vegetative Growth', note: 'Auto: your journal says it has new leaves.' });
  } else if (doneCare >= 3) {
    candidates.push({ stage: 'Vegetative Growth', note: `Auto: you finished ${doneCare} care tasks. Your plant is growing.` });
  } else if (days >= 14) {
    candidates.push({ stage: 'Vegetative Growth', note: `Auto: ${days} days since you added the plant.` });
  }

  const best = candidates.sort((a, b) => stageIndex(b.stage) - stageIndex(a.stage))[0];
  if (!best || stageIndex(best.stage) <= current) return null; // only move forward
  return best;
}
