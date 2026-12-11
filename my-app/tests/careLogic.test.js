import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildCareTasks,
  nextOccurrenceDate,
  isRainToday,
  wateringTasksToPostpone,
  parseDurationDays,
  listText,
  monthlyCareActivity,
  careLog,
  isReminderDone,
} from '../src/service/careLogic.js';

const NOW = new Date(2026, 11, 16, 10, 30); // Dec 16 2026, 10:30 AM

test('care guide creates watering today and fertilizing one interval later', () => {
  const tasks = buildCareTasks({
    userId: 'u1', userPlantId: 'p1', plantName: 'Oregano',
    wateringFrequency: 3, fertilizerFrequency: 30, now: NOW,
  });
  assert.equal(tasks.length, 2);
  const [water, feed] = tasks;
  assert.equal(water.type, 'WATER');
  assert.equal(water.title, 'Water Oregano');
  assert.equal(water.recurrenceDays, 3);
  assert.equal(water.reminderDate.getDate(), 16);
  assert.equal(water.reminderDate.getHours(), 11); // next full hour after 10:30
  assert.equal(feed.type, 'FERTILIZE');
  assert.equal(feed.reminderDate.toDateString(), new Date(2027, 0, 15).toDateString());
});

test('first watering is never created already overdue', () => {
  const early = buildCareTasks({ userId: 'u', userPlantId: 'p', wateringFrequency: 2, now: new Date(2026, 11, 16, 6) })[0];
  assert.equal(early.reminderDate.getHours(), 8);
  const late = buildCareTasks({ userId: 'u', userPlantId: 'p', wateringFrequency: 2, now: new Date(2026, 11, 16, 21) })[0];
  assert.equal(late.reminderDate.toDateString(), new Date(2026, 11, 17).toDateString());
  assert.equal(late.reminderDate.getHours(), 8);
});

test('missing or invalid care data creates no tasks', () => {
  assert.equal(buildCareTasks({ userId: 'u', userPlantId: 'p', now: NOW }).length, 0);
  assert.equal(buildCareTasks({ userId: 'u', userPlantId: 'p', wateringFrequency: 0, fertilizerFrequency: 'x', now: NOW }).length, 0);
});

test('completing a recurring task schedules the next one', () => {
  const next = nextOccurrenceDate({ recurrenceDays: 7 }, NOW);
  assert.equal(next.toDateString(), new Date(2026, 11, 23).toDateString());
  assert.equal(next.getHours(), 8);
  assert.equal(nextOccurrenceDate({}, NOW), null);
});

test('rain today is detected from current weather or today forecast', () => {
  assert.equal(isRainToday({ isRainy: true }, [], NOW), true);
  assert.equal(isRainToday({ isRainy: false }, [{ key: NOW.toDateString(), isRainy: true }], NOW), true);
  assert.equal(isRainToday({ isRainy: false }, [{ key: 'other', isRainy: true }], NOW), false);
});

test('only today pending watering tasks are postponed, once per day', () => {
  const today = new Date(2026, 11, 16, 8);
  const reminders = [
    { id: 'a', type: 'WATER', reminderDate: today, completed: false },
    { id: 'b', type: 'WATER', reminderDate: today, completed: true },
    { id: 'c', type: 'FERTILIZE', reminderDate: today },
    { id: 'd', type: 'WATER', reminderDate: new Date(2026, 11, 17, 8) },
    { id: 'e', type: 'WATER', reminderDate: today, rainPostponedOn: NOW.toDateString() },
    { id: 'f', type: 'WATER', reminderDate: today, status: 'COMPLETED' },
  ];
  assert.deepEqual(wateringTasksToPostpone(reminders, NOW).map((r) => r.id), ['a']);
});

test('maturity text is converted to days', () => {
  assert.equal(parseDurationDays('1-2 years'), 365);
  assert.equal(parseDurationDays('3 months'), 90);
  assert.equal(parseDurationDays('6-8 weeks'), 42);
  assert.equal(parseDurationDays('60 days'), 60);
  assert.equal(parseDurationDays(''), null);
});

