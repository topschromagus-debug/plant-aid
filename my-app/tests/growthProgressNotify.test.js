import test from 'node:test';
import assert from 'node:assert/strict';
import { assessGrowthStage, followUpDue } from '../src/algorithms/growthAssessment.js';
import { compareScans, buildDiscolorationSeries } from '../src/algorithms/progressCompare.js';
import {
  prefAllows, dueTasksToNotify, overdueTasksToNotify, notificationId, messageForTask, messageForHealth,
  limitBurst, classifyFcmError, progressScanDue,
} from '../src/algorithms/notificationPolicy.js';

// ── growth stage ─────────────────────────────────────────────

const obs = (over = {}) => ({ stage: 'vegetative', confidence: 0.92, evidence: ['many new green leaves'], visibleFlowers: false, visibleFruit: false, ...over });

test('growth: elapsed time alone never advances a stage (no observation => retained + follow-up requested)', () => {
  const r = assessGrowthStage({ current: { stage: 'Early Growth' }, observation: null });
  assert.equal(r.changed, false);
  assert.equal(r.stage, 'Early Growth');
  assert.equal(r.needsFollowUp, true);
});

test('growth: a strong, evidenced observation moves the stage forward', () => {
  const r = assessGrowthStage({ current: { stage: 'Early Growth' }, observation: obs() });
  assert.equal(r.changed, true);
  assert.equal(r.stage, 'Vegetative Growth');
  assert.equal(r.observedStage, 'vegetative');
  assert.match(r.reason, /leafy growth/);
});

test('growth: a moderate observation needs confirmation by the previous scan', () => {
  const first = assessGrowthStage({ current: { stage: 'Early Growth', observedStage: 'seedling' }, observation: obs({ confidence: 0.8 }) });
  assert.equal(first.changed, false);
  assert.ok(first.pending);
  const second = assessGrowthStage({
    current: { stage: 'Early Growth', observedStage: 'seedling' },
    history: [{ observedStage: 'vegetative', confidence: 0.8 }],
    observation: obs({ confidence: 0.8 }),
  });
  assert.equal(second.changed, true);
});

test('growth: flowering/fruiting are never invented without visible flowers/fruit', () => {
  const noFlowers = assessGrowthStage({ current: { stage: 'Vegetative Growth' }, observation: obs({ stage: 'flowering', visibleFlowers: false }) });
  assert.equal(noFlowers.changed, false);
  assert.match(noFlowers.reason, /not clearly visible/);
  const yes = assessGrowthStage({ current: { stage: 'Vegetative Growth' }, observation: obs({ stage: 'flowering', visibleFlowers: true, evidence: ['open pink flowers'] }) });
  assert.equal(yes.stage, 'Flowering');
  const fruit = assessGrowthStage({ current: { stage: 'Flowering' }, observation: obs({ stage: 'fruiting', visibleFruit: false }) });
  assert.equal(fruit.changed, false);
});

test('growth: uncertain, no-evidence, or poor-quality results keep the last supported stage', () => {
  const cur = { stage: 'Vegetative Growth' };
  assert.equal(assessGrowthStage({ current: cur, observation: obs({ confidence: 0.4 }) }).stage, 'Vegetative Growth');
  assert.equal(assessGrowthStage({ current: cur, observation: obs({ evidence: [] }) }).changed, false);
  assert.equal(assessGrowthStage({ current: cur, observation: obs({ stage: 'unclear' }) }).changed, false);
  const bad = assessGrowthStage({ current: cur, observation: obs({ stage: 'established' }), quality: { status: 'failed' } });
  assert.equal(bad.changed, false);
  assert.equal(bad.followUpInDays, 3);
});

test('growth: going back to an earlier stage needs strong, repeated evidence; Flowering <-> Mature is allowed', () => {
  const back = assessGrowthStage({ current: { stage: 'Mature', observedStage: 'established' }, observation: obs({ stage: 'seedling', confidence: 0.95, evidence: ['tiny new plant'] }) });
  assert.equal(back.changed, false);
  const confirmed = assessGrowthStage({ current: { stage: 'Mature', observedStage: 'established' }, history: [{ observedStage: 'seedling', confidence: 0.9 }], observation: obs({ stage: 'seedling', confidence: 0.9, evidence: ['tiny new plant'] }) });
  assert.equal(confirmed.changed, true);
  const seasonal = assessGrowthStage({ current: { stage: 'Mature' }, observation: obs({ stage: 'flowering', confidence: 0.95, visibleFlowers: true, evidence: ['flowers'] }) });
  assert.equal(seasonal.stage, 'Flowering');
});

