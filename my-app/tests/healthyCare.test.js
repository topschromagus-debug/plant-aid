import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeConditionCheck,
  getHealthState,
  reconcileHealthState,
  HEALTH_STATES as S,
  PROBLEM_CATEGORIES,
} from '../src/service/plantProblems.js';
import { buildPreventiveCare, currentWeatherNote, FOLLOW_UP_PHOTO_DAYS } from '../src/service/preventiveCare.js';
import { buildCareTasks, plantsNeedingFollowUpPhoto, problemFollowUpNeeded } from '../src/service/careLogic.js';

const HEALTHY_RAW = { overall: 'healthy', leafColor: 'normal', leafDamage: 'none', wilting: 'none', stem: 'normal', pests: [], assessable: true };

// ── Looks healthy category ──────────────────────────────────────
test('Looks healthy is the first symptom category and keeps the Filipino label', () => {
  assert.equal(PROBLEM_CATEGORIES[0].id, 'healthy');
  assert.equal(PROBLEM_CATEGORIES[0].label, 'Looks healthy');
  assert.equal(PROBLEM_CATEGORIES[0].tagalog, 'Walang problema');
  assert.ok(PROBLEM_CATEGORIES.length >= 7); // existing categories are still there
  assert.ok(PROBLEM_CATEGORIES.some((c) => c.id === 'pest'));
});

// ── Health states ───────────────────────────────────────────────
test('an explicit all-clear answer is HEALTHY_APPEARANCE', () => {
  assert.equal(normalizeConditionCheck(HEALTHY_RAW).assessmentState, S.HEALTHY_APPEARANCE);
});

test('visible problems are VISIBLE_SYMPTOMS', () => {
  const c = normalizeConditionCheck({ ...HEALTHY_RAW, overall: 'mild', leafColor: 'yellow-lower' });
  assert.equal(c.assessmentState, S.VISIBLE_SYMPTOMS);
  assert.deepEqual(c.problemIds, ['yellow-lower']);
});

test('an empty / malformed AI answer is never healthy', () => {
  for (const raw of [{}, null, undefined, 'oops', [], { summary: 'hi' }, { observations: ['green'] }]) {
    const c = normalizeConditionCheck(raw);
    assert.equal(c.assessmentState, S.NOT_ASSESSED, JSON.stringify(raw));
    assert.notEqual(getHealthState(c), S.HEALTHY_APPEARANCE);
  }
});

test('a partial answer is INCONCLUSIVE, not healthy', () => {
  const c = normalizeConditionCheck({ overall: 'healthy' }); // never looked at color/damage/wilting
  assert.equal(c.assessmentState, S.INCONCLUSIVE);
});

test('assessable:false (blurry / far photo) is INCONCLUSIVE even with "healthy" answers', () => {
  const c = normalizeConditionCheck({ ...HEALTHY_RAW, assessable: false });
  assert.equal(c.assessmentState, S.INCONCLUSIVE);
});

test('a missing check (null) is NOT_ASSESSED', () => {
  assert.equal(getHealthState(null), S.NOT_ASSESSED);
  assert.equal(getHealthState(undefined), S.NOT_ASSESSED);
});

test('old saved results without a state are never trusted as healthy', () => {
  assert.equal(getHealthState({ checked: true, overall: 'healthy', problemIds: [] }), S.NOT_ASSESSED);
  assert.equal(getHealthState({ checked: true, overall: 'mild', problemIds: ['spots'] }), S.VISIBLE_SYMPTOMS);
});

test('healthy is downgraded when image quality failed or another check disagrees', () => {
  const healthy = normalizeConditionCheck(HEALTHY_RAW);
  assert.equal(getHealthState(reconcileHealthState(healthy, { imageQuality: { status: 'failed', failed: ['blur'] } })), S.INCONCLUSIVE);
  assert.equal(getHealthState(reconcileHealthState(healthy, { diseases: [{ name: 'Leaf spot' }] })), S.INCONCLUSIVE);
  assert.equal(getHealthState(reconcileHealthState(healthy, { isHealthy: false })), S.INCONCLUSIVE);
  // a good photo with agreeing checks stays healthy; a warning alone does not downgrade
  assert.equal(getHealthState(reconcileHealthState(healthy, { imageQuality: { status: 'warning', failed: [] }, diseases: [], isHealthy: true })), S.HEALTHY_APPEARANCE);
  // never upgrades
  const sick = normalizeConditionCheck({ ...HEALTHY_RAW, overall: 'mild', leafDamage: 'spots' });
  assert.equal(getHealthState(reconcileHealthState(sick, {})), S.VISIBLE_SYMPTOMS);
});