test('lists render with separators', () => {
  assert.equal(listText(['Mealybugs', 'Spider mites', 'Fungus gnats']), 'Mealybugs, Spider mites, Fungus gnats');
  assert.equal(listText([]), '—');
  assert.equal(listText(undefined), '—');
});

test('monthly care activity counts real completed tasks and journals', () => {
  const reminders = [
    { type: 'WATER', status: 'COMPLETED', completedAt: new Date(2026, 11, 2) },
    { type: 'WATER', completed: true, reminderDate: new Date(2026, 10, 5) },
    { type: 'WATER', completed: false, reminderDate: new Date(2026, 11, 20) },
  ];
  const journals = [{ createdAt: new Date(2026, 11, 3) }];
  const bars = monthlyCareActivity(reminders, journals, NOW, 6);
  assert.equal(bars.length, 6);
  const dec = bars[5];
  assert.equal(dec.active, true);
  assert.equal(dec.care, 1);
  assert.equal(dec.logs, 1);
  assert.equal(bars[4].care, 1);
});

test('care log finds last done and next pending', () => {
  const reminders = [
    { type: 'WATER', completed: true, completedAt: new Date(2026, 11, 10) },
    { type: 'WATER', completed: true, completedAt: new Date(2026, 11, 13) },
    { type: 'WATER', completed: false, reminderDate: new Date(2026, 11, 16, 8) },
  ];
  const log = careLog(reminders, 'WATER');
  assert.equal(log.last.getDate(), 13);
  assert.equal(log.next.getDate(), 16);
  assert.equal(log.count, 2);
  assert.equal(isReminderDone({ status: 'COMPLETED' }), true);
});

test('clicked forecast day gets matching plant care advice', async () => {
  const { dayCareAdvice } = await import('../src/service/careLogic.js');
  assert.match(dayCareAdvice({ isRainy: true, pop: 90, max: 29 }), /No need to water/);
  assert.match(dayCareAdvice({ isRainy: true, pop: 40, max: 29 }), /Feel the soil/);
  assert.match(dayCareAdvice({ isRainy: false, max: 33, humidity: 60 }), /Hot day/);
  assert.match(dayCareAdvice({ isRainy: false, max: 30, humidity: 85 }), /humid/);
  assert.equal(dayCareAdvice(null), '');
});

test('system also schedules pest checks and health follow-ups', async () => {
  const { buildCareTasks, plantsNeedingSchedule } = await import('../src/service/careLogic.js');
  const t = buildCareTasks({ userId: 'u', userPlantId: 'p', plantName: 'Oregano',
    wateringFrequency: 3, fertilizerFrequency: 30, pests: ['aphids', 'mealybugs'], anomalies: 'None', now: NOW });
  assert.deepEqual(t.map((x) => x.title), ['Water Oregano', 'Fertilize Oregano', 'Check Oregano for pests']);
  assert.equal(t[2].recurrenceDays, 14);
  assert.match(t[2].note, /aphids, mealybugs/);

  const sick = buildCareTasks({ userId: 'u', userPlantId: 'p', plantName: 'Oregano',
    healthStatus: 'Needs Attention', anomalies: 'Leaf spot', now: NOW });
  assert.deepEqual(sick.map((x) => x.title), ['Treat Oregano: Leaf spot', 'Re-scan Oregano to check recovery']);
  assert.equal(sick[0].recurrenceDays, null);

  const unknown = buildCareTasks({ userId: 'u', userPlantId: 'p', plantName: 'X', healthStatus: 'Needs Attention', anomalies: 'None', now: NOW });
  assert.equal(unknown.length, 0);

  const todo = plantsNeedingSchedule(
    [{ id: 'a' }, { id: 'b', careScheduleCreated: true }, { id: 'c' }],
    [{ userPlantId: 'c', auto: true }],
  );
  assert.deepEqual(todo.map((p) => p.id), ['a']);
});