test('growth: legacy stage names are understood; same stage just confirms', () => {
  const r = assessGrowthStage({ current: { stage: 'Fruit Formation' }, observation: obs({ stage: 'established' }) });
  assert.equal(r.stage, 'Mature');
  assert.equal(r.changed, false);
  assert.equal(followUpDue(new Date('2026-01-01'), 30, new Date('2026-03-01')), true);
  assert.equal(followUpDue(new Date('2026-02-20'), 30, new Date('2026-03-01')), false);
});

// ── progress comparison ──────────────────────────────────────

const scan = (pct, over = {}) => ({
  capturedAt: new Date('2026-03-01T08:00:00Z'),
  discoloration: { percent: pct, reliable: pct != null },
  quality: { measurements: { width: 1280, height: 960, meanLuma: 120 } },
  framing: { F: 70, profileId: 'medium', purposeId: 'followup' },
  ...over,
});

test('progress: Change = current - previous, only for comparable scans', () => {
  const prev = scan(20);
  const curr = scan(11.5, { capturedAt: new Date('2026-03-08T08:00:00Z') });
  const r = compareScans(prev, curr);
  assert.equal(r.comparable, true);
  assert.equal(r.change, -8.5);
  assert.equal(r.direction, 'improved');
  assert.equal(compareScans(prev, scan(22, { capturedAt: new Date('2026-03-08T08:00:00Z') })).direction, 'stable');
  assert.equal(compareScans(prev, scan(30, { capturedAt: new Date('2026-03-08T08:00:00Z') })).direction, 'worsened');
});

test('progress: different lighting/framing/size/purpose or unmeasured scans are NOT compared', () => {
  const prev = scan(20);
  const later = new Date('2026-03-08T08:00:00Z');
  const mk = (over) => compareScans(prev, scan(10, { capturedAt: later, ...over }));
  assert.equal(mk({ quality: { measurements: { width: 1280, height: 960, meanLuma: 200 } } }).comparable, false);
  assert.equal(mk({ framing: { F: 30, profileId: 'medium' } }).comparable, false);
  assert.equal(mk({ quality: { measurements: { width: 320, height: 240, meanLuma: 120 } } }).comparable, false);
  assert.equal(mk({ framing: { F: 70, profileId: 'leaf', purposeId: 'closeup' } }).comparable, false);
  assert.equal(compareScans(prev, scan(null, { capturedAt: later })).comparable, false);
  const same = compareScans(prev, scan(10, { capturedAt: new Date('2026-03-01T09:00:00Z') }));
  assert.equal(same.comparable, false);
  assert.equal(same.change, null);
  assert.ok(same.reasons.length > 0);
});

test('progress series uses only real measurements and reports the unmeasured ones', () => {
  const s = buildDiscolorationSeries([
    scan(20, { id: 'a', capturedAt: new Date('2026-03-01T08:00:00Z') }),
    scan(null, { id: 'b', capturedAt: new Date('2026-03-05T08:00:00Z') }),
    scan(12, { id: 'c', capturedAt: new Date('2026-03-09T08:00:00Z') }),
  ]);
  assert.equal(s.points.length, 2);
  assert.equal(s.unmeasured, 1);
  assert.equal(s.points[1].change, -8);
  assert.deepEqual(buildDiscolorationSeries([]).points, []);
});

// ── notification policy ──────────────────────────────────────

const NOW = new Date('2026-03-10T01:30:00Z');
const task = (over = {}) => ({ id: 't1', userPlantId: 'p1', type: 'WATER', title: 'Water Oregano', reminderDate: new Date('2026-03-10T00:00:00Z'), status: 'PENDING', completed: false, ...over });

test('preferences: master switch and per-kind switches are respected; unset means on', () => {
  assert.equal(prefAllows({}, 'task_due'), true);
  assert.equal(prefAllows({ pushNotifications: false }, 'task_due'), false);
  assert.equal(prefAllows({ wateringReminders: false }, 'task_due'), false);
  assert.equal(prefAllows({ wateringReminders: false }, 'rain_expected'), true);
  assert.equal(prefAllows({ weatherAdjustments: false }, 'rain_detected'), false);
  assert.equal(prefAllows({ weatherAlerts: false }, 'weather_alert'), false);
  assert.equal(prefAllows({ diseaseAlerts: false }, 'plant_health'), false);
  assert.equal(prefAllows({ progressReminders: false }, 'progress_scan'), false);
  assert.equal(prefAllows({ overdueReminders: false }, 'task_overdue'), false);
  assert.equal(prefAllows({}, 'something_else'), false);
  assert.equal(prefAllows({ pushNotifications: true }, 'test'), true);
});