// ── Preventive recommendations ──────────────────────────────────
const AREC = { name: 'Areca Palm', wateringFrequency: 4, sunlight: 'partial', fertilizerFrequency: 30, pests: ['spider mites', 'mealybugs'] };
const CACTUS = { name: 'Cactus', wateringFrequency: 14, sunlight: 'direct', fertilizerFrequency: 60, pests: ['mealybugs'] };

test('always six numbered recommendations, in the fixed order', () => {
  const care = buildPreventiveCare({ plant: AREC });
  assert.deepEqual(care.items.map((i) => i.id), ['watering', 'sunlight', 'fertilizer', 'pests', 'maintenance', 'follow-up']);
});

test('recommendations come from the plant care guide, not one fixed text', () => {
  const a = buildPreventiveCare({ plant: AREC });
  const c = buildPreventiveCare({ plant: CACTUS });
  assert.match(a.items[0].message, /about every 4 days/);
  assert.match(c.items[0].message, /about every 14 days/);
  assert.match(a.items[1].message, /morning sun and afternoon shade/);
  assert.match(c.items[1].message, /full sun/);
  assert.match(a.items[2].message, /about every 30 days/);
  assert.match(c.items[2].message, /about every 60 days/);
  assert.match(a.items[3].message, /spider mites, mealybugs/);
  assert.equal(a.summary, 'water about every 4 days; morning sun and afternoon shade; fertilize about every 30 days.');
});

test('missing care guide values are never invented', () => {
  const care = buildPreventiveCare({ plant: { name: 'Mystery Plant' } });
  assert.equal(care.items.length, 6);
  const [water, sun, feed, pests] = care.items;
  assert.doesNotMatch(water.message, /every \d+ days/);
  assert.equal(water.intervalDays, null);
  assert.equal(sun.source, null);
  assert.doesNotMatch(feed.message, /every \d+ days/);
  assert.equal(feed.intervalDays, null);
  assert.equal(pests.intervalDays, null);
  assert.equal(pests.taskType, null);
  assert.ok(care.limitations.length >= 3);
  assert.equal(care.summary, '');
});

test('invalid intervals are ignored', () => {
  for (const bad of [0, -3, 'x', 9999, null]) {
    const care = buildPreventiveCare({ plant: { name: 'X', wateringFrequency: bad, fertilizerFrequency: bad } });
    assert.equal(care.items[0].intervalDays, null);
    assert.equal(care.items[2].intervalDays, null);
  }
});

test('common pests are worded as a check, not as an infestation', () => {
  const msg = buildPreventiveCare({ plant: AREC }).items[3].message;
  assert.match(msg, /does not mean your plant has these now/);
});

test('weather note only adds an adjustment; the baseline interval never changes', () => {
  const base = buildPreventiveCare({ plant: AREC });
  const rainy = buildPreventiveCare({ plant: AREC, weather: { isRainy: true } });
  assert.equal(base.items[0].adjustment, '');
  assert.match(rainy.items[0].adjustment, /moved to tomorrow/);
  assert.equal(rainy.items[0].message, base.items[0].message);
  assert.equal(rainy.items[0].intervalDays, 4);
  // sheltered / indoor plants ignore rain
  assert.equal(buildPreventiveCare({ plant: AREC, weather: { isRainy: true }, sheltered: true }).items[0].adjustment, '');
  // an applied scheduler decision wins
  assert.equal(buildPreventiveCare({ plant: AREC, weatherNote: 'Moved by the scheduler.' }).items[0].adjustment, 'Moved by the scheduler.');
});

test('footer does not promise tasks for a plant that is not in the garden', () => {
  assert.match(buildPreventiveCare({ plant: AREC, inGarden: false }).footer, /Add this plant to My Garden/);
  assert.match(buildPreventiveCare({ plant: AREC, inGarden: true }).footer, /Daily Care/);
});