test('care frequency words and AI care guides are understood', async () => {
  const { parseFrequencyDays, sanitizeCareGuide, needsCareGuide } = await import('../src/service/careLogic.js');
  assert.equal(parseFrequencyDays('Every 7-10 days'), 7);
  assert.equal(parseFrequencyDays('Every 4-6 weeks'), 28);
  assert.equal(parseFrequencyDays('Water about once a week'), 7);
  assert.equal(parseFrequencyDays('Monthly during growing season'), 30);
  assert.equal(parseFrequencyDays('Daily in summer'), 1);
  assert.equal(parseFrequencyDays('When soil is dry'), null);

  const g = sanitizeCareGuide({ sunlight: 'Direct', wateringDays: 10, fertilizerDays: 30, growthDays: 365,
    pests: ['mealybugs', ' aphids '], diseases: [], description: 'Succulent shrub.' });
  assert.deepEqual(g, { sunlight: 'direct', wateringFrequency: 10, fertilizerFrequency: 30, growthDays: 365,
    pests: ['mealybugs', 'aphids'], description: 'Succulent shrub.' });
  assert.deepEqual(sanitizeCareGuide({ wateringDays: -2, fertilizerDays: 'x' }), {});

  assert.equal(needsCareGuide({ name: 'Desert Rose', wateringFrequency: 0, fertilizerFrequency: 0, sunlight: '' }), true);
  assert.equal(needsCareGuide({ wateringFrequency: 14 }), false);
});

test('symptom tips are tailored to each plant', async () => {
  const m = await import('../src/service/plantProblems.js');
  const aloe = { name: 'Aloe Vera', category: 'Succulents', sunlight: 'direct', wateringFrequency: 14, fertilizerFrequency: 60, pests: ['mealybugs', 'scale insects'], diseases: ['root rot'] };
  const basil = { name: 'Basil', category: 'Herbal', sunlight: 'direct', wateringFrequency: 3, pests: ['aphids', 'spider mites'], diseases: ['downy mildew'] };

  // every category has symptoms and every symptom produces advice for any plant
  for (const c of m.PROBLEM_CATEGORIES) assert.ok(m.problemsByCategory(c.id).length >= 3, c.id);
  for (const p of m.PROBLEMS) {
    const a = m.getProblemAdvice(p.id, {});
    assert.ok(a.causes.length && a.steps.length && a.prevent, p.id);
    assert.ok(a.steps.every((s) => typeof s === 'string' && s.length > 5), p.id);
  }

  const dryBasil = m.getProblemAdvice('dry-crispy', basil);
  assert.match(dryBasil.causes[0], /Not enough water/);
  assert.ok(dryBasil.steps.some((s) => s.includes('every 3 days')));

  const yellowAloe = m.getProblemAdvice('yellow-lower', aloe);
  assert.match(yellowAloe.causes[0], /Too much water/);
  assert.ok(yellowAloe.steps.some((s) => s.includes('every 14 days')));
  assert.match(yellowAloe.careGuide, /every 14 days/);

  assert.equal(m.getProblemAdvice('mealybugs', aloe).commonForPlant, true);
  assert.equal(m.getProblemAdvice('aphids', aloe).commonForPlant, false);
  assert.deepEqual(m.commonProblemsForPlant(basil).map((p) => p.id).sort(), ['aphids', 'powdery', 'spider-mites']);
  assert.equal(m.getProblemAdvice('nope', basil), null);
});

test("today's forecast high/low agree with the live temperature", async () => {
  const { mergeTodayWithCurrent } = await import('../src/service/weatherLogic.js');
  const now = new Date(2026, 11, 10, 17, 30);
  const daily = [
    { key: now.toDateString(), max: 29, min: 27, temp: 29, humidity: 70, isRainy: false },
    { key: 'Fri Dec 11 2026', max: 31, min: 24, temp: 31 },
  ];
  const merged = mergeTodayWithCurrent(daily, { temp: 30, tempMax: 30, tempMin: 26, humidity: 65, isRainy: false }, now);
  assert.equal(merged[0].max, 30);
  assert.equal(merged[0].temp, 30);
  assert.equal(merged[0].min, 26);
  assert.equal(merged[0].humidity, 65);
  assert.deepEqual(merged[1], daily[1]);           // other days unchanged
  assert.equal(mergeTodayWithCurrent(null, {}), null);
});