test('due tasks: announced once per scheduled time, never when completed/cancelled/archived', () => {
  assert.equal(dueTasksToNotify({ tasks: [task()], now: NOW }).length, 1);
  assert.equal(dueTasksToNotify({ tasks: [task({ reminderSentFor: String(new Date('2026-03-10T00:00:00Z').getTime()) })], now: NOW }).length, 0);
  assert.equal(dueTasksToNotify({ tasks: [task({ completed: true })], now: NOW }).length, 0);
  assert.equal(dueTasksToNotify({ tasks: [task({ status: 'CANCELLED' })], now: NOW }).length, 0);
  assert.equal(dueTasksToNotify({ tasks: [task()], now: NOW, archivedPlantIds: new Set(['p1']) }).length, 0);
  assert.equal(dueTasksToNotify({ tasks: [task({ reminderDate: new Date('2026-03-10T05:00:00Z') })], now: NOW }).length, 0);
});

test('a task moved by the weather is announced at its NEW time, and the old reminder is not repeated', () => {
  const sentOld = String(new Date('2026-03-10T00:00:00Z').getTime());
  const moved = task({ reminderDate: new Date('2026-03-11T00:00:00Z'), reminderSentFor: null });
  assert.equal(dueTasksToNotify({ tasks: [moved], now: NOW }).length, 0); // not due yet
  const dayAfter = new Date('2026-03-11T01:00:00Z');
  assert.equal(dueTasksToNotify({ tasks: [moved], now: dayAfter }).length, 1);
  assert.notEqual(sentOld, String(moved.reminderDate.getTime()));
});

test('overdue: only after 24 h, once per schedule', () => {
  const old = task({ reminderDate: new Date('2026-03-08T00:00:00Z') });
  assert.equal(overdueTasksToNotify({ tasks: [old], now: NOW }).length, 1);
  assert.equal(dueTasksToNotify({ tasks: [old], now: NOW }).length, 0);
  assert.equal(overdueTasksToNotify({ tasks: [task()], now: NOW }).length, 0);
  assert.equal(overdueTasksToNotify({ tasks: [{ ...old, overdueSentFor: String(old.reminderDate.getTime()) }], now: NOW }).length, 0);
});

test('ids are stable; messages are specific; bursts are grouped', () => {
  assert.equal(notificationId({ kind: 'task_due', ref: 't1', slot: '123' }), notificationId({ kind: 'task_due', ref: 't1', slot: '123' }));
  assert.ok(!notificationId({ kind: 'a/b', ref: 'x/y', slot: '1' }).includes('/'));
  const m = messageForTask(task(), 'Oregano');
  assert.equal(m.title, 'Time to check your plant');
  assert.match(m.body, /Check the soil before watering/);
  assert.equal(m.url, '/plants/p1');
  assert.match(messageForTask(task({ type: 'FERTILIZE' }), 'Rose').title, /fertilize/i);
  assert.match(messageForHealth({ plantName: 'Rose', symptom: 'yellowing', userPlantId: 'p9' }).body, /^Yellowing was detected during your latest scan/);
  assert.equal(limitBurst([1, 2, 3]).individual.length, 3);
  assert.ok(limitBurst([1, 2, 3, 4]).summary);
  assert.equal(progressScanDue({ lastScanAt: new Date('2026-02-01'), now: NOW }), true);
  assert.equal(progressScanDue({ lastScanAt: new Date('2026-03-05'), now: NOW }), false);
});

test('FCM errors: dead tokens are removed, transient ones retried, bad requests not retried', () => {
  assert.equal(classifyFcmError('messaging/registration-token-not-registered'), 'remove');
  assert.equal(classifyFcmError('messaging/invalid-registration-token'), 'remove');
  assert.equal(classifyFcmError('messaging/server-unavailable'), 'retry');
  assert.equal(classifyFcmError('messaging/invalid-argument'), 'fail');
});

test('growth: the first photo of a plant sets the baseline (the stored Early Growth is only a placeholder)', async () => {
  const { assessGrowthStage } = await import('../src/algorithms/growthAssessment.js');
  const r = assessGrowthStage({
    current: { stage: 'Early Growth' },
    history: [],
    observation: { stage: 'flowering', confidence: 0.8, visibleFlowers: true, evidence: ['open pink petals'] },
  });
  assert.equal(r.stage, 'Flowering');
  assert.equal(r.changed, true);
  assert.match(r.reason, /First assessment/);
  // but a weak first reading is not enough
  const weak = assessGrowthStage({ current: { stage: 'Early Growth' }, history: [], observation: { stage: 'flowering', confidence: 0.65, visibleFlowers: true, evidence: ['petals'] } });
  assert.equal(weak.changed, false);
  // and once a stage was observed, a single 0.8 forward reading still needs confirmation
  const later = assessGrowthStage({ current: { stage: 'Vegetative Growth', observedStage: 'vegetative' }, history: [{ observedStage: 'vegetative', confidence: 0.9 }], observation: { stage: 'flowering', confidence: 0.8, visibleFlowers: true, evidence: ['petals'] } });
  assert.equal(later.changed, false);
});