test('currentWeatherNote reads only a recent, pending watering adjustment', () => {
  const now = new Date(2026, 11, 16, 10);
  const recent = new Date(2026, 11, 16, 7);
  const old = new Date(2026, 11, 10, 7);
  const r = (extra) => ({ type: 'WATER', completed: false, weatherAdjustment: { reason: 'Rain today.', adjustedAt: recent }, ...extra });
  assert.equal(currentWeatherNote([r()], now), 'Rain today.');
  assert.equal(currentWeatherNote([r({ type: 'FERTILIZE' })], now), '');
  assert.equal(currentWeatherNote([r({ completed: true })], now), '');
  assert.equal(currentWeatherNote([r({ weatherAdjustment: { reason: 'x', adjustedAt: old } })], now), '');
  assert.equal(currentWeatherNote([], now), '');
});

// ── Scheduling: one weekly follow-up photo task, no duplicates ──
test('follow-up photo task is added only on request, only without a problem, only beside real tasks', () => {
  const NOW = new Date(2026, 11, 16, 10, 30);
  const base = { userId: 'u', userPlantId: 'p', plantName: 'Areca Palm', wateringFrequency: 4, now: NOW };

  assert.equal(buildCareTasks(base).some((t) => /follow-up photo/i.test(t.title)), false); // opt-in
  const t = buildCareTasks({ ...base, followUpPhoto: true });
  const f = t.filter((x) => /follow-up photo/i.test(x.title));
  assert.equal(f.length, 1);
  assert.equal(f[0].recurrenceDays, FOLLOW_UP_PHOTO_DAYS);
  assert.equal(f[0].title, 'Take a follow-up photo of Areca Palm');

  // a plant with a problem already gets "Re-scan": no second scan reminder
  const sick = buildCareTasks({ ...base, followUpPhoto: true, anomalies: 'Leaf spot' });
  assert.equal(sick.some((x) => /follow-up photo/i.test(x.title)), false);
  assert.equal(sick.some((x) => /Re-scan/.test(x.title)), true);

  // no care guide -> no tasks at all (no noise)
  assert.equal(buildCareTasks({ userId: 'u', userPlantId: 'p', followUpPhoto: true, now: NOW }).length, 0);
});

// ── Backfill + follow-up scans: idempotent ──────────────────────
const careTask = (plant, type = 'WATER', extra = {}) => ({ userPlantId: plant, auto: true, type, title: `${type} x`, completed: false, ...extra });

test('existing plants get the follow-up photo reminder exactly once', () => {
  const plants = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }, { id: 'f' }, { id: 'g' }];
  const reminders = [
    careTask('a'),                                                    // eligible
    careTask('b'), { userPlantId: 'b', title: 'Take a follow-up photo of B', completed: true }, // had one (done) -> next is scheduled
    careTask('c'), { userPlantId: 'c', title: 'Re-scan C to check recovery', completed: false }, // has a problem
    // d: no care tasks at all
    careTask('e'),                                                    // flagged below
    careTask('f'),                                                    // just scheduled in this run
    careTask('g'),                                                    // latest photo showed symptoms
  ];
  plants[4].followUpPhotoScheduled = true;
  plants[6].latestHealth = { state: 'VISIBLE_SYMPTOMS' };
  assert.deepEqual(plantsNeedingFollowUpPhoto(plants, reminders, ['f']).map((p) => p.id), ['a']);
  // after it is created, running again finds nothing (no duplicates)
  const after = [...reminders, { userPlantId: 'a', title: 'Take a follow-up photo of A', completed: false }];
  assert.deepEqual(plantsNeedingFollowUpPhoto(plants, after, ['f']), []);
});

test('a follow-up scan adds treatment tasks only when none are pending', () => {
  assert.equal(problemFollowUpNeeded([], 'p'), true);
  assert.equal(problemFollowUpNeeded([{ userPlantId: 'p', title: 'Treat Rose: Leaf spot', completed: false }], 'p'), false);
  assert.equal(problemFollowUpNeeded([{ userPlantId: 'p', title: 'Re-scan Rose to check recovery', completed: false }], 'p'), false);
  // finished ones, or another plant's, do not block
  assert.equal(problemFollowUpNeeded([{ userPlantId: 'p', title: 'Treat Rose: Leaf spot', completed: true }], 'p'), true);
  assert.equal(problemFollowUpNeeded([{ userPlantId: 'q', title: 'Treat Rose: Leaf spot', completed: false }], 'p'), true);
});

test('problem tasks for a follow-up scan are exactly Treat + Re-scan', () => {
  const t = buildCareTasks({ userId: 'u', userPlantId: 'p', plantName: 'Rose', anomalies: 'Leaf spot' });
  assert.deepEqual(t.map((x) => x.title), ['Treat Rose: Leaf spot', 'Re-scan Rose to check recovery']);
});