test('growth stage moves forward automatically from what happens', async () => {
  const { autoStageFor } = await import('../src/service/growthLogic.js');
  const now = new Date(2026, 11, 16, 10);
  const daysAgo = (n) => new Date(now.getTime() - n * 86400000);
  const oregano = { name: 'Oregano', category: 'Herbal', growthDays: 60 };
  const rose = { name: 'Rose', category: 'Flowering', growthDays: 60 };

  // new plant: no change
  assert.equal(autoStageFor({ plant: oregano, userPlant: { currentStage: 'Early Growth', plantedDate: daysAgo(2) }, now }), null);
  // 3 completed care tasks → Vegetative
  const done = [1, 2, 3].map(() => ({ type: 'WATER', completed: true }));
  assert.equal(autoStageFor({ plant: oregano, userPlant: { currentStage: 'Early Growth', plantedDate: daysAgo(5) }, reminders: done, now }).stage, 'Vegetative Growth');
  // journal "bagong dahon" → Vegetative
  assert.equal(autoStageFor({ plant: oregano, userPlant: { currentStage: 'Early Growth', plantedDate: daysAgo(3) }, journals: [{ title: 'Bagong dahon', content: 'May tumubo' }], now }).stage, 'Vegetative Growth');
  // journal "namulaklak" → Flowering
  const f = autoStageFor({ plant: rose, userPlant: { currentStage: 'Vegetative Growth', plantedDate: daysAgo(10) }, journals: [{ content: 'Namulaklak na ang rosas!' }], now });
  assert.equal(f.stage, 'Flowering');
  assert.match(f.note, /^Auto:/);
  // past growth period → Mature
  assert.equal(autoStageFor({ plant: oregano, userPlant: { currentStage: 'Vegetative Growth', plantedDate: daysAgo(61) }, now }).stage, 'Mature');
  // never moves backward
  assert.equal(autoStageFor({ plant: oregano, userPlant: { currentStage: 'Mature', plantedDate: daysAgo(20) }, reminders: done, now }), null);
});

test('photo condition check finds yellow leaves and a dying plant', async () => {
  const m = await import('../src/service/plantProblems.js');
  const yellow = m.normalizeConditionCheck({ overall: 'mild', leafColor: 'yellow-lower', leafDamage: 'none', wilting: 'none', stem: 'normal', pests: [], observations: ['lower leaves are yellow'], summary: 'Some older leaves are turning yellow.' });
  assert.deepEqual(yellow.problemIds, ['yellow-lower']);
  assert.equal(yellow.label, 'A small problem');
  assert.deepEqual(m.conditionProblemTitles(yellow), ['Old leaves at the bottom are turning yellow']);

  const dying = m.normalizeConditionCheck({ overall: 'dying', leafColor: 'dark-mushy', leafDamage: 'dry-crispy', wilting: 'wilting', stem: 'stem-rot', pests: ['mealybugs', 'bogus'] });
  assert.equal(dying.overall, 'dying');
  assert.match(dying.label, /may die/);
  assert.deepEqual(dying.problemIds, ['dark-mushy', 'dry-crispy', 'wilt-check', 'stem-rot', 'mealybugs']);

  // unknown values are ignored; "healthy" with problems becomes "mild"
  const odd = m.normalizeConditionCheck({ overall: 'healthy', leafColor: 'purple', leafDamage: 'holes' });
  assert.equal(odd.overall, 'mild');
  assert.deepEqual(odd.problemIds, ['holes']);
  assert.equal(m.normalizeConditionCheck({}).overall, 'healthy');
});
